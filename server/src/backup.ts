import { Router, raw } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import { z } from "zod";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";
import { getGeneral } from "./settings.js";
import { integrationEnabled } from "./integrations.js";

const gz = promisify(gzip);
const gunz = promisify(gunzip);
const DIR = path.resolve("backups");
const UPLOADS = path.resolve("uploads");

/** Zaxiralanadigan jadvallar (tiklashda shu tartibda yoziladi). Seanslar va zaxira tarixi zaxiralanmaydi. */
const DATA_TABLES = ["branches", "roles", "role_permissions", "users", "password_history", "orders", "notifications", "integrations",
  "categories", "products", "dishes", "recipes", "dish_branches", "modifiers", "dish_modifiers", "combos", "promos", "licenses", "license_payments",
  "restaurant_tables", "reservations", "stock", "stock_moves", "tasks", "shifts", "order_items", "refunds", "cash_shifts", "kitchen_messages", "suppliers", "purchase_orders", "inventories", "waiter_calls", "deliveries", "customer_addresses", "favorites", "feedback"];
const PARTS = ["db", "files", "settings", "logs"] as const;
type Part = (typeof PARTS)[number];

export const backupConfigSchema = z.object({
  time: z.string().regex(/^\d{2}:\d{2}$/),
  retentionDays: z.number().int().min(1).max(365),
  parts: z.array(z.enum(PARTS)).min(1),
  cloud: z.boolean(),
});
type BackupConfig = z.infer<typeof backupConfigSchema>;
const DEFAULT_CONFIG: BackupConfig = { time: "02:00", retentionDays: 30, parts: [...PARTS], cloud: false };

async function getConfig(): Promise<BackupConfig> {
  const r = await db("settings").where({ key: "backup" }).first();
  const p = backupConfigSchema.safeParse({ ...DEFAULT_CONFIG, ...(r ? JSON.parse(r.value) : {}) });
  return p.success ? p.data : DEFAULT_CONFIG;
}
async function setSetting(key: string, value: string) {
  if (await db("settings").where({ key }).first()) await db("settings").where({ key }).update({ value });
  else await db("settings").insert({ key, value });
}

async function existingTables(names: string[]) {
  const out: string[] = [];
  for (const n of names) if (await db.schema.hasTable(n)) out.push(n);
  return out;
}

async function readDirFiles(dir: string, base = dir): Promise<{ path: string; data: string }[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const out: { path: string; data: string }[] = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await readDirFiles(full, base)));
    else out.push({ path: path.relative(base, full).split(path.sep).join("/"), data: (await fs.readFile(full)).toString("base64") });
  }
  return out;
}

/** Haqiqiy zaxira: tanlangan qismlar JSON ko'rinishida yig'ilib, gzip bilan siqiladi */
export async function createBackup(type: "auto" | "manual", userId: number | null) {
  const cfg = await getConfig();
  const started = new Date();
  const [row] = await db("backups").insert({ type, status: "running", parts: JSON.stringify(cfg.parts), started_at: dateTimeStr(started), created_at: dateTimeStr(started), user_id: userId }).returning("id");
  const id = typeof row === "object" ? row.id : row;
  try {
    const payload: Record<string, unknown> = { app: "dasturxon", version: 1, createdAt: dateTimeStr(started), parts: cfg.parts, tables: {} };
    const tables: Record<string, unknown[]> = {};
    if (cfg.parts.includes("db")) for (const t of await existingTables(DATA_TABLES)) tables[t] = await db(t).select();
    if (cfg.parts.includes("settings")) tables.settings = await db("settings").select();
    if (cfg.parts.includes("logs")) tables.activity_log = await db("activity_log").select();
    payload.tables = tables;
    if (cfg.parts.includes("files")) payload.files = await readDirFiles(UPLOADS);
    const buf = await gz(Buffer.from(JSON.stringify(payload)));
    await fs.mkdir(DIR, { recursive: true });
    const file = `dasturxon-${dayStr(started)}-${String(started.getHours()).padStart(2, "0")}${String(started.getMinutes()).padStart(2, "0")}-${id}.json.gz`;
    await fs.writeFile(path.join(DIR, file), buf);
    await db("backups").where({ id }).update({ status: "ok", file, size: buf.length, finished_at: dateTimeStr(new Date()) });
    await setSetting("last_backup_at", dateTimeStr(started));
    return { id, file, size: buf.length };
  } catch (e) {
    await db("backups").where({ id }).update({ status: "failed", error: String((e as Error).message).slice(0, 200), finished_at: dateTimeStr(new Date()) });
    throw e;
  }
}

