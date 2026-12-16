import { Router } from "express";
import { createHmac } from "node:crypto";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { addDays, dateTimeStr, dayStr, parseDay } from "./time.js";
import { config } from "./config.js";

/** Tariflar: narx (so'm/oy), limitlar (null = cheksiz) va kalitdagi kod */
export const PLANS = {
  starter: { code: "STR1", monthly: 299000, branches: 1, users: 10 },
  standard: { code: "STD3", monthly: 499000, branches: 3, users: 30 },
  professional: { code: "PRF5", monthly: 799000, branches: 5, users: 60 },
  enterprise: { code: "ENT0", monthly: 1499000, branches: null, users: null },
} as const;
export type Plan = keyof typeof PLANS;
const yearly = (p: Plan) => Math.round((PLANS[p].monthly * 12 * 0.8) / 10000) * 10000; // yillik: -20%

export async function migrateLicense() {
  const s = () => db.schema;
  if (!(await s().hasTable("licenses"))) await s().createTable("licenses", (t) => {
    t.increments("id").primary(); t.string("key", 40).notNullable().unique(); t.string("plan", 20).notNullable();
    t.string("starts", 10).notNullable(); t.string("ends", 10).notNullable(); t.string("activated_at", 19).notNullable(); t.boolean("is_current").notNullable().defaultTo(false);
  });
  if (!(await s().hasTable("license_payments"))) await s().createTable("license_payments", (t) => {
    t.increments("id").primary(); t.string("invoice", 20).notNullable(); t.string("day", 10).notNullable(); t.string("plan", 20).notNullable();
    t.integer("months").notNullable(); t.decimal("amount", 14, 2).notNullable(); t.enu("status", ["paid", "pending"]).notNullable(); t.string("method", 20);
  });
  if (await db("licenses").first()) return;
  const today = new Date();
  const start = addDays(today, -26);
  const end = addDays(new Date(start.getFullYear() + 1, start.getMonth(), start.getDate()), -1);
  await db("licenses").insert({ key: makeKey("professional", "3F7D9K2M"), plan: "professional", starts: dayStr(start), ends: dayStr(end), activated_at: dateTimeStr(start), is_current: true });
  const y = start.getFullYear();
  const md = dayStr(start).slice(4);
  await db("license_payments").insert([
    { invoice: `INV-${y}-001`, day: `${y}${md}`, plan: "professional", months: 12, amount: yearly("professional"), status: "paid", method: "bank" },
    { invoice: `INV-${y - 1}-001`, day: `${y - 1}${md}`, plan: "standard", months: 12, amount: 5990000, status: "paid", method: "bank" },
    { invoice: `INV-${y - 2}-001`, day: `${y - 2}${md}`, plan: "standard", months: 12, amount: 5990000, status: "paid", method: "bank" },
  ]);
}

/** Litsenziya kaliti: DXN-<tarif>-<4>-<4>-<imzo>. Imzo LICENSE_SECRET (muhit o'zgaruvchisi) bilan HMAC orqali hisoblanadi. */
function sign(body: string) {
  return createHmac("sha256", config.licenseSecret).update(body).digest("hex").slice(0, 4).toUpperCase();
}
export function makeKey(plan: Plan, rand: string) {
  const body = `DXN-${PLANS[plan].code}-${rand.slice(0, 4).toUpperCase()}-${rand.slice(4, 8).toUpperCase()}`;
  return `${body}-${sign(body)}`;
}
function parseKey(key: string): Plan | null {
  const m = /^(DXN-([A-Z0-9]{4})-[A-Z0-9]{4}-[A-Z0-9]{4})-([A-Z0-9]{4})$/.exec(key.trim().toUpperCase());
  if (!m || sign(m[1]) !== m[3]) return null;
  return (Object.keys(PLANS) as Plan[]).find((p) => PLANS[p].code === m[2]) ?? null;
}

async function current() {
  return db("licenses").where({ is_current: true }).first();
}
async function usage() {
  const c = async (q: any) => Number((await q.count({ c: "*" }))[0].c);
  return {
    branches: await c(db("branches").where("is_active", true)),
    users: await c(db("users").whereNot("role", "customer").where("status", "active")),
  };
}

/** Tarif limiti: yangi faol filial yoki foydalanuvchi qo'shishdan oldin tekshiriladi */
export async function overLimit(kind: "branches" | "users", adding = 1) {
  const lic = await current();
  if (!lic) return false;
  if (lic.ends < dayStr(new Date())) return true; // muddati tugagan litsenziya bilan yangi qo'shib bo'lmaydi
  const limit = PLANS[lic.plan as Plan]?.[kind];
  if (limit == null) return false;
  return (await usage())[kind] + adding > limit;
}

