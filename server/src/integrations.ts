import { Router } from "express";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { dateTimeStr } from "./time.js";

type Field = { key: string; type: "text" | "secret" | "number" | "bool" | "select"; options?: string[]; required?: boolean };
/** Mavjud integratsiyalar katalogi. Maxfiy kalitlar kodda emas — administrator ularni sozlash oynasida kiritadi va ular bazada saqlanadi. */
export const CATALOG: { code: string; name: string; group: "payments" | "maps" | "messaging" | "analytics" | "other"; fields: Field[] }[] = [
  { code: "google_maps", name: "Google Maps", group: "maps", fields: [{ key: "apiKey", type: "secret", required: true }] },
  { code: "yandex_maps", name: "Yandex Maps", group: "maps", fields: [{ key: "apiKey", type: "secret", required: true }] },
  { code: "click", name: "Click", group: "payments", fields: [{ key: "serviceId", type: "text", required: true }, { key: "merchantId", type: "text", required: true }, { key: "secretKey", type: "secret", required: true }] },
  { code: "payme", name: "Payme", group: "payments", fields: [{ key: "merchantId", type: "text", required: true }, { key: "key", type: "secret", required: true }, { key: "testMode", type: "bool" }] },
  { code: "uzum", name: "Uzum Pay", group: "payments", fields: [{ key: "merchantId", type: "text", required: true }, { key: "apiKey", type: "secret", required: true }] },
  { code: "telegram", name: "Telegram Bot", group: "messaging", fields: [{ key: "botToken", type: "secret", required: true }, { key: "chatId", type: "text" }] },
  { code: "sms", name: "SMS xabarnoma", group: "messaging", fields: [{ key: "provider", type: "select", options: ["eskiz", "playmobile"], required: true }, { key: "login", type: "text", required: true }, { key: "password", type: "secret", required: true }, { key: "sender", type: "text" }] },
  { code: "courier", name: "Kuryer yetkazib berish (API)", group: "maps", fields: [{ key: "provider", type: "select", options: ["yandex_delivery", "uzum_tezkor"], required: true }, { key: "apiKey", type: "secret", required: true }] },
  { code: "onec", name: "1C Buxgalteriya", group: "other", fields: [{ key: "url", type: "text", required: true }, { key: "login", type: "text", required: true }, { key: "password", type: "secret", required: true }] },
  { code: "crm", name: "CRM (Aloqa bazasi)", group: "analytics", fields: [{ key: "bonusPercent", type: "number", required: true }, { key: "birthdayDiscount", type: "number" }] },
  { code: "google_analytics", name: "Google Analytics", group: "analytics", fields: [{ key: "measurementId", type: "text", required: true }] },
  { code: "cloud_storage", name: "Bulutli zaxira (S3)", group: "other", fields: [{ key: "endpoint", type: "text", required: true }, { key: "bucket", type: "text", required: true }, { key: "accessKey", type: "text", required: true }, { key: "secretKey", type: "secret", required: true }] },
];
const DEMO_ON = ["google_maps", "yandex_maps", "click", "payme", "telegram", "sms", "crm"];

export async function migrateIntegrations() {
  const s = () => db.schema;
  if (!(await s().hasColumn("integrations", "config"))) {
    await s().alterTable("integrations", (t) => {
      t.text("config").notNullable().defaultTo("{}");
      t.boolean("demo").notNullable().defaultTo(false);
      t.string("connected_at", 19);
      t.string("updated_at", 19);
    });
  }
  const now = new Date();
  for (const c of CATALOG) {
    if (await db("integrations").where({ code: c.code }).first()) continue;
    await db("integrations").insert({ code: c.code, name: c.name, is_active: false, config: "{}" });
  }
  // Boshlang'ich holat: dizayndagi ulangan xizmatlar demo rejimda (haqiqiy kalitlar keyin kiritiladi)
  const fresh = await db("integrations").whereNull("updated_at");
  for (const r of fresh as any[]) {
    const on = DEMO_ON.includes(r.code);
    const at = dateTimeStr(new Date(now.getTime() - (on ? 3600_000 * (DEMO_ON.indexOf(r.code) + 1) : 0)));
    await db("integrations").where({ id: r.id }).update({ is_active: on, demo: on, connected_at: on ? at : null, updated_at: at, config: r.code === "crm" ? JSON.stringify({ bonusPercent: 3, birthdayDiscount: 10 }) : "{}" });
  }
}

