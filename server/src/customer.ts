import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { audit } from "./audit.js";
import { dateTimeStr } from "./time.js";
import { createOrder } from "./manager.js";

/** Mijoz paneli (onlayn buyurtma): menyu, savat, buyurtmalar, sevimlilar, manzillar, bonuslar, fikr-mulohaza. */
export const customerRouter = Router();
customerRouter.use(requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  const u = await db("users").where({ id: res.locals.userId }).first();
  if (u?.role !== "customer") return res.status(403).json({ error: "FORBIDDEN" });
  res.locals.user = u;
  next();
});
const num = (v: unknown) => Number(v ?? 0);
const BONUS_RATE = 0.02;

export async function migrateCustomer() {
  const s = () => db.schema;
  if (!(await s().hasTable("customer_addresses"))) await s().createTable("customer_addresses", (t) => {
    t.increments("id").primary(); t.integer("user_id").notNullable(); t.string("label", 40).notNullable(); t.string("address", 160).notNullable(); t.boolean("is_default").notNullable().defaultTo(false);
  });
  if (!(await s().hasTable("favorites"))) await s().createTable("favorites", (t) => { t.integer("user_id").notNullable(); t.integer("dish_id").notNullable(); t.primary(["user_id", "dish_id"]); });
  if (!(await s().hasTable("feedback"))) await s().createTable("feedback", (t) => {
    t.increments("id").primary(); t.integer("user_id").notNullable(); t.integer("order_id"); t.integer("rating").notNullable(); t.string("text", 400).notNullable(); t.string("created_at", 19).notNullable();
  });
  // Barcha panellar bitta oqimda ishlashi uchun demo oshpaz asosiy filialda
  await db("users").where({ username: "oshxona" }).update({ branch_id: await mainBranch() });
  const u = await db("users").where({ username: "mijoz" }).first();
  if (u && !(await db("customer_addresses").where({ user_id: u.id }).first())) {
    await db("customer_addresses").insert([{ user_id: u.id, label: "Uy", address: "Toshkent, Chilonzor, 12-mavze, 5-uy", is_default: true }, { user_id: u.id, label: "Ish", address: "Toshkent, Yunusobod, Amir Temur 108", is_default: false }]);
    const fav = await db("dishes").whereIn("name", ["Osh", "Manti", "Lag‘mon", "Lag'mon"]).select("id");
    if (fav.length) await db("favorites").insert(fav.map((d: any) => ({ user_id: u.id, dish_id: d.id })));
    await db("feedback").insert({ user_id: u.id, rating: 5, text: "Osh juda mazali, yetkazish tez bo‘ldi!", created_at: dateTimeStr(new Date(Date.now() - 3 * 864e5)) });
  }
}

const balance = async (id: number) => {
  const r: any = await db("orders").where({ customer_id: id }).whereNotNull("paid_at").select(db.raw("coalesce(sum(bonus_earned),0) as e"), db.raw("coalesce(sum(bonus_used),0) as u")).first();
  return Math.max(0, num(r?.e) - num(r?.u));
};
const mainBranch = async () => num((await db("branches").where("is_main", true).first())?.id) || 1;
const dishRow = (d: any) => ({ id: d.id, name: d.name, price: num(d.price), image: d.image, categoryId: d.category_id, prep: d.prep_minutes, description: d.description ?? null });

