import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "./db.js";

export const securitySchema = z.object({
  // Parol siyosati
  minLength: z.number().int().min(6).max(32),
  complexity: z.boolean(), // katta-kichik harf va raqam
  expiryDays: z.number().int().min(0).max(365), // 0 = muddatsiz
  historyCount: z.number().int().min(0).max(20), // oxirgi N ta parolni qayta ishlatish taqiqlanadi
  recovery: z.object({ email: z.boolean(), sms: z.boolean(), qr: z.boolean() }),
  // Xavfsizlik sozlamalari
  twoFactor: z.boolean(),
  monitoring: z.boolean(),
  blockSuspicious: z.boolean(),
  maxAttempts: z.number().int().min(3).max(20),
  ipRestriction: z.boolean(),
  allowedIps: z.array(z.string().trim().min(3).max(60)).max(50),
  autoLogoutMinutes: z.number().int().min(0).max(1440), // 0 = o'chirilgan
});
export type SecuritySettings = z.infer<typeof securitySchema>;

export const DEFAULT_SECURITY: SecuritySettings = {
  minLength: 8, complexity: true, expiryDays: 90, historyCount: 5,
  recovery: { email: true, sms: false, qr: false },
  twoFactor: false, monitoring: true, blockSuspicious: true, maxAttempts: 5,
  ipRestriction: false, allowedIps: [], autoLogoutMinutes: 30,
};

let cache: { v: SecuritySettings; at: number } | null = null;

export async function getSecurity(): Promise<SecuritySettings> {
  if (cache && Date.now() - cache.at < 5000) return cache.v;
  const row = await db("settings").where({ key: "security" }).first();
  const p = securitySchema.safeParse({ ...DEFAULT_SECURITY, ...(row ? JSON.parse(row.value) : {}) });
  const v = p.success ? p.data : DEFAULT_SECURITY;
  cache = { v, at: Date.now() };
  return v;
}

export async function saveSecurity(v: SecuritySettings) {
  const exists = await db("settings").where({ key: "security" }).first();
  if (exists) await db("settings").where({ key: "security" }).update({ value: JSON.stringify(v) });
  else await db("settings").insert({ key: "security", value: JSON.stringify(v) });
  cache = null;
}

/** Parol siyosatini tekshiradi. Xato bo'lsa sabab kodini qaytaradi. */
export async function checkPassword(password: string, userId?: number): Promise<string | null> {
  const s = await getSecurity();
  if (password.length < s.minLength) return "PASSWORD_TOO_SHORT";
  if (s.complexity && !(/[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password))) return "PASSWORD_WEAK";
  if (userId && s.historyCount > 0) {
    const old = await db("password_history").where({ user_id: userId }).orderBy("id", "desc").limit(s.historyCount);
    for (const h of old) if (await bcrypt.compare(password, h.hash)) return "PASSWORD_REUSED";
  }
  return null;
}

/** Yangi parol xeshi + tarixga yozish */
export async function setPassword(userId: number, password: string, trx = db) {
  const hash = await bcrypt.hash(password, 10);
  await trx("users").where({ id: userId }).update({ password_hash: hash, password_changed_at: new Date().toISOString().slice(0, 19).replace("T", " ") });
  await trx("password_history").insert({ user_id: userId, hash, created_at: new Date().toISOString().slice(0, 19).replace("T", " ") });
  return hash;
}
