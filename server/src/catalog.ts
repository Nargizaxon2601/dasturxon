import { Router } from "express";
import fs from "node:fs/promises";
import { z } from "zod";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { dateTimeStr, dayStr } from "./time.js";

export const catalogRouter = Router();
catalogRouter.use(requireAuth);
const num = (v: unknown) => Number(v ?? 0);
const idOf = (row: any) => (typeof row === "object" ? row.id : row);

/** Har bir taomning tannarxi retsept bo'yicha hisoblanadi: Σ (miqdor × mahsulot narxi) */
async function costs(): Promise<Map<number, number>> {
  const rows = await db("recipes").join("products", "products.id", "recipes.product_id").select("recipes.dish_id", "recipes.qty", "products.cost");
  const m = new Map<number, number>();
  for (const r of rows as any[]) m.set(r.dish_id, (m.get(r.dish_id) ?? 0) + num(r.qty) * num(r.cost));
  return m;
}

const dishOut = (d: any, cost: number) => ({
  id: d.id, code: d.code, name: d.name, subtitle: d.subtitle, categoryId: d.category_id, category: d.cat_name, categoryIcon: d.cat_icon, categoryColor: d.cat_color,
  price: num(d.price), cost: Math.round(cost), margin: num(d.price) > 0 ? Math.round(((num(d.price) - cost) / num(d.price)) * 100) : 0,
  image: d.image, unit: d.unit, prepMinutes: d.prep_minutes, calories: d.calories, description: d.description,
  isActive: !!d.is_active, available: !!d.available, delivery: !!d.delivery, dineIn: !!d.dine_in, mobile: !!d.mobile, tempDisabled: !!d.temp_disabled, seasonal: !!d.seasonal,
});

catalogRouter.get("/", can("catalog", "view"), async (req, res) => {
  const p = req.query as Record<string, string>;
  const cost = await costs();
  const q = db("dishes").join("categories", "categories.id", "dishes.category_id")
    .select("dishes.*", "categories.name as cat_name", "categories.icon as cat_icon", "categories.color as cat_color").orderBy("dishes.id");
  if (p.q) q.whereRaw("lower(dishes.name) like ?", [`%${p.q.toLowerCase()}%`]);
  if (p.category) q.where("dishes.category_id", Number(p.category));
  if (p.status === "active") q.where({ "dishes.is_active": true, "dishes.available": true });
  if (p.status === "unavailable") q.where((w) => w.where("dishes.available", false).orWhere("dishes.temp_disabled", true));
  if (p.status === "inactive") q.where("dishes.is_active", false);
  if (p.branch && p.branch !== "all") q.whereIn("dishes.id", db("dish_branches").where("branch_id", Number(p.branch)).select("dish_id"));
  const dishes = (await q).map((d: any) => dishOut(d, cost.get(d.id) ?? 0));

  const count = async (t: string) => num((await db(t).count<{ c: number }[]>({ c: "*" }))[0].c);
  const all = await count("dishes");
  const active = num((await db("dishes").where({ is_active: true, available: true }).count<{ c: number }[]>({ c: "*" }))[0].c);
  const today = dayStr(new Date());
  const promos = num((await db("promos").where("is_active", true).where("starts", "<=", today).where("ends", ">=", today).count<{ c: number }[]>({ c: "*" }))[0].c);
  const categories = await db("categories").orderBy("sort");
  const catCounts = await db("dishes").groupBy("category_id").select("category_id").count<{ category_id: number; c: number }[]>({ c: "*" });
  res.json({
    stats: { dishes: all, categories: categories.length, recipes: num((await db("recipes").countDistinct<{ c: number }[]>({ c: "dish_id" }))[0].c), combos: await count("combos"), promos, active },
    dishes,
    categories: categories.map((c: any) => ({ id: c.id, name: c.name, icon: c.icon, color: c.color, sort: c.sort, isActive: !!c.is_active, dishes: num(catCounts.find((x: any) => x.category_id === c.id)?.c) })),
  });
});