const MASK = "••••••••";
const isConnected = (r: any) => !!r.connected_at;
const out = (r: any) => {
  const def = CATALOG.find((c) => c.code === r.code);
  const cfg = JSON.parse(r.config || "{}");
  const values: Record<string, unknown> = {};
  for (const f of def?.fields ?? []) values[f.key] = f.type === "secret" ? (cfg[f.key] ? MASK : "") : cfg[f.key] ?? (f.type === "bool" ? false : "");
  return { code: r.code, name: r.name, group: def?.group ?? "other", enabled: !!r.is_active, connected: isConnected(r), demo: !!r.demo, connectedAt: r.connected_at, fields: def?.fields ?? [], values };
};

export async function integrationEnabled(code: string) {
  const r = await db("integrations").where({ code }).first();
  return !!r && !!r.is_active && isConnected(r);
}

export const integrationsRouter = Router();
integrationsRouter.use(requireAuth);

integrationsRouter.get("/", can("integrations", "view"), async (_req, res) => {
  const rows = await db("integrations").select();
  const list = CATALOG.map((c) => rows.find((r: any) => r.code === c.code)).filter(Boolean).map(out);
  const key = await db("settings").where({ key: "api_key" }).first();
  const webhook = (await db("settings").where({ key: "webhook_url" }).first())?.value ?? "";
  const lastAt = list.map((i) => i.connectedAt).filter(Boolean).sort().pop() ?? null;
  res.json({
    items: list,
    stats: {
      connected: list.filter((i) => i.connected).length, available: list.length, active: list.filter((i) => i.enabled && i.connected).length, lastAt,
      payments: list.some((i) => i.group === "payments" && i.enabled && i.connected), messaging: list.some((i) => i.group === "messaging" && i.enabled && i.connected),
      errors: 0,
    },
    api: { keyPrefix: key ? JSON.parse(key.value).prefix : null, createdAt: key ? JSON.parse(key.value).createdAt : null, webhook },
  });
});

/** Sozlamalarni saqlash. Maxfiy maydon "••••••••" bo'lib kelsa, avvalgi qiymat saqlanib qoladi. */
integrationsRouter.put("/:code", can("integrations", "configure"), async (req, res) => {
  const def = CATALOG.find((c) => c.code === req.params.code);
  const row = await db("integrations").where({ code: String(req.params.code) }).first();
  if (!def || !row) return res.status(404).json({ error: "NOT_FOUND" });
  const prev = JSON.parse(row.config || "{}");
  const body = (req.body?.values ?? {}) as Record<string, unknown>;
  const cfg: Record<string, unknown> = {};
  for (const f of def.fields) {
    let v = body[f.key];
    if (f.type === "secret" && (v === MASK || v === undefined)) v = prev[f.key];
    if (f.type === "number") v = v === "" || v == null ? undefined : Number(v);
    if (f.type === "bool") v = !!v;
    if (typeof v === "string") v = v.trim().slice(0, 300);
    if (f.type === "select" && v && !f.options?.includes(String(v))) return res.status(400).json({ error: "VALIDATION", field: f.key });
    if (v !== undefined && v !== "") cfg[f.key] = v;
  }
  const missing = def.fields.filter((f) => f.required && (cfg[f.key] === undefined || cfg[f.key] === "")).map((f) => f.key);
  const enabled = req.body?.enabled === undefined ? !!row.is_active : !!req.body.enabled;
  if (enabled && missing.length && !row.demo) return res.status(400).json({ error: "MISSING_FIELDS", fields: missing });
  const now = dateTimeStr(new Date());
  const changedCreds = JSON.stringify(cfg) !== JSON.stringify(prev);
  await db("integrations").where({ id: row.id }).update({
    config: JSON.stringify(cfg), is_active: enabled, updated_at: now,
    demo: changedCreds ? false : row.demo,
    connected_at: missing.length ? (changedCreds ? null : row.connected_at) : changedCreds || !row.connected_at ? now : row.connected_at,
  });
  await audit(req, res.locals.user.id, "integration_updated", { name: def.name });
  res.json({ ok: true });
});

