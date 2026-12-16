import { Router } from "express";
import { z } from "zod";
import fs from "node:fs/promises";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { dateTimeStr } from "./time.js";
import { config } from "./config.js";

/** Umumiy sozlamalar sxemasi (bazada settings.general kalitida JSON sifatida saqlanadi) */
export const generalSchema = z.object({
  systemName: z.string().trim().min(2).max(60),
  restaurantName: z.string().trim().min(2).max(120),
  logo: z.string().max(200).nullable(),
  language: z.enum(["uz", "ru", "en"]),
  languages: z.array(z.enum(["uz", "ru", "en"])).min(1),
  timezone: z.string().min(3).max(60),
  dateFormat: z.enum(["DD.MM.YYYY", "YYYY-MM-DD", "MM/DD/YYYY"]),
  timeFormat: z.enum(["24h", "12h"]),
  currency: z.enum(["UZS", "USD", "RUB"]),
  currencySymbol: z.string().trim().min(1).max(8),
  pricePrecision: z.number().int().min(0).max(2),
  vatEnabled: z.boolean(),
  vatRate: z.number().min(0).max(50),
  openTime: z.string().regex(/^\d{2}:\d{2}$/),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/),
  workDays: z.array(z.number().int().min(0).max(6)),
  workOnHolidays: z.boolean(),
  dineIn: z.boolean(),
  delivery: z.boolean(),
  takeaway: z.boolean(),
  preorder: z.boolean(),
  orderNumberFormat: z.enum(["#0001", "#A-0001", "#YYMMDD-001"]),
  minOrderAmount: z.number().min(0).max(100_000_000),
  soundNotifications: z.boolean(),
  lateOrderReminder: z.boolean(),
  customerNotify: z.boolean(),
  autoBackup: z.boolean(),
  backupFrequency: z.enum(["hourly", "daily", "weekly", "monthly"]),
  lateMinutes: z.number().int().min(5).max(120),
  notifyNewOrder: z.boolean(),
  notifyLowStock: z.boolean(),
  payments: z.object({
    cash: z.boolean(), card: z.boolean(), click: z.boolean(), payme: z.boolean(), uzum: z.boolean(),
    split: z.boolean(), tips: z.boolean(), requireShift: z.boolean(), serviceFee: z.number().min(0).max(30),
  }),
  receipt: z.object({
    showLogo: z.boolean(), showAddress: z.boolean(), showWaiter: z.boolean(), showTable: z.boolean(), showBarcode: z.boolean(),
    footer: z.string().trim().max(160), paperWidth: z.union([z.literal(58), z.literal(80)]), copies: z.number().int().min(1).max(3),
  }),
  printers: z.array(z.object({
    id: z.string().min(1).max(40), name: z.string().trim().min(1).max(60), kind: z.enum(["receipt", "kitchen", "bar"]),
    connection: z.enum(["usb", "network", "bluetooth"]), address: z.string().trim().max(60), branchId: z.number().int().nullable(), active: z.boolean(),
  })).max(30),
});
export type GeneralSettings = z.infer<typeof generalSchema>;

export const DEFAULT_GENERAL: GeneralSettings = {
  systemName: "DASTURXON",
  restaurantName: "Lazzat restorani",
  logo: null,
  language: "uz",
  languages: ["uz", "ru", "en"],
  timezone: "Asia/Tashkent",
  dateFormat: "DD.MM.YYYY",
  timeFormat: "24h",
  currency: "UZS",
  currencySymbol: "so‘m",
  pricePrecision: 0,
  vatEnabled: true,
  vatRate: 12,
  openTime: "08:00",
  closeTime: "23:00",
  workDays: [1, 2, 3, 4, 5, 6, 0],
  workOnHolidays: true,
  dineIn: true,
  delivery: true,
  takeaway: true,
  preorder: false,
  orderNumberFormat: "#0001",
  minOrderAmount: 0,
  soundNotifications: true,
  lateOrderReminder: true,
  customerNotify: false,
  autoBackup: true,
  backupFrequency: "daily",
  lateMinutes: 20,
  notifyNewOrder: true,
  notifyLowStock: true,
  payments: { cash: true, card: true, click: true, payme: true, uzum: false, split: true, tips: false, requireShift: true, serviceFee: 10 },
  receipt: { showLogo: true, showAddress: true, showWaiter: true, showTable: true, showBarcode: true, footer: "Rahmat!\nYana tashrif buyuring!", paperWidth: 80, copies: 1 },
  printers: [
    { id: "p1", name: "Kassa printeri", kind: "receipt", connection: "usb", address: "USB001", branchId: 1, active: true },
    { id: "p2", name: "Oshxona printeri", kind: "kitchen", connection: "network", address: "192.168.1.200", branchId: 1, active: true },
  ],
};

