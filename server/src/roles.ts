import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { ACTIONS, can, FLAGS, MODULES, needFlag, SYSTEM_ROLES } from "./rbac.js";
import { dateTimeStr } from "./time.js";

export const rolesRouter = Router();
rolesRouter.use(requireAuth);

const num = (v: unknown) => Number(v ?? 0);
const bool = (v: unknown) => v === true || v === 1 || v === "1";
const now = () => dateTimeStr(new Date());

async function log(userId: number, type: string, params: object) {
  await db("activity_log").insert({ user_id: userId, type, params: JSON.stringify(params), created_at: now() });
}

async function loadRoles() {
  const roles = await db("roles").orderBy("id");
  const perms = await db("role_permissions").select();
  const counts = await db("users").select("role").count({ c: "*" }).groupBy("role");
  const cMap = new Map(counts.map((c: any) => [c.role, num(c.c)]));
  return roles.map((r: any) => ({
    id: r.id, code: r.code, name: r.name, description: r.description, icon: r.icon,
    isSystem: bool(r.is_system), isActive: bool(r.is_active), locked: r.code === "admin",
    users: cMap.get(r.code) ?? 0,
    flags: Object.fromEntries(FLAGS.map((f) => [f, bool(r[f])])),
    permissions: perms.filter((p: any) => p.role_id === r.id).map((p: any) => `${p.module}.${p.action}`),
    createdAt: r.created_at, updatedAt: r.updated_at,
  }));
}

rolesRouter.get("/", can("roles", "view"), async (_req, res) => {
  const roles = await loadRoles();
  const staff = num((await db("users").whereNot("role", "customer").count<{ c: number }[]>({ c: "*" }))[0].c);
  res.json({
    modules: MODULES, actions: ACTIONS, flags: FLAGS, roles,
    stats: {
      roles: roles.length,
      users: staff,
      permissions: roles.reduce((a, r) => a + r.permissions.length, 0),
      active: roles.filter((r) => r.isActive).length,
      system: roles.filter((r) => r.isSystem).length,
      custom: roles.filter((r) => !r.isSystem).length,
    },
  });
});

rolesRouter.get("/:id/users", can("roles", "view"), async (req, res) => {
  const role = await db("roles").where({ id: Number(req.params.id) }).first();
  if (!role) return res.status(404).json({ error: "NOT_FOUND" });
  const rows = await db("users").leftJoin("branches", "branches.id", "users.branch_id")
    .where("users.role", role.code).select("users.id", "users.full_name", "users.phone", "users.status", "branches.name as branch")
    .orderBy("users.id").limit(200);
  res.json({ items: rows.map((u: any) => ({ id: u.id, fullName: u.full_name, phone: u.phone, status: u.status, branch: u.branch })) });
});

rolesRouter.get("/:id/activity", can("roles", "view"), async (req, res) => {
  const role = await db("roles").where({ id: Number(req.params.id) }).first();
  if (!role) return res.status(404).json({ error: "NOT_FOUND" });
  const rows = await db("activity_log").leftJoin("users", "users.id", "activity_log.user_id")
    .where("activity_log.type", "like", "role_%").andWhere("activity_log.params", "like", `%"code":"${role.code}"%`)
    .select("activity_log.*", "users.full_name as actor").orderBy("activity_log.created_at", "desc").limit(30);
  res.json({ items: rows.map((a: any) => ({ id: a.id, type: a.type, params: JSON.parse(a.params), at: a.created_at, actor: a.actor })) });
});

const permList = z.array(z.string().regex(/^[a-z_]+\.[a-z_]+$/)).max(MODULES.length * ACTIONS.length);
function cleanPerms(list: string[]) {
  return [...new Set(list)].filter((p) => {
    const [m, a] = p.split(".");
    return (MODULES as readonly string[]).includes(m) && (ACTIONS as readonly string[]).includes(a);
  });
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(200).optional().default(""),
  copyFrom: z.number().int().optional().nullable(),
});

