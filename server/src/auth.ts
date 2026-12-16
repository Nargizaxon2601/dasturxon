import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { db, Role, UserRow } from "./db.js";
import { config } from "./config.js";

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

const toPublic = (u: UserRow): AuthUser => ({
  id: u.id,
  username: u.username,
  fullName: u.full_name,
  role: u.role,
});

const loginSchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().min(1),
  remember: z.boolean().optional().default(false),
});

export const authRouter = Router();

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "VALIDATION" });
  }
  const { login, password, remember } = parsed.data;
  const user = await db<UserRow>("users")
    .whereRaw("lower(username) = ?", [login.toLowerCase()])
    .orWhereRaw("lower(email) = ?", [login.toLowerCase()])
    .first();

  // Login yoki parol xato bo'lsa bir xil javob (qaysi biri xatoligi oshkor qilinmaydi)
  if (!user || user.status !== "active" || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "INVALID_CREDENTIALS" });
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: remember ? "30d" : "12h",
  });
  res.json({ token, user: toPublic(user) });
});

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    const payload = jwt.verify(token, config.jwtSecret) as unknown as { sub: number };
    res.locals.userId = Number(payload.sub);
    next();
  } catch {
    res.status(401).json({ error: "UNAUTHORIZED" });
  }
}

authRouter.get("/me", requireAuth, async (_req, res) => {
  const user = await db<UserRow>("users").where({ id: res.locals.userId }).first();
  if (!user) return res.status(401).json({ error: "UNAUTHORIZED" });
  res.json({ user: toPublic(user) });
});