catalogRouter.get("/dishes/:id", can("catalog", "view"), async (req, res) => {
  const id = Number(req.params.id);
  const d = await db("dishes").join("categories", "categories.id", "dishes.category_id").where("dishes.id", id)
    .first("dishes.*", "categories.name as cat_name", "categories.icon as cat_icon", "categories.color as cat_color");
  if (!d) return res.status(404).json({ error: "NOT_FOUND" });
  const recipe = await db("recipes").join("products", "products.id", "recipes.product_id").where("dish_id", id).select("products.id", "products.name", "products.unit", "products.cost", "recipes.qty");
  const cost = recipe.reduce((a: number, r: any) => a + num(r.qty) * num(r.cost), 0);
  res.json({
    dish: dishOut(d, cost),
    recipe: recipe.map((r: any) => ({ productId: r.id, name: r.name, unit: r.unit, qty: num(r.qty), cost: num(r.cost) })),
    modifiers: (await db("dish_modifiers").where({ dish_id: id }).select("modifier_id")).map((m: any) => m.modifier_id),
    branches: (await db("dish_branches").where({ dish_id: id }).select("branch_id")).map((b: any) => b.branch_id),
  });
});

const dishSchema = z.object({
  name: z.string().trim().min(2).max(80), subtitle: z.string().trim().max(60).nullable().optional(), code: z.string().trim().min(2).max(20),
  categoryId: z.number().int(), price: z.number().min(0).max(100_000_000), unit: z.string().trim().min(1).max(20),
  prepMinutes: z.number().int().min(0).max(600).nullable().optional(), calories: z.number().int().min(0).max(10000).nullable().optional(),
  description: z.string().max(500).nullable().optional(), isActive: z.boolean(), available: z.boolean(), delivery: z.boolean(), dineIn: z.boolean(),
  mobile: z.boolean(), tempDisabled: z.boolean(), seasonal: z.boolean(),
  recipe: z.array(z.object({ productId: z.number().int(), qty: z.number().positive().max(1000) })).max(60),
  modifiers: z.array(z.number().int()).max(50), branches: z.array(z.number().int()).max(200),
  imageData: z.string().nullable().optional(),
});

async function saveImage(data: string | null | undefined): Promise<string | null | undefined> {
  if (data === undefined) return undefined;
  if (data === null) return null;
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(data);
  if (!m) throw new Error("BAD_IMAGE");
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 3 * 1024 * 1024) throw new Error("TOO_LARGE");
  await fs.mkdir("uploads/dishes", { recursive: true });
  const name = `d-${Date.now()}.${m[1] === "png" ? "png" : m[1] === "webp" ? "webp" : "jpg"}`;
  await fs.writeFile(`uploads/dishes/${name}`, buf);
  return `/uploads/dishes/${name}`;
}