/** Ulanishni tekshirish: Telegram uchun haqiqiy so'rov, qolganlari uchun majburiy maydonlar tekshiriladi */
integrationsRouter.post("/:code/test", can("integrations", "configure"), async (req, res) => {
  const def = CATALOG.find((c) => c.code === req.params.code);
  const row = await db("integrations").where({ code: String(req.params.code) }).first();
  if (!def || !row) return res.status(404).json({ error: "NOT_FOUND" });
  if (row.demo) return res.json({ ok: true, demo: true });
  const cfg = JSON.parse(row.config || "{}");
  const missing = def.fields.filter((f) => f.required && !cfg[f.key]).map((f) => f.key);
  if (missing.length) return res.json({ ok: false, error: "MISSING_FIELDS", fields: missing });
  if (def.code === "telegram") {
    try {
      const r = await fetch(`https://api.telegram.org/bot${cfg.botToken}/getMe`, { signal: AbortSignal.timeout(8000) });
      const j = (await r.json()) as { ok: boolean; result?: { username: string } };
      return res.json(j.ok ? { ok: true, info: `@${j.result?.username}` } : { ok: false, error: "INVALID_TOKEN" });
    } catch {
      return res.json({ ok: false, error: "NETWORK" });
    }
  }
  res.json({ ok: true });
});

/** Dasturxon API kaliti: faqat yaratilganda bir marta to'liq ko'rsatiladi, bazada xeshi saqlanadi */
integrationsRouter.post("/api-key", can("integrations", "configure"), async (req, res) => {
  const key = `dtrx_${randomBytes(24).toString("hex")}`;
  const value = { hash: createHash("sha256").update(key).digest("hex"), prefix: key.slice(0, 9), createdAt: dateTimeStr(new Date()) };
  if (await db("settings").where({ key: "api_key" }).first()) await db("settings").where({ key: "api_key" }).update({ value: JSON.stringify(value) });
  else await db("settings").insert({ key: "api_key", value: JSON.stringify(value) });
  await audit(req, res.locals.user.id, "api_key_regenerated", {});
  res.json({ key });
});

integrationsRouter.put("/webhook/url", can("integrations", "configure"), async (req, res) => {
  const url = String(req.body?.url ?? "").trim();
  if (url && !/^https:\/\/[^\s]{3,200}$/.test(url)) return res.status(400).json({ error: "VALIDATION" });
  if (await db("settings").where({ key: "webhook_url" }).first()) await db("settings").where({ key: "webhook_url" }).update({ value: url });
  else await db("settings").insert({ key: "webhook_url", value: url });
  await audit(req, res.locals.user.id, "integration_updated", { name: "Webhook" });
  res.json({ ok: true });
});

/** Tashqi tizimlar uchun ochiq API (X-API-Key bilan): faol menyu */
export const publicApiRouter = Router();
publicApiRouter.use(async (req, res, next) => {
  const key = String(req.get("x-api-key") ?? "");
  const row = await db("settings").where({ key: "api_key" }).first();
  if (!key || !row || JSON.parse(row.value).hash !== createHash("sha256").update(key).digest("hex")) return res.status(401).json({ error: "INVALID_API_KEY" });
  next();
});
publicApiRouter.get("/menu", async (_req, res) => {
  const dishes = await db("dishes").join("categories", "categories.id", "dishes.category_id")
    .where({ "dishes.is_active": true, "dishes.available": true, "dishes.temp_disabled": false })
    .select("dishes.id", "dishes.code", "dishes.name", "dishes.price", "dishes.image", "categories.name as category");
  res.json({ items: dishes.map((d: any) => ({ ...d, price: Number(d.price) })) });
});
