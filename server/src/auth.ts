import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { z } from "zod";
import { db, Role, UserRow } from "./db.js";
import { config } from "./config.js";
import { audit, deviceOf, ipOf } from "./audit.js";
import { getSecurity } from "./securitySettings.js";
import { dateTimeStr } from "./time.js";

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

const toPublic = (u: UserRow): AuthUser => ({ id: u.id, username: u.username, fullName: u.full_name, role: u.role });

const loginSchema = z.object({
  login: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(200),
  remember: z.boolean().optional().default(false),
});

export const authRouter = Router();

function ipAllowed(ip: string, list: string[]) {
  return list.some((rule) => (rule.endsWith("*") ? ip.startsWith(rule.slice(0, -1)) : ip === rule));
}

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "VALIDATION" });
  const { login, password, remember } = parsed.data;
  const sec = await getSecurity();
  const ip = ipOf(req);

  const user = await db<UserRow>("users")
    .whereRaw("lower(username) = ?", [login.toLowerCase()])
    .orWhereRaw("lower(email) = ?", [login.toLowerCase()])
    .first();

  if (sec.ipRestriction && sec.allowedIps.length && !ipAllowed(ip, sec.allowedIps)) {
    await audit(req, user?.id ?? null, "login_failed", { name: user?.full_name ?? login, reason: "ip" });
    return res.status(403).json({ error: "IP_NOT_ALLOWED" });
  }

  const ok = !!user && (await bcrypt.compare(password, user.password_hash));
  if (!user || !ok) {
    if (user) {
      const attempts = (user.failed_attempts ?? 0) + 1;
      const lock = sec.blockSuspicious && attempts >= sec.maxAttempts && user.status === "active";
      await db("users").where({ id: user.id }).update({
        failed_attempts: attempts,
        ...(lock ? { status: "blocked", lock_reason: "too_many_attempts", locked_at: dateTimeStr(new Date()) } : {}),
      });
      await audit(req, user.id, "login_failed", { name: user.full_name, attempts });
      if (lock) await audit(req, user.id, "account_locked", { name: user.full_name, attempts });
    } else {
      await audit(req, null, "login_failed", { name: login });
    }
    // Login yoki parol xato bo'lsa bir xil javob (qaysi biri xatoligi oshkor qilinmaydi)
    return res.status(401).json({ error: "INVALID_CREDENTIALS" });
  }

  if (user.status !== "active") {
    await audit(req, user.id, "login_failed", { name: user.full_name, reason: user.status });
    return res.status(403).json({ error: user.status === "blocked" ? "ACCOUNT_BLOCKED" : "ACCOUNT_INACTIVE" });
  }

  const sid = crypto.randomUUID();
  const now = new Date();
  const expires = new Date(now.getTime() + (remember ? 30 * 864e5 : 12 * 36e5));
  await db("sessions").insert({
    id: sid, user_id: user.id, ip, device: deviceOf(req.get("user-agent") ?? ""), remember,
    created_at: dateTimeStr(now), last_seen_at: dateTimeStr(now), expires_at: dateTimeStr(expires),
  });
  await db("users").where({ id: user.id }).update({ failed_attempts: 0, last_login_at: dateTimeStr(now) });
  await audit(req, user.id, "login", { name: user.full_name, role: user.role });

  const token = jwt.sign({ sub: user.id, sid }, config.jwtSecret, { expiresIn: remember ? "30d" : "12h" });
  const passwordExpired =
    sec.expiryDays > 0 && !!user.password_changed_at &&
    Date.now() - new Date(user.password_changed_at.replace(" ", "T")).getTime() > sec.expiryDays * 864e5;
  res.json({ token, user: toPublic(user), passwordExpired });
});

/** Mijoz uchun parolsiz kirish: har bir brauzerga alohida "mehmon" mijoz yaratiladi (telefon buyurtmada tasdiqlanadi) */
authRouter.post("/guest", async (req, res) => {
  const now = new Date();
  const username = `guest_${crypto.randomUUID().slice(0, 12)}`;
  const [row] = await db("users").insert({ username, full_name: "Mehmon", role: "customer", status: "active", password_hash: `!${crypto.randomUUID()}`, created_at: dateTimeStr(now) }).returning("id");
  const user = await db<UserRow>("users").where({ id: typeof row === "object" ? row.id : row }).first();
  const sid = crypto.randomUUID();
  await db("sessions").insert({ id: sid, user_id: user!.id, ip: req.ip ?? "", device: deviceOf(req.get("user-agent") ?? ""), remember: true, created_at: dateTimeStr(now), last_seen_at: dateTimeStr(now), expires_at: dateTimeStr(new Date(now.getTime() + 30 * 864e5)) });
  res.json({ token: jwt.sign({ sub: user!.id, sid }, config.jwtSecret, { expiresIn: "30d" }), user: toPublic(user!) });
});

/**
 * Token va seansni tekshiradi: seans bekor qilinmagan, muddati o'tmagan,
 * foydalanuvchi faol va harakatsizlik vaqti (avtomatik chiqish) oshmagan bo'lishi kerak.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  let payload: { sub: number; sid?: string };
  try {
    payload = jwt.verify(token, config.jwtSecret) as unknown as { sub: number; sid?: string };
  } catch {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }
  const s = payload.sid ? await db("sessions").where({ id: payload.sid }).first() : null;
  const now = new Date();
  if (!s || s.revoked_at || s.expires_at < dateTimeStr(now)) return res.status(401).json({ error: "SESSION_ENDED" });
  const sec = await getSecurity();
  if (!s.remember && sec.autoLogoutMinutes > 0) {
    const idle = (now.getTime() - new Date(s.last_seen_at.replace(" ", "T")).getTime()) / 60000;
    if (idle > sec.autoLogoutMinutes) {
      await db("sessions").where({ id: s.id }).update({ revoked_at: dateTimeStr(now), revoke_reason: "idle" });
      return res.status(401).json({ error: "SESSION_ENDED" });
    }
  }
  const user = await db<UserRow>("users").where({ id: payload.sub }).first();
  if (!user || user.status !== "active") return res.status(401).json({ error: "UNAUTHORIZED" });
  // last_seen ni har 30 soniyada bir yangilash yetarli
  if (now.getTime() - new Date(s.last_seen_at.replace(" ", "T")).getTime() > 30000) {
    await db("sessions").where({ id: s.id }).update({ last_seen_at: dateTimeStr(now) });
  }
  res.locals.userId = user.id;
  res.locals.sessionId = s.id;
  next();
}

authRouter.get("/me", requireAuth, async (_req, res) => {
  const user = await db<UserRow>("users").where({ id: res.locals.userId }).first();
  if (!user) return res.status(401).json({ error: "UNAUTHORIZED" });
  res.json({ user: toPublic(user) });
});

authRouter.post("/logout", requireAuth, async (req, res) => {
  await db("sessions").where({ id: res.locals.sessionId }).update({ revoked_at: dateTimeStr(new Date()), revoke_reason: "logout" });
  const user = await db<UserRow>("users").where({ id: res.locals.userId }).first();
  await audit(req, res.locals.userId, "logout", { name: user?.full_name ?? "" });
  res.json({ ok: true });
});
