import { Router } from "express";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { getSecurity, saveSecurity, securitySchema } from "./securitySettings.js";
import { dateTimeStr, dayStr } from "./time.js";

export const securityRouter = Router();
securityRouter.use(requireAuth);

const num = (v: unknown) => Number(v ?? 0);

securityRouter.get("/", can("security", "view"), async (_req, res) => {
  const now = dateTimeStr(new Date());
  const today = dayStr(new Date());
  const settings = await getSecurity();

  const activeQ = () => db("sessions").whereNull("revoked_at").where("expires_at", ">", now);
  const activeSessions = num((await activeQ().count<{ c: number }[]>({ c: "*" }))[0].c);
  const todayLogins = num((await db("activity_log").where("type", "login").where("created_at", ">=", `${today} 00:00:00`).count<{ c: number }[]>({ c: "*" }))[0].c);
  const blocked = await db("users").where("status", "blocked").whereNot("role", "customer")
    .select("id", "full_name", "lock_reason", "locked_at").orderBy("locked_at", "desc");
  const lastBackup = await db("backups").where("status", "ok").orderBy("created_at", "desc").first().catch(() => null);
  const lastBackupAt = lastBackup?.created_at ?? (await db("settings").where({ key: "last_backup_at" }).first())?.value ?? null;

  const sessions = await db("sessions").join("users", "users.id", "sessions.user_id")
    .select("sessions.*", "users.full_name").orderBy("sessions.last_seen_at", "desc").limit(8);
  const logins = await db("activity_log").leftJoin("users", "users.id", "activity_log.user_id")
    .whereIn("activity_log.type", ["login", "login_failed"])
    .select("activity_log.id", "activity_log.type", "activity_log.params", "activity_log.ip", "activity_log.created_at", "users.full_name")
    .orderBy("activity_log.created_at", "desc").limit(8);

  // Himoya tavsiyalari: har biri haqiqiy sozlama yoki holat bo'yicha tekshiriladi
  const backupFresh = !!lastBackupAt && Date.now() - new Date(String(lastBackupAt).replace(" ", "T")).getTime() < 2 * 864e5;
  const tips = [
    { key: "rotate", ok: settings.expiryDays > 0 && settings.expiryDays <= 90 },
    { key: "trusted", ok: settings.monitoring },
    { key: "twoFactor", ok: settings.twoFactor },
    { key: "suspicious", ok: settings.blockSuspicious },
    { key: "backup", ok: backupFresh },
  ];
  const isActive = (s: any) => !s.revoked_at && s.expires_at > now;
  res.json({
    stats: {
      status: tips.filter((t) => !t.ok).length <= 1 ? "ok" : "warning",
      activeSessions, todayLogins, blocked: blocked.length, lastBackupAt,
    },
    settings,
    sessions: sessions.map((s: any) => ({ id: s.id, user: s.full_name, ip: s.ip, device: s.device, createdAt: s.created_at, lastSeenAt: s.last_seen_at, active: isActive(s), current: s.id === res.locals.sessionId })),
    logins: logins.map((l: any) => ({ id: l.id, user: l.full_name ?? JSON.parse(l.params).name, ip: l.ip, at: l.created_at, ok: l.type === "login" })),
    blocked: blocked.map((b: any) => ({ id: b.id, name: b.full_name, reason: b.lock_reason ?? "admin", at: b.locked_at })),
    tips,
    checkedAt: now,
  });
});

securityRouter.put("/", can("security", "configure"), async (req, res) => {
  const cur = await getSecurity();
  const p = securitySchema.safeParse({ ...cur, ...req.body });
  if (!p.success) return res.status(400).json({ error: "VALIDATION", issues: p.error.issues.map((i) => i.path.join(".")) });
  await saveSecurity(p.data);
  await audit(req, res.locals.user.id, "security_updated", {}, { before: cur, after: p.data });
  res.json({ settings: p.data });
});

securityRouter.delete("/sessions/:id", can("security", "configure"), async (req, res) => {
  const s = await db("sessions").where({ id: String(req.params.id) }).first();
  if (!s) return res.status(404).json({ error: "NOT_FOUND" });
  await db("sessions").where({ id: s.id }).update({ revoked_at: dateTimeStr(new Date()), revoke_reason: "admin" });
  await audit(req, res.locals.user.id, "session_revoked", { ip: s.ip ?? "", device: s.device ?? "" });
  res.json({ ok: true });
});

/** Joriy seansdan boshqa barcha seanslarni yakunlash */
securityRouter.post("/sessions/revoke-all", can("security", "configure"), async (req, res) => {
  const n = await db("sessions").whereNull("revoked_at").whereNot({ id: res.locals.sessionId })
    .update({ revoked_at: dateTimeStr(new Date()), revoke_reason: "admin_all" });
  await audit(req, res.locals.user.id, "sessions_revoked_all", { count: String(n) });
  res.json({ ok: true, count: n });
});

securityRouter.post("/unblock/:userId", can("security", "configure"), async (req, res) => {
  const u = await db("users").where({ id: Number(req.params.userId) }).first();
  if (!u) return res.status(404).json({ error: "NOT_FOUND" });
  await db("users").where({ id: u.id }).update({ status: "active", failed_attempts: 0, lock_reason: null, locked_at: null });
  await audit(req, res.locals.user.id, "account_unlocked", { name: u.full_name });
  res.json({ ok: true });
});