customerRouter.get("/home", async (_req, res) => {
  const me = res.locals.user.id;
  const cats = await db("categories").where({ is_active: true }).orderBy("sort").select("id", "name", "icon");
  const dishes = await db("dishes").where({ is_active: true, available: true }).orderBy("name");
  const top = await db("order_items").join("orders", "orders.id", "order_items.order_id").where("orders.day", ">=", dateTimeStr(new Date(Date.now() - 30 * 864e5)).slice(0, 10))
    .select("order_items.dish_id").sum({ q: "order_items.qty" }).groupBy("order_items.dish_id").orderBy("q", "desc").limit(40);
  const withImg = dishes.filter((d: any) => d.image);
  const pref = ["Osh", "Lag‘mon", "Manti", "Sezar salat", "Qozon kabob", "Pizza"].map((n) => withImg.find((d: any) => d.name === n)).filter(Boolean);
  const popular = [...pref, ...top.map((t: any) => withImg.find((d: any) => d.id === t.dish_id)).filter(Boolean), ...withImg].filter((d, i, a) => a.indexOf(d) === i).slice(0, 6);
  const newest = withImg.find((d: any) => d.name === "Pizza");
  const favs = (await db("favorites").where({ user_id: me }).select("dish_id")).map((f: any) => f.dish_id);
  const u = await db("users").where({ id: me }).first();
  const addr = await db("customer_addresses").where({ user_id: me }).orderBy("is_default", "desc").first();
  res.json({
    user: { name: u.full_name, phone: u.phone }, bonus: await balance(me), address: addr?.address ?? null,
    categories: cats, popular: popular.map((d: any) => ({ ...dishRow(d), tag: d.id === newest?.id ? "new" : popular.indexOf(d) === 0 ? "hit" : null })), favorites: favs,
    dishes: dishes.map(dishRow), hero: { dish: "Plov", price: 33000 },
  });
});

customerRouter.post("/favorites/:id", async (req, res) => {
  const me = res.locals.user.id, id = num(req.params.id);
  const ex = await db("favorites").where({ user_id: me, dish_id: id }).first();
  if (ex) await db("favorites").where({ user_id: me, dish_id: id }).del(); else await db("favorites").insert({ user_id: me, dish_id: id });
  res.json({ ok: true, favorite: !ex });
});

// Telefonni SMS kod bilan tasdiqlash. SMS xizmati ulanmagan: kod javobda qaytadi (demo) — haqiqiy SMS integratsiyasida olib tashlanadi
const otps = new Map<number, { phone: string; code: string; exp: number }>();
const PHONE = /^\+998\d{9}$/;
customerRouter.post("/otp", async (req, res) => {
  const phone = String(req.body?.phone ?? "").replace(/[\s-]/g, "");
  if (!PHONE.test(phone)) return res.status(400).json({ error: "PHONE" });
  const code = String(1000 + Math.floor(Math.random() * 9000));
  otps.set(res.locals.user.id, { phone, code, exp: Date.now() + 5 * 60000 });
  res.json({ ok: true, demoCode: code });
});

const orderReq = z.object({
  phone: z.string().optional(), code: z.string().optional(), name: z.string().trim().max(80).optional(),
  type: z.enum(["delivery", "takeaway"]), address: z.string().max(160).optional(), pay: z.enum(["cash", "card", "click", "payme"]), useBonus: z.boolean().optional(), note: z.string().max(200).optional(),
  items: z.array(z.object({ dishId: z.number().int(), qty: z.number().int().min(1).max(99) })).min(1),
});
customerRouter.post("/orders", async (req, res) => {
  const p = orderReq.safeParse(req.body);
  if (!p.success || (p.data.type === "delivery" && !p.data.address)) return res.status(400).json({ error: "VALIDATION" });
  const me = res.locals.user.id;
  if (!res.locals.user.phone) {
    const o = otps.get(me);
    const phone = String(p.data.phone ?? "").replace(/[\s-]/g, "");
    if (!o || o.exp < Date.now() || o.phone !== phone || o.code !== p.data.code) return res.status(400).json({ error: "OTP" });
    otps.delete(me);
    await db("users").where({ id: me }).update({ phone: `+998 ${phone.slice(4, 6)} ${phone.slice(6, 9)} ${phone.slice(9, 11)} ${phone.slice(11)}`, ...(p.data.name ? { full_name: p.data.name } : {}) });
  }
  const bid = await mainBranch();
  const bal = p.data.useBonus ? await balance(me) : 0;
  const now = dateTimeStr(new Date());
  const r = await createOrder(bid, me, { type: p.data.type, table: null, guests: 1, note: p.data.note, items: p.data.items }, (total) => {
    const used = Math.min(bal, Math.floor(total * 0.3 / 1000) * 1000);
    return { total: total - used, bonus_used: used, bonus_earned: Math.round((total - used) * BONUS_RATE), customer_id: me, pay_method: p.data.pay === "cash" ? "cash" : "card", paid_at: p.data.pay === "cash" ? null : now };
  }).catch(() => null);
  if (!r) return res.status(400).json({ error: "VALIDATION" });
  await db("orders").where({ id: r.id }).update({ staff_id: null });
  if (p.data.type === "delivery" && (await db.schema.hasTable("deliveries"))) await db("deliveries").insert({ branch_id: bid, order_id: r.id, courier_id: null, address: p.data.address!, distance: 3.5, status: "new", pay: p.data.pay === "cash" ? "cash" : "card", fee: 0, created_at: now });
  await audit(req, me, "order_created", { id: String(r.id) });
  res.json({ ok: true, id: r.id });
});

