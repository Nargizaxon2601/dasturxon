import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { overLimit } from "./license.js";
import { can } from "./rbac.js";
import { checkPassword, setPassword } from "./securitySettings.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";

export const usersRouter = Router();
usersRouter.use(requireAuth);

const num = (v: unknown) => Number(v ?? 0);
const staffQ = () => db("users").whereNot("users.role", "customer");


const toItem = (u: any) => ({
  id: u.id, username: u.username, fullName: u.full_name, phone: u.phone, email: u.email, role: u.role,
  roleName: u.role_name, roleIcon: u.role_icon, branchId: u.branch_id, branchName: u.branch_name ?? null,
  status: u.status, hiredAt: u.hired_at, workStart: u.work_start, workEnd: u.work_end, rating: u.rating,
});

const listCols = ["users.*", "roles.name as role_name", "roles.icon as role_icon", "branches.name as branch_name"];
const joined = () => staffQ().leftJoin("roles", "roles.code", "users.role").leftJoin("branches", "branches.id", "users.branch_id");

/** Ro'yxat + statistika kartalari */
usersRouter.get("/", can("staff", "view"), async (req, res) => {
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const role = String(req.query.role ?? "all");
  const branch = String(req.query.branch ?? "all");
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 5), 100);
  const page = Math.max(Number(req.query.page) || 1, 1);

  const base = joined();
  if (role !== "all") base.where("users.role", role);
  if (branch === "none") base.whereNull("users.branch_id");
  else if (branch !== "all") base.where("users.branch_id", Number(branch));
  if (q) {
    base.where((w) =>
      w.whereRaw("lower(users.full_name) like ?", [`%${q}%`])
        .orWhereRaw("replace(coalesce(users.phone,''), ' ', '') like ?", [`%${q.replace(/\s/g, "")}%`])
        .orWhereRaw("lower(roles.name) like ?", [`%${q}%`])
        .orWhereRaw("lower(users.username) like ?", [`%${q}%`]),
    );
  }
  const total = num((await base.clone().clearSelect().count<{ c: number }[]>({ c: "*" }))[0].c);
  // Tartib: avval rahbarlar, keyin qolganlar (id bo'yicha)
  const rows = await base.clone().select(listCols).orderBy("users.id").limit(limit).offset((page - 1) * limit);

  const byStatus = await staffQ().select("status").count({ c: "*" }).groupBy("status");
  const st = Object.fromEntries(byStatus.map((r: any) => [r.status, num(r.c)]));
  const roles = num((await db("roles").count<{ c: number }[]>({ c: "*" }))[0].c);
  const perms = num((await db("role_permissions").count<{ c: number }[]>({ c: "*" }))[0].c);

  res.json({
    items: rows.map(toItem),
    total, page, limit,
    stats: {
      total: (st.active ?? 0) + (st.blocked ?? 0) + (st.inactive ?? 0),
      active: st.active ?? 0, blocked: st.blocked ?? 0, inactive: st.inactive ?? 0, roles, permissions: perms,
    },
  });
});

/** Faollik jurnali (foydalanuvchilar bo'yicha) */
usersRouter.get("/activity", can("staff", "view"), async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const rows = await db("activity_log").leftJoin("users", "users.id", "activity_log.user_id")
    .select("activity_log.*", "users.full_name as actor").orderBy("activity_log.created_at", "desc").limit(20).offset((page - 1) * 20);
  res.json({ items: rows.map((a: any) => ({ id: a.id, type: a.type, params: JSON.parse(a.params), at: a.created_at, actor: a.actor })) });
});

/** Bitta xodim: ma'lumotlar, ruxsatlar, 30 kunlik statistika */
usersRouter.get("/:id", can("staff", "view"), async (req, res) => {
  const u = await joined().select(listCols).where("users.id", Number(req.params.id)).first();
  if (!u) return res.status(404).json({ error: "NOT_FOUND" });
  const role = await db("roles").where({ code: u.role }).first();
  const perms = role ? await db("role_permissions").where({ role_id: role.id }).select("module", "action") : [];
  const from = dayStr(addDays(new Date(), -29));
  const agg = await db("orders").where("staff_id", u.id).where("day", ">=", from).whereNot("status", "cancelled")
    .count<{ c: number }[]>({ c: "*" }).sum({ s: "total" });
  res.json({
    user: toItem(u),
    permissions: perms.map((p: any) => ({ module: p.module, action: p.action })),
    stats30: { orders: num((agg[0] as any)?.c), sales: num((agg[0] as any)?.s), rating: u.rating },
  });
});

const schema = z.object({
  fullName: z.string().trim().min(3).max(120),
  username: z.string().trim().min(3).max(50).regex(/^[a-z0-9_.]+$/i),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().email().max(120).optional().nullable().or(z.literal("")),
  role: z.string().min(2).max(40),
  branchId: z.number().int().optional().nullable(),
  status: z.enum(["active", "blocked", "inactive"]).optional(),
  hiredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal("")),
  workStart: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable().or(z.literal("")),
  workEnd: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable().or(z.literal("")),
  password: z.string().min(1).max(100).optional().or(z.literal("")),
});