export async function getGeneral(): Promise<GeneralSettings> {
  const row = await db("settings").where({ key: "general" }).first();
  if (!row) return DEFAULT_GENERAL;
  const saved = JSON.parse(row.value);
  const parsed = generalSchema.safeParse({
    ...DEFAULT_GENERAL, ...saved,
    payments: { ...DEFAULT_GENERAL.payments, ...saved.payments }, receipt: { ...DEFAULT_GENERAL.receipt, ...saved.receipt },
  });
  return parsed.success ? parsed.data : DEFAULT_GENERAL;
}

async function saveGeneral(v: GeneralSettings) {
  const exists = await db("settings").where({ key: "general" }).first();
  if (exists) await db("settings").where({ key: "general" }).update({ value: JSON.stringify(v) });
  else await db("settings").insert({ key: "general", value: JSON.stringify(v) });
}


/** Kirishdan oldin ham kerak bo'ladigan ochiq sozlamalar (nom, tillar) */
export const publicSettingsRouter = Router();
publicSettingsRouter.get("/", async (_req, res) => {
  const g = await getGeneral();
  res.json({ systemName: g.systemName, restaurantName: g.restaurantName, logo: g.logo, language: g.language, languages: g.languages });
});

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get("/", can("settings", "view"), async (_req, res) => {
  const main = await db("branches").where({ is_main: true }).first();
  res.json({ general: await getGeneral(), mainBranch: main ? { city: main.city, district: main.district, address: main.address, phone: main.phone } : null });
});

settingsRouter.put("/", can("settings", "configure"), async (req, res) => {
  const p = generalSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION", issues: p.error.issues.map((i) => i.path.join(".")) });
  if (!p.data.languages.includes(p.data.language)) return res.status(400).json({ error: "VALIDATION", issues: ["language"] });
  const before = await getGeneral();
  await saveGeneral(p.data);
  // Faqat o'zgargan maydonlar jurnalga yoziladi
  const changed = Object.keys(p.data).filter((k) => JSON.stringify((before as any)[k]) !== JSON.stringify((p.data as any)[k]));
  if (changed.length) {
    await audit(req, res.locals.user.id, "settings_updated", { fields: changed.join(", ") },
      { before: Object.fromEntries(changed.map((k) => [k, (before as any)[k]])), after: Object.fromEntries(changed.map((k) => [k, (p.data as any)[k]])) });
  }
  res.json({ general: p.data });
});

/** Texnik ma'lumot: versiya, baza, ishlash vaqti, jadval hajmlari */
const startedAt = new Date();
settingsRouter.get("/system", can("settings", "view"), async (_req, res) => {
  const count = async (t: string) => Number((await db(t).count<{ c: number }[]>({ c: "*" }))[0].c);
  let dbSize: number | null = null;
  if (config.dbClient === "sqlite") dbSize = (await fs.stat(config.sqliteFile).catch(() => null))?.size ?? null;
  else dbSize = Number((await db.raw("select pg_database_size(current_database()) as s")).rows?.[0]?.s ?? 0) || null;
  const version = (await db("settings").where({ key: "app_version" }).first())?.value ?? "1.0.0";
  res.json({
    version, node: process.version, db: config.dbClient === "sqlite" ? "SQLite" : "PostgreSQL", dbSize,
    startedAt: dateTimeStr(startedAt), uptimeSec: Math.round(process.uptime()), timezone: process.env.TZ, memoryMb: Math.round(process.memoryUsage().rss / 1048576),
    tables: { users: await count("users"), orders: await count("orders"), branches: await count("branches"), activity_log: await count("activity_log"), sessions: await count("sessions") },
  });
});

settingsRouter.post("/reset", can("settings", "configure"), async (req, res) => {
  const cur = await getGeneral();
  const v = { ...DEFAULT_GENERAL, logo: cur.logo };
  await saveGeneral(v);
  await audit(req, res.locals.user.id, "settings_reset", {});
  res.json({ general: v });
});

settingsRouter.post("/logo", can("settings", "configure"), async (req, res) => {
  const data = String(req.body?.imageData ?? "");
  const m = /^data:image\/(png|jpe?g);base64,(.+)$/.exec(data);
  if (!m) return res.status(400).json({ error: "BAD_IMAGE" });
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 2 * 1024 * 1024) return res.status(400).json({ error: "TOO_LARGE" });
  await fs.mkdir("uploads/system", { recursive: true });
  const name = `logo-${Date.now()}.${m[1] === "png" ? "png" : "jpg"}`;
  await fs.writeFile(`uploads/system/${name}`, buf);
  const g = await getGeneral();
  g.logo = `/uploads/system/${name}`;
  await saveGeneral(g);
  res.json({ logo: g.logo });
});

settingsRouter.delete("/logo", can("settings", "configure"), async (_req, res) => {
  const g = await getGeneral();
  g.logo = null;
  await saveGeneral(g);
  res.json({ logo: null });
});