/** Zaxiradan tiklash: jadvallar tozalanib, zaxiradagi qatorlar qayta yoziladi */
async function restorePayload(buf: Buffer) {
  const payload = JSON.parse((await gunz(buf)).toString("utf8"));
  if (payload?.app !== "dasturxon" || typeof payload.tables !== "object") throw new Error("BAD_BACKUP");
  const tables = payload.tables as Record<string, Record<string, unknown>[]>;
  const order = (await existingTables([...DATA_TABLES, "settings", "activity_log"])).filter((t) => t in tables);
  await db.transaction(async (trx) => {
    // Bog'liqlik tartibi teskari: avval bolalar jadvali tozalanadi
    for (const t of [...order].reverse()) await trx(t).delete();
    for (const t of order) for (let i = 0; i < tables[t].length; i += 300) await trx(t).insert(tables[t].slice(i, i + 300));
  });
  if (Array.isArray(payload.files)) {
    for (const f of payload.files as { path: string; data: string }[]) {
      const target = path.resolve(UPLOADS, f.path);
      if (!target.startsWith(UPLOADS + path.sep)) continue; // xavfsizlik: papkadan tashqariga yozilmaydi
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, Buffer.from(f.data, "base64"));
    }
  }
  return payload.createdAt as string;
}

async function prune() {
  const cfg = await getConfig();
  const old = await db("backups").where("type", "auto").where("created_at", "<", dateTimeStr(addDays(new Date(), -cfg.retentionDays)));
  for (const b of old) {
    if (b.file) await fs.rm(path.join(DIR, b.file), { force: true });
    await db("backups").where({ id: b.id }).delete();
  }
}

/** Avtomatik zaxira rejalashtiruvchisi: har daqiqada muddat kelganini tekshiradi */
export function startBackupScheduler() {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const g = await getGeneral();
      if (!g.autoBackup) return;
      const cfg = await getConfig();
      const last = await db("backups").where({ type: "auto", status: "ok" }).orderBy("created_at", "desc").first();
      const now = new Date();
      const lastAt = last ? new Date(String(last.created_at).replace(" ", "T")) : null;
      const [h, m] = cfg.time.split(":").map(Number);
      const slot = new Date(now);
      slot.setHours(h, m, 0, 0);
      const gap = { hourly: 1 / 24, daily: 1, weekly: 7, monthly: 28 }[g.backupFrequency];
      const due = g.backupFrequency === "hourly"
        ? !lastAt || now.getTime() - lastAt.getTime() >= 3600_000
        : now >= slot && (!lastAt || (now.getTime() - lastAt.getTime()) / 864e5 >= gap - 0.5);
      if (due) {
        const r = await createBackup("auto", null);
        await db("activity_log").insert({ user_id: null, type: "backup_created", params: JSON.stringify({ size: `${(r.size / 1048576).toFixed(1)} MB`, auto: "1" }), module: "backup", action: "create", level: "info", created_at: dateTimeStr(new Date()) });
        await prune();
      }
    } catch (e) {
      console.error("Avtomatik zaxira xatosi:", e);
    } finally {
      busy = false;
    }
  };
  setTimeout(tick, 5000);
  setInterval(tick, 60_000);
}

export const backupRouter = Router();
backupRouter.use(requireAuth);

const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

