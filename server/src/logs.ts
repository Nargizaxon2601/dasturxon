import { Router } from "express";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";

export const logsRouter = Router();
logsRouter.use(requireAuth);

/** Tab -> filtr */
function applyTab(q: any, tab: string) {
  if (tab === "logins") q.whereIn("activity_log.type", ["login", "logout", "login_failed", "new_device_login"]);
  else if (tab === "changes") q.whereIn("activity_log.action", ["create", "edit"]).whereNot("activity_log.module", "auth");
  else if (tab === "deletes") q.where("activity_log.action", "delete");
  else if (tab === "settings") q.where("activity_log.action", "configure");
  else if (tab === "security") q.where((w: any) => w.whereIn("activity_log.module", ["security", "auth"]).whereIn("activity_log.level", ["warning", "critical"]));
  else if (tab === "audit") q.whereIn("activity_log.level", ["warning", "critical"]);
}

function filtered(p: Record<string, string>) {
  const q = db("activity_log").leftJoin("users", "users.id", "activity_log.user_id");
  applyTab(q, p.tab ?? "all");
  if (p.from) q.where("activity_log.created_at", ">=", `${p.from} 00:00:00`);
  if (p.to) q.where("activity_log.created_at", "<=", `${p.to} 23:59:59`);
  if (p.user) p.user === "system" ? q.whereNull("activity_log.user_id") : q.where("activity_log.user_id", Number(p.user));
  if (p.action) q.where("activity_log.action", p.action);
  if (p.module) q.where("activity_log.module", p.module);
  if (p.q) {
    const s = `%${p.q.toLowerCase()}%`;
    q.where((w: any) => w.whereRaw("lower(activity_log.params) like ?", [s]).orWhereRaw("lower(activity_log.type) like ?", [s])
      .orWhere("activity_log.ip", "like", s).orWhereRaw("lower(users.full_name) like ?", [s]).orWhere("activity_log.module", "like", s));
  }
  return q;
}

const row = (r: any) => ({
  id: r.id, at: r.created_at, type: r.type, module: r.module, action: r.action, level: r.level, ip: r.ip, device: r.device,
  params: JSON.parse(r.params || "{}"), details: r.details ? JSON.parse(r.details) : null,
  user: r.user_id ? { id: r.user_id, name: r.full_name, role: r.role } : null,
});
const cols = ["activity_log.*", "users.full_name", "users.role"];
const num = (v: any) => Number(v ?? 0);

logsRouter.get("/", can("logs", "view"), async (req, res) => {
  const p = req.query as Record<string, string>;
  const limit = Math.min(100, Math.max(5, Number(p.limit) || 10));
  const page = Math.max(1, Number(p.page) || 1);
  const total = num((await filtered(p).count<{ c: number }[]>({ c: "*" }))[0].c);
  const items = await filtered(p).select(cols).orderBy("activity_log.created_at", "desc").orderBy("activity_log.id", "desc").limit(limit).offset((page - 1) * limit);

  // Statistika (sana filtri bo'yicha)
  const base = () => filtered({ from: p.from, to: p.to });
  const c = async (fn: (q: any) => void) => { const q = base(); fn(q); return num((await q.count<{ c: number }[]>({ c: "*" }))[0].c); };
  const all = await c(() => undefined);
  const logins = await c((q) => q.whereIn("activity_log.type", ["login", "logout", "login_failed", "new_device_login"]));
  const changes = await c((q) => q.whereIn("activity_log.action", ["create", "edit"]).whereNot("activity_log.module", "auth"));
  const deletes = await c((q) => q.where("activity_log.action", "delete"));
  const settings = await c((q) => q.where("activity_log.action", "configure"));
  const security = await c((q) => applyTab(q, "security"));

  // Xavfsizlik ogohlantirishlari: oxirgi 7 kun
  const since = dateTimeStr(addDays(new Date(), -7));
  const alerts = await db("activity_log").leftJoin("users", "users.id", "activity_log.user_id")
    .whereIn("type", ["account_locked", "new_device_login", "sessions_revoked_all", "logs_cleared"]).where("activity_log.created_at", ">=", since)
    .select(cols).orderBy("activity_log.created_at", "desc").limit(5);
  const users = await db("users").whereNot("role", "customer").select("id", "full_name").orderBy("full_name");

  res.json({
    items: items.map(row), total, page, limit,
    stats: { all, logins, changes, deletes, settings, security, other: Math.max(0, all - logins - changes - deletes - settings) },
    alerts: alerts.map(row), users: users.map((u: any) => ({ id: u.id, name: u.full_name })),
  });
});

logsRouter.get("/export", can("logs", "view"), async (req, res) => {
  const p = req.query as Record<string, string>;
  const items = await filtered(p).select(cols).orderBy("activity_log.created_at", "desc").limit(50000);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = ["id;sana;foydalanuvchi;rol;hodisa;modul;amal;daraja;ip;qurilma;parametrlar"];
  for (const r of items as any[]) lines.push([r.id, r.created_at, r.full_name ?? "Tizim", r.role ?? "", r.type, r.module, r.action, r.level, r.ip ?? "", r.device ?? "", r.params].map(esc).join(";"));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="dasturxon-log-${dayStr(new Date())}.csv"`);
  res.send("﻿" + lines.join("\n"));
});

/** Jurnalni tozalash: belgilangan kundan eski yozuvlar o'chiriladi (0 = hammasi). Tozalash ham jurnalga yoziladi. */
logsRouter.post("/clear", can("logs", "delete"), async (req, res) => {
  const days = Number(req.body?.olderThanDays);
  if (![0, 30, 90, 180, 365].includes(days)) return res.status(400).json({ error: "VALIDATION" });
  const q = db("activity_log");
  if (days > 0) q.where("created_at", "<", dateTimeStr(addDays(new Date(), -days)));
  const n = await q.delete();
  await audit(req, res.locals.user.id, "logs_cleared", { count: String(n), days: String(days) });
  res.json({ ok: true, count: n });
});