export const licenseRouter = Router();
licenseRouter.use(requireAuth);

licenseRouter.get("/", can("license", "view"), async (_req, res) => {
  const lic = await current();
  const today = dayStr(new Date());
  const daysLeft = lic ? Math.round((parseDay(lic.ends).getTime() - parseDay(today).getTime()) / 864e5) : 0;
  // Muddat tugashiga 7 kun qolganda bildirishnoma (kuniga bir marta)
  if (lic && daysLeft <= 7 && daysLeft >= 0) {
    const sent = await db("notifications").where({ type: "license_expiring" }).where("created_at", ">=", `${today} 00:00:00`).first();
    if (!sent) {
      const admins = await db("users").where({ role: "admin", status: "active" }).select("id");
      for (const a of admins as any[]) await db("notifications").insert({ user_id: a.id, type: "license_expiring", params: JSON.stringify({ days: String(daysLeft) }), created_at: dateTimeStr(new Date()) });
    }
  }
  const pay = await db("license_payments").orderBy("day", "desc");
  res.json({
    plans: (Object.keys(PLANS) as Plan[]).map((p) => ({ id: p, monthly: PLANS[p].monthly, yearly: yearly(p), branches: PLANS[p].branches, users: PLANS[p].users })),
    license: lic ? { key: lic.key, plan: lic.plan, starts: lic.starts, ends: lic.ends, daysLeft, active: daysLeft >= 0 } : null,
    usage: await usage(),
    payments: pay.map((p: any) => ({ id: p.id, invoice: p.invoice, day: p.day, plan: p.plan, months: p.months, amount: Number(p.amount), status: p.status, method: p.method })),
  });
});

/** Tarifni tanlash (to'lov demo rejimda: to'lov yozuvi yaratiladi va tarif darhol o'zgaradi) */
licenseRouter.post("/plan", can("license", "configure"), async (req, res) => {
  const plan = String(req.body?.plan) as Plan;
  const period = req.body?.period === "monthly" ? "monthly" : "yearly";
  if (!(plan in PLANS)) return res.status(400).json({ error: "VALIDATION" });
  const u = await usage();
  const P = PLANS[plan];
  if ((P.branches != null && u.branches > P.branches) || (P.users != null && u.users > P.users)) return res.status(409).json({ error: "PLAN_TOO_SMALL", usage: u });
  const lic = await current();
  const today = new Date();
  const months = period === "monthly" ? 1 : 12;
  const ends = addDays(new Date(today.getFullYear(), today.getMonth() + months, today.getDate()), -1);
  const n = Number((await db("license_payments").count<{ c: number }[]>({ c: "*" }))[0].c) + 1;
  await db("license_payments").insert({ invoice: `INV-${today.getFullYear()}-${String(n).padStart(3, "0")}`, day: dayStr(today), plan, months, amount: period === "monthly" ? P.monthly : yearly(plan), status: "paid", method: "demo" });
  await db("licenses").update({ is_current: false });
  await db("licenses").insert({ key: makeKey(plan, Math.random().toString(36).slice(2, 10).padEnd(8, "0")), plan, starts: dayStr(today), ends: dayStr(lic && lic.ends > dayStr(ends) ? parseDay(lic.ends) : ends), activated_at: dateTimeStr(today), is_current: true });
  await audit(req, res.locals.user.id, "plan_changed", { plan });
  res.json({ ok: true });
});

/** Kalit bilan faollashtirish: imzo tekshiriladi, kalit faqat bir marta ishlatiladi, muddat 12 oy */
licenseRouter.post("/activate", can("license", "configure"), async (req, res) => {
  const key = String(req.body?.key ?? "").trim().toUpperCase();
  const plan = parseKey(key);
  if (!plan) return res.status(400).json({ error: "INVALID_KEY" });
  if (await db("licenses").where({ key }).first()) return res.status(409).json({ error: "KEY_USED" });
  const today = new Date();
  const lic = await current();
  const base = lic && lic.ends >= dayStr(today) ? addDays(parseDay(lic.ends), 1) : today;
  const ends = addDays(new Date(base.getFullYear() + 1, base.getMonth(), base.getDate()), -1);
  await db("licenses").update({ is_current: false });
  await db("licenses").insert({ key, plan, starts: dayStr(today), ends: dayStr(ends), activated_at: dateTimeStr(today), is_current: true });
  await audit(req, res.locals.user.id, "license_activated", { plan });
  res.json({ ok: true, plan, ends: dayStr(ends) });
});