backupRouter.get("/", can("backup", "view"), async (_req, res) => {
  const items = await db("backups").leftJoin("users", "users.id", "backups.user_id").select("backups.*", "users.full_name").orderBy("backups.created_at", "desc").limit(200);
  const ok = items.filter((b: any) => b.status === "ok");
  const g = await getGeneral();
  const cfg = await getConfig();
  let disk: { total: number; free: number } | null = null;
  try {
    await fs.mkdir(DIR, { recursive: true });
    const s = await fs.statfs(DIR);
    disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize };
  } catch { /* statfs mavjud emas */ }
  const count = async (t: string, where?: (q: any) => void) => {
    if (!(await db.schema.hasTable(t))) return null;
    const q = db(t);
    where?.(q);
    return Number((await q.count<{ c: number }[]>({ c: "*" }))[0].c);
  };
  res.json({
    stats: { last: ok[0] ?? null, auto: g.autoBackup, frequency: g.backupFrequency, count: ok.length, totalSize: ok.reduce((a: number, b: any) => a + Number(b.size), 0) },
    items: items.map((b: any) => ({ id: b.id, type: b.type, status: b.status, size: Number(b.size), file: b.file, storage: b.storage, parts: JSON.parse(b.parts), startedAt: b.started_at, finishedAt: b.finished_at, error: b.error, user: b.full_name })),
    config: { ...cfg, cloud: await integrationEnabled("cloud_storage"), enabled: g.autoBackup, frequency: g.backupFrequency },
    disk,
    contents: {
      dishes: await count("dishes"), orders: await count("orders"), customers: await count("users", (q) => q.where("role", "customer")),
      staff: await count("users", (q) => q.whereNot("role", "customer")), products: await count("products"), logs: await count("activity_log"),
    },
  });
});

backupRouter.post("/", can("backup", "create"), async (req, res) => {
  try {
    const r = await createBackup("manual", res.locals.user.id);
    await audit(req, res.locals.user.id, "backup_created", { size: mb(r.size) });
    await prune();
    res.json({ ok: true, ...r });
  } catch {
    res.status(500).json({ error: "BACKUP_FAILED" });
  }
});

backupRouter.put("/config", can("backup", "configure"), async (req, res) => {
  const p = backupConfigSchema.extend({ enabled: z.boolean(), frequency: z.enum(["hourly", "daily", "weekly", "monthly"]) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const { enabled, frequency, ...cfg } = p.data;
  await setSetting("backup", JSON.stringify(cfg));
  // Avtomatik zaxira yoqilganligi va davriyligi umumiy sozlamalar bilan bir joyda saqlanadi
  const g = await getGeneral();
  await setSetting("general", JSON.stringify({ ...g, autoBackup: enabled, backupFrequency: frequency }));
  await audit(req, res.locals.user.id, "backup_settings", {}, { after: p.data });
  res.json({ ok: true });
});

backupRouter.get("/:id/download", can("backup", "view"), async (req, res) => {
  const b = await db("backups").where({ id: Number(req.params.id) }).first();
  if (!b?.file) return res.status(404).json({ error: "NOT_FOUND" });
  res.download(path.join(DIR, b.file), b.file);
});

backupRouter.post("/:id/restore", can("backup", "configure"), async (req, res) => {
  const b = await db("backups").where({ id: Number(req.params.id), status: "ok" }).first();
  if (!b?.file) return res.status(404).json({ error: "NOT_FOUND" });
  try {
    const buf = await fs.readFile(path.join(DIR, b.file));
    await createBackup("manual", res.locals.user.id); // tiklashdan oldingi holat saqlanadi
    const at = await restorePayload(buf);
    await audit(req, res.locals.user.id, "backup_restored", { date: at });
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: "RESTORE_FAILED" });
  }
});

backupRouter.post("/restore-upload", can("backup", "configure"), raw({ type: "application/octet-stream", limit: "300mb" }), async (req, res) => {
  try {
    await createBackup("manual", res.locals.user.id);
    const at = await restorePayload(req.body as Buffer);
    await audit(req, res.locals.user.id, "backup_restored", { date: at });
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: "RESTORE_FAILED" });
  }
});

backupRouter.delete("/:id", can("backup", "delete"), async (req, res) => {
  const b = await db("backups").where({ id: Number(req.params.id) }).first();
  if (!b) return res.status(404).json({ error: "NOT_FOUND" });
  if (b.file) await fs.rm(path.join(DIR, b.file), { force: true });
  await db("backups").where({ id: b.id }).delete();
  await audit(req, res.locals.user.id, "backup_deleted", { date: b.created_at });
  res.json({ ok: true });
});