async function validateRefs(role: string | undefined, branchId: number | null | undefined) {
  if (role) {
    const r = await db("roles").where({ code: role }).first();
    if (!r || role === "customer") return "BAD_ROLE";
  }
  if (branchId && !(await db("branches").where({ id: branchId }).first())) return "BAD_BRANCH";
  return null;
}

usersRouter.post("/", can("staff", "create"), async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success || !p.data.password) return res.status(400).json({ error: "VALIDATION" });
  const d = p.data;
  const bad = await validateRefs(d.role, d.branchId);
  if (bad) return res.status(400).json({ error: bad });
  if (await db("users").whereRaw("lower(username) = ?", [d.username.toLowerCase()]).first()) return res.status(409).json({ error: "USERNAME_TAKEN" });
  const pwErr = await checkPassword(d.password!);
  if (pwErr) return res.status(400).json({ error: pwErr });
  if ((d.status ?? "active") === "active" && d.role !== "customer" && (await overLimit("users"))) return res.status(409).json({ error: "PLAN_LIMIT" });
  const [row] = await db("users").insert({
    full_name: d.fullName, username: d.username.toLowerCase(), phone: d.phone || null, email: d.email || null,
    role: d.role, branch_id: d.branchId ?? null, status: d.status ?? "active", hired_at: d.hiredAt || null,
    work_start: d.workStart || null, work_end: d.workEnd || null, password_hash: "-",
  }).returning("id");
  const id = typeof row === "object" ? row.id : row;
  await setPassword(id, d.password!);
  await audit(req, res.locals.user.id, "user_created", { role: d.role, name: d.fullName });
  res.status(201).json({ id });
});

usersRouter.put("/:id", can("staff", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const u = await staffQ().where("users.id", id).first();
  if (!u) return res.status(404).json({ error: "NOT_FOUND" });
  const p = schema.partial().safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const d = p.data;
  const bad = await validateRefs(d.role, d.branchId);
  if (bad) return res.status(400).json({ error: bad });
  // O'zini bloklash yoki o'z rolini o'zgartirishning oldini olish (tizimdan chiqib qolmaslik uchun)
  if (id === res.locals.user.id && ((d.status && d.status !== "active") || (d.role && d.role !== u.role))) {
    return res.status(400).json({ error: "SELF_LOCK" });
  }
  if (d.username && (await db("users").whereRaw("lower(username) = ?", [d.username.toLowerCase()]).whereNot({ id }).first())) {
    return res.status(409).json({ error: "USERNAME_TAKEN" });
  }
  if (d.password) {
    const pwErr = await checkPassword(d.password, id);
    if (pwErr) return res.status(400).json({ error: pwErr });
  }
  const patch: Record<string, unknown> = {};
  if (d.fullName !== undefined) patch.full_name = d.fullName;
  if (d.username !== undefined) patch.username = d.username.toLowerCase();
  if (d.phone !== undefined) patch.phone = d.phone || null;
  if (d.email !== undefined) patch.email = d.email || null;
  if (d.role !== undefined) patch.role = d.role;
  if (d.branchId !== undefined) patch.branch_id = d.branchId;
  if (d.status === "active" && u.status !== "active" && (await overLimit("users"))) return res.status(409).json({ error: "PLAN_LIMIT" });
  if (d.status !== undefined) {
    patch.status = d.status;
    if (d.status === "active") Object.assign(patch, { failed_attempts: 0, lock_reason: null, locked_at: null });
    if (d.status === "blocked" && u.status !== "blocked") Object.assign(patch, { lock_reason: "admin", locked_at: dateTimeStr(new Date()) });
  }
  if (d.hiredAt !== undefined) patch.hired_at = d.hiredAt || null;
  if (d.workStart !== undefined) patch.work_start = d.workStart || null;
  if (d.workEnd !== undefined) patch.work_end = d.workEnd || null;
  if (Object.keys(patch).length) await db("users").where({ id }).update(patch);
  if (d.password) await setPassword(id, d.password);
  // Bloklangan yoki faolsiz xodimning seanslari darhol yakunlanadi
  if (d.status && d.status !== "active") await db("sessions").where({ user_id: id }).whereNull("revoked_at").update({ revoked_at: dateTimeStr(new Date()), revoke_reason: "blocked" });
  if (d.password) await audit(req, res.locals.user.id, "password_changed", { role: u.role, name: u.full_name });
  else await audit(req, res.locals.user.id, "user_updated", { role: d.role ?? u.role, name: d.fullName ?? u.full_name });
  res.json({ ok: true });
});

usersRouter.delete("/:id", can("staff", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  if (id === res.locals.user.id) return res.status(400).json({ error: "SELF_LOCK" });
  const u = await staffQ().where("users.id", id).first();
  if (!u) return res.status(404).json({ error: "NOT_FOUND" });
  await db("orders").where({ staff_id: id }).update({ staff_id: null });
  await db("activity_log").where({ user_id: id }).update({ user_id: null });
  await db("users").where({ id }).delete();
  await audit(req, res.locals.user.id, "user_deleted", { role: u.role, name: u.full_name });
  res.json({ ok: true });
});