async function writeDish(req: any, res: any, id: number | null) {
  const p = dishSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION", issues: p.error.issues.map((i) => i.path.join(".")) });
  const d = p.data;
  const dup = await db("dishes").where({ code: d.code }).modify((q) => { if (id) q.whereNot({ id }); }).first();
  if (dup) return res.status(409).json({ error: "CODE_TAKEN" });
  let image: string | null | undefined;
  try { image = await saveImage(d.imageData); } catch (e) { return res.status(400).json({ error: (e as Error).message }); }
  const before = id ? await db("dishes").where({ id }).first() : null;
  if (id && !before) return res.status(404).json({ error: "NOT_FOUND" });
  const now = dateTimeStr(new Date());
  const row = {
    name: d.name, subtitle: d.subtitle ?? null, code: d.code, category_id: d.categoryId, price: d.price, unit: d.unit, prep_minutes: d.prepMinutes ?? null,
    calories: d.calories ?? null, description: d.description ?? null, is_active: d.isActive, available: d.available, delivery: d.delivery, dine_in: d.dineIn,
    mobile: d.mobile, temp_disabled: d.tempDisabled, seasonal: d.seasonal, updated_at: now, ...(image !== undefined ? { image } : {}),
  };
  await db.transaction(async (trx) => {
    if (id) await trx("dishes").where({ id }).update(row);
    else id = idOf((await trx("dishes").insert({ ...row, created_at: now }).returning("id"))[0]);
    await trx("recipes").where({ dish_id: id }).delete();
    if (d.recipe.length) await trx("recipes").insert(d.recipe.map((r) => ({ dish_id: id, product_id: r.productId, qty: r.qty })));
    await trx("dish_modifiers").where({ dish_id: id }).delete();
    if (d.modifiers.length) await trx("dish_modifiers").insert(d.modifiers.map((m) => ({ dish_id: id, modifier_id: m })));
    await trx("dish_branches").where({ dish_id: id }).delete();
    if (d.branches.length) await trx("dish_branches").insert(d.branches.map((b) => ({ dish_id: id, branch_id: b })));
  });
  if (!before) await audit(req, res.locals.user.id, "dish_created", { dish: d.name });
  else if (num(before.price) !== d.price) await audit(req, res.locals.user.id, "dish_updated", { dish: d.name, field: "price", from: String(num(before.price)), to: String(d.price) });
  else await audit(req, res.locals.user.id, "recipe_updated", { dish: d.name });
  res.json({ ok: true, id });
}
catalogRouter.post("/dishes", can("catalog", "create"), (req, res) => writeDish(req, res, null));
catalogRouter.put("/dishes/:id", can("catalog", "edit"), (req, res) => writeDish(req, res, Number(req.params.id)));
catalogRouter.delete("/dishes/:id", can("catalog", "delete"), async (req, res) => {
  const d = await db("dishes").where({ id: Number(req.params.id) }).first();
  if (!d) return res.status(404).json({ error: "NOT_FOUND" });
  await db("dishes").where({ id: d.id }).delete();
  await audit(req, res.locals.user.id, "dish_deleted", { dish: d.name });
  res.json({ ok: true });
});
/** Nusxa olish: yangi kod bilan taom va uning retsepti ko'chiriladi */
catalogRouter.post("/dishes/:id/copy", can("catalog", "create"), async (req, res) => {
  const d = await db("dishes").where({ id: Number(req.params.id) }).first();
  if (!d) return res.status(404).json({ error: "NOT_FOUND" });
  let code = `${d.code}-K`;
  for (let i = 2; await db("dishes").where({ code }).first(); i++) code = `${d.code}-K${i}`;
  const now = dateTimeStr(new Date());
  const { id: _id, ...rest } = d;
  const id = idOf((await db("dishes").insert({ ...rest, code, name: `${d.name} (nusxa)`, is_active: false, created_at: now, updated_at: now }).returning("id"))[0]);
  for (const t of ["recipes", "dish_modifiers", "dish_branches"]) {
    const rows = await db(t).where({ dish_id: d.id });
    if (rows.length) await db(t).insert(rows.map((r: any) => ({ ...r, dish_id: id })));
  }
  await audit(req, res.locals.user.id, "dish_created", { dish: `${d.name} (nusxa)` });
  res.json({ ok: true, id });
});

// ----- Kategoriyalar, mahsulotlar, modifikatorlar, setlar, aksiyalar -----
const catSchema = z.object({ name: z.string().trim().min(2).max(60), icon: z.string().max(30), color: z.enum(["orange", "red", "green", "purple", "blue"]), sort: z.number().int(), isActive: z.boolean() });
catalogRouter.post("/categories", can("catalog", "create"), async (req, res) => {
  const p = catSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  if (await db("categories").where({ name: p.data.name }).first()) return res.status(409).json({ error: "NAME_TAKEN" });
  await db("categories").insert({ name: p.data.name, icon: p.data.icon, color: p.data.color, sort: p.data.sort, is_active: p.data.isActive });
  await audit(req, res.locals.user.id, "category_created", { name: p.data.name });
  res.json({ ok: true });
});
catalogRouter.put("/categories/:id", can("catalog", "edit"), async (req, res) => {
  const p = catSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const id = Number(req.params.id);
  if (await db("categories").where({ name: p.data.name }).whereNot({ id }).first()) return res.status(409).json({ error: "NAME_TAKEN" });
  await db("categories").where({ id }).update({ name: p.data.name, icon: p.data.icon, color: p.data.color, sort: p.data.sort, is_active: p.data.isActive });
  await audit(req, res.locals.user.id, "category_updated", { name: p.data.name });
  res.json({ ok: true });
});
catalogRouter.delete("/categories/:id", can("catalog", "delete"), async (req, res) => {
  const c = await db("categories").where({ id: Number(req.params.id) }).first();
  if (!c) return res.status(404).json({ error: "NOT_FOUND" });
  if (await db("dishes").where({ category_id: c.id }).first()) return res.status(409).json({ error: "HAS_DISHES" });
  await db("categories").where({ id: c.id }).delete();
  await audit(req, res.locals.user.id, "category_deleted", { name: c.name });
  res.json({ ok: true });
});