customerRouter.get("/orders", async (_req, res) => {
  const me = res.locals.user.id;
  const rows = await db("orders").where({ customer_id: me }).orderBy("id", "desc").limit(30);
  const ids = rows.map((o: any) => o.id);
  const items = ids.length ? await db("order_items").whereIn("order_id", ids) : [];
  const dels = ids.length && (await db.schema.hasTable("deliveries")) ? await db("deliveries").whereIn("order_id", ids) : [];
  res.json({ rows: rows.map((o: any) => { const d: any = dels.find((x: any) => x.order_id === o.id); return { id: o.id, at: o.created_at, type: o.type, status: o.status, total: num(o.total), bonusUsed: num(o.bonus_used), bonusEarned: num(o.bonus_earned), paid: !!o.paid_at, delivery: d ? { status: d.status, address: d.address } : null, items: items.filter((i: any) => i.order_id === o.id).map((i: any) => ({ dishId: i.dish_id, name: i.name, qty: i.qty, price: num(i.price) })) }; }) });
});

customerRouter.get("/addresses", async (_req, res) => res.json({ rows: await db("customer_addresses").where({ user_id: res.locals.user.id }).orderBy("id") }));
customerRouter.post("/addresses", async (req, res) => {
  const p = z.object({ label: z.string().trim().min(1).max(40), address: z.string().trim().min(5).max(160), isDefault: z.boolean().optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const me = res.locals.user.id;
  if (p.data.isDefault) await db("customer_addresses").where({ user_id: me }).update({ is_default: false });
  await db("customer_addresses").insert({ user_id: me, label: p.data.label, address: p.data.address, is_default: !!p.data.isDefault });
  res.json({ ok: true });
});
customerRouter.delete("/addresses/:id", async (req, res) => { await db("customer_addresses").where({ id: num(req.params.id), user_id: res.locals.user.id }).del(); res.json({ ok: true }); });

customerRouter.get("/bonus", async (_req, res) => {
  const me = res.locals.user.id;
  const rows = await db("orders").where({ customer_id: me }).whereNotNull("paid_at").where((w) => w.where("bonus_earned", ">", 0).orWhere("bonus_used", ">", 0)).orderBy("id", "desc").limit(30);
  res.json({ balance: await balance(me), rate: BONUS_RATE * 100, rows: rows.map((o: any) => ({ id: o.id, at: o.created_at, total: num(o.total), earned: num(o.bonus_earned), used: num(o.bonus_used) })) });
});

customerRouter.get("/feedback", async (_req, res) => res.json({ rows: await db("feedback").where({ user_id: res.locals.user.id }).orderBy("id", "desc") }));
customerRouter.post("/feedback", async (req, res) => {
  const p = z.object({ rating: z.number().int().min(1).max(5), text: z.string().trim().min(3).max(400), orderId: z.number().int().optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("feedback").insert({ user_id: res.locals.user.id, order_id: p.data.orderId ?? null, rating: p.data.rating, text: p.data.text, created_at: dateTimeStr(new Date()) });
  res.json({ ok: true });
});