rolesRouter.post("/", can("roles", "create"), needFlag("manage_roles"), async (req, res) => {
  const p = createSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const { name, description, copyFrom } = p.data;
  if (await db("roles").whereRaw("lower(name) = ?", [name.toLowerCase()]).first()) return res.status(409).json({ error: "NAME_TAKEN" });
  const code = `custom_${Date.now().toString(36)}`;
  const src = copyFrom ? await db("roles").where({ id: copyFrom }).first() : null;
  const [row] = await db("roles").insert({
    code, name, description, icon: "users", is_system: false, created_at: now(), updated_at: now(),
    ...Object.fromEntries(FLAGS.map((f) => [f, src ? bool(src[f]) : false])),
  }).returning("id");
  const id = typeof row === "object" ? row.id : row;
  if (src) {
    const perms = await db("role_permissions").where({ role_id: src.id });
    if (perms.length) await db("role_permissions").insert(perms.map((x: any) => ({ role_id: id, module: x.module, action: x.action })));
  }
  await log(res.locals.user.id, "role_created", { code, name });
  res.status(201).json({ id });
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(200).optional(),
  isActive: z.boolean().optional(),
  permissions: permList.optional(),
  flags: z.record(z.string(), z.boolean()).optional(),
});

rolesRouter.put("/:id", can("roles", "edit"), needFlag("manage_roles"), async (req, res) => {
  const id = Number(req.params.id);
  const role = await db("roles").where({ id }).first();
  if (!role) return res.status(404).json({ error: "NOT_FOUND" });
  const p = updateSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const d = p.data;
  // Administrator roli qulflangan: uning ruxsatlarini kamaytirib tizimni boshqaruvsiz qoldirib bo'lmaydi
  if (role.code === "admin" && (d.permissions || d.flags || d.isActive === false)) return res.status(400).json({ error: "LOCKED" });
  if (d.name && (await db("roles").whereRaw("lower(name) = ?", [d.name.toLowerCase()]).whereNot({ id }).first())) {
    return res.status(409).json({ error: "NAME_TAKEN" });
  }
  await db.transaction(async (trx) => {
    const patch: Record<string, unknown> = { updated_at: now() };
    if (d.name !== undefined) patch.name = d.name;
    if (d.description !== undefined) patch.description = d.description;
    if (d.isActive !== undefined) patch.is_active = d.isActive;
    if (d.flags) for (const f of FLAGS) if (f in d.flags) patch[f] = d.flags[f];
    await trx("roles").where({ id }).update(patch);
    if (d.permissions) {
      await trx("role_permissions").where({ role_id: id }).delete();
      const rows = cleanPerms(d.permissions).map((x) => ({ role_id: id, module: x.split(".")[0], action: x.split(".")[1] }));
      if (rows.length) await trx("role_permissions").insert(rows);
    }
  });
  await log(res.locals.user.id, "role_updated", { code: role.code, name: d.name ?? role.name });
  res.json({ ok: true });
});

/** Tizim roli uchun standart ruxsatlar (maxsus rol uchun — ruxsatlarsiz) */
rolesRouter.post("/:id/reset", can("roles", "edit"), needFlag("manage_roles"), async (req, res) => {
  const id = Number(req.params.id);
  const role = await db("roles").where({ id }).first();
  if (!role) return res.status(404).json({ error: "NOT_FOUND" });
  if (role.code === "admin") return res.status(400).json({ error: "LOCKED" });
  const def = SYSTEM_ROLES.find((r) => r.code === role.code);
  await db.transaction(async (trx) => {
    await trx("role_permissions").where({ role_id: id }).delete();
    const rows = def ? Object.entries(def.perms).flatMap(([m, acts]) => (acts ?? []).map((a) => ({ role_id: id, module: m, action: a }))) : [];
    if (rows.length) await trx("role_permissions").insert(rows);
    await trx("roles").where({ id }).update({
      ...Object.fromEntries(FLAGS.map((f) => [f, def ? def.flags.includes(f) : false])), updated_at: now(),
    });
  });
  await log(res.locals.user.id, "role_reset", { code: role.code, name: role.name });
  res.json({ ok: true });
});

rolesRouter.delete("/:id", can("roles", "delete"), needFlag("manage_roles"), async (req, res) => {
  const id = Number(req.params.id);
  const role = await db("roles").where({ id }).first();
  if (!role) return res.status(404).json({ error: "NOT_FOUND" });
  if (bool(role.is_system)) return res.status(400).json({ error: "SYSTEM_ROLE" });
  if (await db("users").where({ role: role.code }).first()) return res.status(409).json({ error: "HAS_USERS" });
  await db("roles").where({ id }).delete();
  await log(res.locals.user.id, "role_deleted", { code: role.code, name: role.name });
  res.json({ ok: true });
});