catalogRouter.get("/refs", can("catalog", "view"), async (_req, res) => {
  const cost = await costs();
  const dishes = await db("dishes").select("id", "name", "price").orderBy("name");
  res.json({
    products: (await db("products").orderBy("name")).map((p: any) => ({ id: p.id, name: p.name, unit: p.unit, cost: num(p.cost) })),
    modifiers: (await db("modifiers").orderBy("group_name")).map((m: any) => ({ id: m.id, name: m.name, group: m.group_name, price: num(m.price), isActive: !!m.is_active })),
    combos: (await db("combos").orderBy("id")).map((c: any) => ({ id: c.id, name: c.name, price: num(c.price), items: JSON.parse(c.items), isActive: !!c.is_active })),
    promos: (await db("promos").orderBy("starts", "desc")).map((p: any) => ({ id: p.id, title: p.title, discount: p.discount, categoryId: p.category_id, starts: p.starts, ends: p.ends, isActive: !!p.is_active })),
    dishes: dishes.map((d: any) => ({ id: d.id, name: d.name, price: num(d.price), cost: Math.round(cost.get(d.id) ?? 0) })),
  });
});

/** Oddiy ro'yxatlar uchun umumiy CRUD (modifikator, set, aksiya) */
function simpleCrud(path: string, table: string, schema: z.ZodTypeAny, toRow: (d: any) => Record<string, unknown>, label: (d: any) => string) {
  catalogRouter.post(`/${path}`, can("catalog", "create"), async (req, res) => {
    const p = schema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "VALIDATION" });
    await db(table).insert(toRow(p.data));
    await audit(req, res.locals.user.id, path === "promos" ? "promo_created" : "menu_updated", { title: label(p.data), branch: label(p.data) });
    res.json({ ok: true });
  });
  catalogRouter.put(`/${path}/:id`, can("catalog", "edit"), async (req, res) => {
    const p = schema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "VALIDATION" });
    await db(table).where({ id: Number(req.params.id) }).update(toRow(p.data));
    await audit(req, res.locals.user.id, "menu_updated", { branch: label(p.data) });
    res.json({ ok: true });
  });
  catalogRouter.delete(`/${path}/:id`, can("catalog", "delete"), async (req, res) => {
    await db(table).where({ id: Number(req.params.id) }).delete();
    await audit(req, res.locals.user.id, "menu_updated", { branch: path });
    res.json({ ok: true });
  });
}
simpleCrud("modifiers", "modifiers", z.object({ name: z.string().trim().min(1).max(60), group: z.string().trim().min(1).max(40), price: z.number().min(0), isActive: z.boolean() }),
  (d) => ({ name: d.name, group_name: d.group, price: d.price, is_active: d.isActive }), (d) => d.name);
simpleCrud("combos", "combos", z.object({ name: z.string().trim().min(2).max(80), price: z.number().min(0), items: z.array(z.object({ dishId: z.number().int(), qty: z.number().int().min(1).max(50) })).min(1), isActive: z.boolean() }),
  (d) => ({ name: d.name, price: d.price, items: JSON.stringify(d.items), is_active: d.isActive }), (d) => d.name);
simpleCrud("promos", "promos", z.object({ title: z.string().trim().min(2).max(80), discount: z.number().int().min(1).max(90), categoryId: z.number().int().nullable(), starts: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ends: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), isActive: z.boolean() }).refine((d) => d.ends >= d.starts),
  (d) => ({ title: d.title, discount: d.discount, category_id: d.categoryId, starts: d.starts, ends: d.ends, is_active: d.isActive }), (d) => d.title);
