import { Router, Request, Response } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { audit } from "./audit.js";
import { addDays, dateTimeStr, dayStr, parseDay } from "./time.js";

/** Menejer paneli API: barcha so'rovlar menejerning o'z filiali bilan cheklanadi (own_branch_only) */
export const managerRouter = Router();
managerRouter.use(requireAuth);

const num = (v: unknown) => Number(v ?? 0);
const pct = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur ? 100 : 0);
const idOf = (row: any) => (typeof row === "object" ? row.id : row);
/** Operatsion xarajatlar savdoga nisbatan: ish haqi 12%, ijara 5%, kommunal 2%, marketing 3% */
const OPEX = { payroll: 0.12, rent: 0.05, utilities: 0.02, marketing: 0.03 };
const OPEX_RATE = Object.values(OPEX).reduce((a, b) => a + b, 0);
/** Sof foyda = savdo − mahsulot tannarxi − operatsion xarajatlar */
const netOf = (sales: number, cost: number) => Math.round(sales - cost - sales * OPEX_RATE);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Filial: own_branch_only bo'lsa faqat o'z filiali, aks holda ?branch= yoki o'z filiali */
export async function branchOf(req: Request, res: Response) {
  const u = res.locals.user;
  if (res.locals.role?.own_branch_only || !req.query.branch) return num(u.branch_id) || num((await db("branches").where("is_main", true).first())?.id) || 1;
  return num(req.query.branch);
}
const dayParam = (req: Request) => (DAY.test(String(req.query.day ?? "")) ? String(req.query.day) : dayStr(new Date()));
const orders = (bid: number) => db("orders").where("orders.branch_id", bid);
const valid = (bid: number) => orders(bid).whereNot("orders.status", "cancelled");

async function dayTotals(bid: number, from: string, to: string) {
  const r = await valid(bid).whereBetween("day", [from, to])
    .select(db.raw("count(*) as c"), db.raw("coalesce(sum(total),0) as s"), db.raw("coalesce(sum(cost),0) as k"), db.raw("coalesce(sum(guests),0) as g")).first();
  const sales = num(r?.s), count = num(r?.c), profit = netOf(sales, num(r?.k));
  return { sales, orders: count, guests: num(r?.g), avg: count ? Math.round(sales / count) : 0, profit, margin: sales ? Math.round((profit / sales) * 1000) / 10 : 0 };
}
const changes = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.keys(a).map((k) => [k, { value: a[k], change: k === "margin" ? Math.round((a[k] - b[k]) * 10) / 10 : pct(a[k], b[k]) }]));

async function tablesOf(bid: number) {
  const rows = await db("restaurant_tables").where("branch_id", bid).orderBy("number");
  const now = Date.now();
  return rows.map((t: any) => {
    let minutes = 0;
    if (t.status === "busy" && t.since) minutes = Math.max(1, Math.round((now - new Date(t.since.replace(" ", "T")).getTime()) / 60000));
    return { id: t.id, number: t.number, hall: t.hall, seats: t.seats, status: t.status, minutes, reservedFor: t.reserved_for };
  });
}
async function stockAlerts(bid: number) {
  return (await db("stock").join("products", "products.id", "stock.product_id").where("stock.branch_id", bid)
    .whereRaw("stock.qty < stock.min_qty").select("products.id", "products.name", "products.unit", "stock.qty", "stock.min_qty").orderByRaw("stock.qty / stock.min_qty"))
    .map((r: any) => ({ id: r.id, name: r.name, unit: r.unit, qty: num(r.qty), min: num(r.min_qty) }));
}
async function itemsOf(ids: number[]) {
  const items = ids.length ? await db("order_items").whereIn("order_id", ids).orderBy("id") : [];
  const m = new Map<number, any[]>();
  for (const it of items as any[]) m.set(it.order_id, [...(m.get(it.order_id) ?? []), it]);
  return m;
}

managerRouter.get("/dashboard", can("dashboard", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const day = dayParam(req);
  const prevDay = dayStr(addDays(parseDay(day), -1));
  const today = await dayTotals(bid, day, day);
  const yest = await dayTotals(bid, prevDay, prevDay);

  // Soatlik jamlanma (09:00–22:00)
  const hourly = await valid(bid).where("day", day)
    .select(db.raw("cast(substr(created_at, 12, 2) as integer) as h"), db.raw("count(*) as c"), db.raw("sum(total) as s"), db.raw("sum(cost) as k"), db.raw("sum(guests) as g"))
    .groupByRaw("substr(created_at, 12, 2)");
  const hm = new Map(hourly.map((r: any) => [num(r.h), r]));
  const acc = { sales: 0, orders: 0, guests: 0, profit: 0 };
  const series = [] as { hour: string; sales: number; orders: number; guests: number; profit: number }[];
  for (let h = 0; h <= 22; h++) {
    const r: any = hm.get(h);
    if (r) { acc.sales += num(r.s); acc.orders += num(r.c); acc.guests += num(r.g); acc.profit += netOf(num(r.s), num(r.k)); }
    if (h >= 9) series.push({ hour: `${String(h).padStart(2, "0")}:00`, ...acc });
  }

  const cats = await db("order_items").join("orders", "orders.id", "order_items.order_id").leftJoin("categories", "categories.id", "order_items.category_id")
    .where("orders.branch_id", bid).where("orders.day", day).whereNot("orders.status", "cancelled")
    .select("categories.name").sum({ s: db.raw("order_items.qty * order_items.price") }).groupBy("categories.name").orderBy("s", "desc");
  const catTotal = cats.reduce((a: number, c: any) => a + num(c.s), 0);
  const top = cats.slice(0, 4).map((c: any) => ({ name: c.name ?? "—", value: num(c.s) }));
  const rest = catTotal - top.reduce((a, c) => a + c.value, 0);
  if (rest > 0) top.push({ name: "Boshqalar", value: rest });

  const last = await orders(bid).where("day", day).orderBy("created_at", "desc").limit(5);
  const im = await itemsOf(last.map((o: any) => o.id));
  const recent = last.map((o: any) => ({ id: o.id, time: o.created_at.slice(11, 16), table: o.table_no, type: o.type, total: o.total, status: o.status,
    items: (im.get(o.id) ?? []).map((i: any) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", ") }));

  const staff = await valid(bid).where("day", day).join("users", "users.id", "orders.staff_id").leftJoin("roles", "roles.code", "users.role")
    .select("users.id", "users.full_name", "roles.name as position").count({ c: "*" }).sum({ s: "orders.total" })
    .groupBy("users.id", "users.full_name", "roles.name").orderBy("s", "desc").limit(4);

  const d = parseDay(day);
  const mStart = day.slice(0, 8) + "01";
  const pm = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const pmEnd = dayStr(new Date(pm.getFullYear(), pm.getMonth(), Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth(), 0).getDate())));
  const month = await dayTotals(bid, mStart, day);
  const prevMonth = await dayTotals(bid, dayStr(pm), pmEnd);

  const tasks = await db("tasks").where({ branch_id: bid, due: day }).orderBy("id");
  const active = num((await orders(bid).whereIn("status", ["new", "preparing", "ready", "delivering"]).where("day", ">=", dayStr(addDays(new Date(), -1))).count<{ c: number }[]>({ c: "*" }))[0].c);
  const unread = num((await db("notifications").where({ user_id: res.locals.user.id, is_read: false }).count<{ c: number }[]>({ c: "*" }))[0].c);
  const branch = await db("branches").where("id", bid).first();

  res.json({
    day, branch: { id: branch.id, name: branch.name }, cards: changes(today, yest), series, categories: top.map((c) => ({ ...c, share: catTotal ? Math.round((c.value / catTotal) * 1000) / 10 : 0 })),
    recent, tables: await tablesOf(bid), staff: staff.map((s: any) => ({ id: s.id, name: s.full_name, position: s.position, orders: num(s.c), sales: num(s.s) })),
    month: changes({ sales: month.sales, profit: month.profit, margin: month.margin, guests: month.guests }, { sales: prevMonth.sales, profit: prevMonth.profit, margin: prevMonth.margin, guests: prevMonth.guests }),
    stock: (await stockAlerts(bid)).slice(0, 3), tasks: tasks.map((t: any) => ({ id: t.id, title: t.title, done: !!t.done, priority: t.priority })), badges: { orders: active, notifications: unread + (await stockAlerts(bid)).length },
  });
});

/** Umumiy hisobot: davr bo'yicha kunlik savdo, turlar, kategoriyalar, top taomlar */
managerRouter.get("/summary", can("statistics", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const to = DAY.test(String(req.query.to)) ? String(req.query.to) : dayStr(new Date());
  const from = DAY.test(String(req.query.from)) ? String(req.query.from) : dayStr(addDays(parseDay(to), -29));
  const len = Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 864e5) + 1;
  const pTo = dayStr(addDays(parseDay(from), -1)), pFrom = dayStr(addDays(parseDay(from), -len));
  const cur = await dayTotals(bid, from, to), prev = await dayTotals(bid, pFrom, pTo);
  const daily = await valid(bid).whereBetween("day", [from, to]).select("day").count({ c: "*" }).sum({ s: "total" }).sum({ k: "cost" }).groupBy("day").orderBy("day");
  const types = await valid(bid).whereBetween("day", [from, to]).select("type").count({ c: "*" }).sum({ s: "total" }).groupBy("type");
  const base = () => db("order_items").join("orders", "orders.id", "order_items.order_id").where("orders.branch_id", bid).whereBetween("orders.day", [from, to]).whereNot("orders.status", "cancelled");
  const cats = await base().leftJoin("categories", "categories.id", "order_items.category_id").select("categories.name").sum({ s: db.raw("order_items.qty * order_items.price") }).groupBy("categories.name").orderBy("s", "desc");
  const dishes = await base().select("order_items.name").sum({ q: "order_items.qty" }).sum({ s: db.raw("order_items.qty * order_items.price") }).sum({ k: db.raw("order_items.qty * order_items.cost") }).groupBy("order_items.name").orderBy("s", "desc").limit(10);
  const hours = await valid(bid).whereBetween("day", [from, to]).select(db.raw("substr(created_at, 12, 2) as h")).count({ c: "*" }).groupByRaw("substr(created_at, 12, 2)").orderBy("h");
  res.json({
    from, to, cards: changes(cur, prev),
    daily: daily.map((r: any) => ({ day: r.day, orders: num(r.c), sales: num(r.s), profit: netOf(num(r.s), num(r.k)) })),
    types: types.map((r: any) => ({ type: r.type, orders: num(r.c), sales: num(r.s) })),
    categories: cats.map((r: any) => ({ name: r.name ?? "—", value: num(r.s) })),
    dishes: dishes.map((r: any) => ({ name: r.name, qty: num(r.q), sales: num(r.s), profit: num(r.s) - num(r.k) })),
    hours: hours.map((r: any) => ({ hour: r.h, orders: num(r.c) })),
  });
});

// ---------------- Buyurtmalar ----------------
managerRouter.get("/orders", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = req.query as Record<string, string>;
  const day = dayParam(req);
  const page = Math.max(1, num(p.page) || 1), limit = 12;
  const q = orders(bid).where("orders.day", day);
  if (p.status && p.status !== "all") p.status === "active" ? q.whereIn("orders.status", ["new", "preparing", "ready", "delivering"]) : q.where("orders.status", p.status);
  if (p.type && p.type !== "all") q.where("orders.type", p.type);
  if (p.q) q.where((w) => { w.where("orders.id", num(p.q.replace("#", ""))).orWhere("table_no", num(p.q)); });
  const total = num((await q.clone().count<{ c: number }[]>({ c: "*" }))[0].c);
  const rows = await q.clone().leftJoin("users", "users.id", "orders.staff_id").select("orders.*", "users.full_name as staff").orderBy("orders.created_at", "desc").limit(limit).offset((page - 1) * limit);
  const im = await itemsOf(rows.map((o: any) => o.id));
  const statusRows = await orders(bid).where("day", day).select("status").count({ c: "*" }).groupBy("status");
  res.json({
    day, total, page, limit, counts: Object.fromEntries(statusRows.map((r: any) => [r.status, num(r.c)])),
    rows: rows.map((o: any) => ({ id: o.id, time: o.created_at.slice(11, 16), type: o.type, table: o.table_no, guests: o.guests, total: o.total, status: o.status, staff: o.staff,
      items: (im.get(o.id) ?? []).map((i: any) => ({ name: i.name, qty: i.qty, price: i.price })) })),
  });
});

managerRouter.patch("/orders/:id/status", can("orders", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const st = z.enum(["new", "preparing", "ready", "delivering", "completed", "cancelled"]).safeParse(req.body?.status);
  if (!st.success) return res.status(400).json({ error: "VALIDATION" });
  const n = await orders(bid).where("id", num(req.params.id)).update({ status: st.data });
  if (!n) return res.status(404).json({ error: "NOT_FOUND" });
  await audit(req, res.locals.user.id, "order_status", { id: String(req.params.id), status: st.data });
  res.json({ ok: true });
});

export const orderSchema = z.object({
  type: z.enum(["dine_in", "takeaway", "delivery"]), table: z.number().int().nullable(), guests: z.number().int().min(1).max(50), note: z.string().max(200).optional(),
  items: z.array(z.object({ dishId: z.number().int(), qty: z.number().int().min(1).max(99) })).min(1),
});
export type NewOrder = z.infer<typeof orderSchema>;
/** Buyurtma yaratish (menejer va kassir uchun umumiy): tarkib, tannarx, retsept bo'yicha ombordan chiqim, stolni band qilish.
 * extra(total) — qo'shimcha ustunlar (chegirma, to'lov) jami summa asosida hisoblanadi. */
export async function createOrder(bid: number, userId: number, data: NewOrder, extra?: (total: number) => Record<string, unknown>) {
  const dishes = await db("dishes").whereIn("id", data.items.map((i) => i.dishId));
  const recipes = await db("recipes").join("products", "products.id", "recipes.product_id").whereIn("dish_id", dishes.map((d: any) => d.id)).select("recipes.*", "products.cost");
  const now = new Date();
  return db.transaction(async (trx) => {
    let total = 0, cost = 0;
    const rows = data.items.map((it) => {
      const d: any = dishes.find((x: any) => x.id === it.dishId);
      if (!d) throw new Error("DISH");
      const c = Math.round(recipes.filter((r: any) => r.dish_id === d.id).reduce((a: number, r: any) => a + num(r.qty) * num(r.cost), 0));
      total += it.qty * num(d.price); cost += it.qty * c;
      return { dish_id: d.id, name: d.name, category_id: d.category_id, qty: it.qty, price: num(d.price), cost: c };
    });
    const ex = extra?.(total) ?? {};
    const [row] = await trx("orders").insert({ branch_id: bid, type: data.type, status: "new", total: num(ex.total ?? total), cost, staff_id: userId, day: dayStr(now), created_at: dateTimeStr(now), guests: data.guests, table_no: data.table, note: data.note ?? null, ...ex }).returning("id");
    const oid = idOf(row);
    await trx("order_items").insert(rows.map((r) => ({ ...r, order_id: oid })));
    for (const it of data.items) for (const r of recipes.filter((x: any) => x.dish_id === it.dishId) as any[]) {
      const q = num(r.qty) * it.qty;
      await trx("stock").where({ branch_id: bid, product_id: r.product_id }).decrement("qty", q);
      await trx("stock_moves").insert({ branch_id: bid, product_id: r.product_id, type: "sale", qty: q, cost: Math.round(q * num(r.cost)), note: `#${oid}`, user_id: userId, created_at: dateTimeStr(now) });
    }
    if (data.type === "dine_in" && data.table) await trx("restaurant_tables").where({ branch_id: bid, number: data.table }).update({ status: "busy", since: dateTimeStr(now), reserved_for: null });
    return { id: oid as number, total };
  });
}

managerRouter.post("/orders", can("orders", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = orderSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const r = await createOrder(bid, res.locals.user.id, p.data).catch(() => null);
  if (!r) return res.status(400).json({ error: "VALIDATION" });
  await audit(req, res.locals.user.id, "order_created", { id: String(r.id) });
  res.json({ ok: true, id: r.id });
});

// ---------------- Zallar, stollar, bron ----------------
managerRouter.get("/tables", can("tables", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const day = dayParam(req);
  const resv = await db("reservations").leftJoin("restaurant_tables", "restaurant_tables.id", "reservations.table_id").where("reservations.branch_id", bid)
    .where("at", ">=", day).select("reservations.*", "restaurant_tables.number").orderBy("at").limit(50);
  res.json({ tables: await tablesOf(bid), reservations: resv.map((r: any) => ({ id: r.id, name: r.name, phone: r.phone, guests: r.guests, at: r.at, status: r.status, table: r.number, tableId: r.table_id })) });
});
const tableSchema = z.object({ number: z.number().int().min(1).max(999), hall: z.string().trim().min(1).max(40), seats: z.number().int().min(1).max(40) });
managerRouter.post("/tables", can("tables", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = tableSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  if (await db("restaurant_tables").where({ branch_id: bid, number: p.data.number }).first()) return res.status(409).json({ error: "TABLE_EXISTS" });
  await db("restaurant_tables").insert({ branch_id: bid, ...p.data, status: "free" });
  res.json({ ok: true });
});
managerRouter.patch("/tables/:id", can("tables", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const b = req.body ?? {};
  const upd: Record<string, unknown> = {};
  if (b.status) {
    const st = z.enum(["free", "busy", "reserved"]).safeParse(b.status);
    if (!st.success) return res.status(400).json({ error: "VALIDATION" });
    Object.assign(upd, { status: st.data, since: st.data === "busy" ? dateTimeStr(new Date()) : null, reserved_for: st.data === "reserved" ? (/^\d{2}:\d{2}$/.test(b.reservedFor) ? b.reservedFor : "19:00") : null });
  }
  const t = tableSchema.partial().safeParse(b);
  if (t.success) Object.assign(upd, t.data);
  if (!Object.keys(upd).length) return res.status(400).json({ error: "VALIDATION" });
  await db("restaurant_tables").where({ id: num(req.params.id), branch_id: bid }).update(upd);
  res.json({ ok: true });
});
managerRouter.delete("/tables/:id", can("tables", "delete"), async (req, res) => {
  const bid = await branchOf(req, res);
  await db("restaurant_tables").where({ id: num(req.params.id), branch_id: bid }).del();
  res.json({ ok: true });
});
const resSchema = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().max(30).optional(), guests: z.number().int().min(1).max(50), at: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/), tableId: z.number().int().nullable() });
managerRouter.post("/reservations", can("tables", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = resSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("reservations").insert({ branch_id: bid, name: p.data.name, phone: p.data.phone ?? null, guests: p.data.guests, at: p.data.at, table_id: p.data.tableId });
  if (p.data.tableId && p.data.at.slice(0, 10) === dayStr(new Date()))
    await db("restaurant_tables").where({ id: p.data.tableId, branch_id: bid, status: "free" }).update({ status: "reserved", reserved_for: p.data.at.slice(11) });
  await audit(req, res.locals.user.id, "reservation_created", { name: p.data.name });
  res.json({ ok: true });
});
managerRouter.patch("/reservations/:id", can("tables", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const st = z.enum(["booked", "seated", "cancelled"]).safeParse(req.body?.status);
  if (!st.success) return res.status(400).json({ error: "VALIDATION" });
  const r = await db("reservations").where({ id: num(req.params.id), branch_id: bid }).first();
  if (!r) return res.status(404).json({ error: "NOT_FOUND" });
  await db("reservations").where({ id: r.id }).update({ status: st.data });
  if (r.table_id) await db("restaurant_tables").where({ id: r.table_id }).update(st.data === "seated" ? { status: "busy", since: dateTimeStr(new Date()), reserved_for: null } : st.data === "cancelled" ? { status: "free", reserved_for: null } : {});
  res.json({ ok: true });
});

// ---------------- Ombor ----------------
managerRouter.get("/stock", can("stock", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("stock").join("products", "products.id", "stock.product_id").where("stock.branch_id", bid)
    .select("products.id", "products.name", "products.unit", "products.cost", "stock.qty", "stock.min_qty").orderBy("products.name");
  const moves = await db("stock_moves").join("products", "products.id", "stock_moves.product_id").leftJoin("users", "users.id", "stock_moves.user_id")
    .where("stock_moves.branch_id", bid).whereNot("stock_moves.type", "sale").select("stock_moves.*", "products.name", "products.unit", "users.full_name as user").orderBy("stock_moves.id", "desc").limit(30);
  // Kunlik sarf: oxirgi 7 kun sotilgan taomlar × retsept
  const usage = await db("order_items").join("orders", "orders.id", "order_items.order_id").join("recipes", "recipes.dish_id", "order_items.dish_id")
    .where("orders.branch_id", bid).where("orders.day", ">=", dayStr(addDays(new Date(), -7))).whereNot("orders.status", "cancelled")
    .select("recipes.product_id").sum({ q: db.raw("order_items.qty * recipes.qty") }).groupBy("recipes.product_id");
  const um = new Map(usage.map((u: any) => [u.product_id, num(u.q) / 7]));
  const items = rows.map((r: any) => ({ id: r.id, name: r.name, unit: r.unit, cost: num(r.cost), qty: num(r.qty), min: num(r.min_qty), value: Math.round(num(r.qty) * num(r.cost)), perDay: Math.round((um.get(r.id) ?? 0) * 100) / 100 }));
  res.json({
    items, moves: moves.map((m: any) => ({ id: m.id, type: m.type, name: m.name, unit: m.unit, qty: num(m.qty), cost: num(m.cost), note: m.note, user: m.user, at: m.created_at })),
    stats: { products: items.length, low: items.filter((i) => i.qty < i.min).length, value: items.reduce((a, i) => a + i.value, 0), out: items.filter((i) => i.qty <= 0).length },
  });
});
managerRouter.post("/stock/move", can("stock", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ productId: z.number().int(), type: z.enum(["in", "writeoff"]), qty: z.number().positive().max(100000), cost: z.number().min(0).optional(), note: z.string().max(120).optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const prod = await db("products").where("id", p.data.productId).first();
  if (!prod) return res.status(404).json({ error: "NOT_FOUND" });
  const delta = p.data.type === "in" ? p.data.qty : -p.data.qty;
  if (!(await db("stock").where({ branch_id: bid, product_id: prod.id }).first())) await db("stock").insert({ branch_id: bid, product_id: prod.id, qty: 0, min_qty: 0 });
  await db("stock").where({ branch_id: bid, product_id: prod.id }).increment("qty", delta);
  await db("stock_moves").insert({ branch_id: bid, product_id: prod.id, type: p.data.type, qty: p.data.qty, cost: Math.round(p.data.cost ?? p.data.qty * num(prod.cost)), note: p.data.note ?? null, user_id: res.locals.user.id, created_at: dateTimeStr(new Date()) });
  await audit(req, res.locals.user.id, p.data.type === "in" ? "stock_in" : "stock_writeoff", { name: prod.name, qty: String(p.data.qty) });
  res.json({ ok: true });
});
managerRouter.patch("/stock/:productId", can("stock", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ min: z.number().min(0).max(100000) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("stock").where({ branch_id: bid, product_id: num(req.params.productId) }).update({ min_qty: p.data.min });
  res.json({ ok: true });
});

// ---------------- Xodimlar ----------------
managerRouter.get("/staff", can("staff", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const day = dayParam(req), mStart = day.slice(0, 8) + "01";
  const users = await db("users").leftJoin("roles", "roles.code", "users.role").where("users.branch_id", bid).whereNotIn("users.role", ["customer", "admin"])
    .select("users.id", "users.full_name", "users.phone", "users.role", "users.status", "users.rating", "users.work_start", "users.work_end", "users.last_login_at", "roles.name as position").orderBy("users.full_name");
  const agg = async (from: string) => new Map((await valid(bid).whereBetween("day", [from, day]).whereNotNull("staff_id").select("staff_id").count({ c: "*" }).sum({ s: "total" }).groupBy("staff_id"))
    .map((r: any) => [r.staff_id, { orders: num(r.c), sales: num(r.s) }]));
  const td = await agg(day), mo = await agg(mStart);
  const shifts = new Map((await db("shifts").where("day", day).select("user_id", "start", "end")).map((s: any) => [s.user_id, `${s.start}–${s.end}`]));
  res.json({ rows: users.map((u: any) => ({ id: u.id, name: u.full_name, phone: u.phone, role: u.role, position: u.position, status: u.status, rating: u.rating, shift: shifts.get(u.id) ?? null,
    today: td.get(u.id) ?? { orders: 0, sales: 0 }, month: mo.get(u.id) ?? { orders: 0, sales: 0 }, lastLogin: u.last_login_at })) });
});

// ---------------- Mijozlar (CRM) ----------------
managerRouter.get("/customers", can("crm", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = req.query as Record<string, string>;
  const page = Math.max(1, num(p.page) || 1), limit = 12;
  const base = valid(bid).join("users", "users.id", "orders.customer_id");
  if (p.q) base.where((w) => { w.where("users.full_name", "like", `%${p.q}%`).orWhere("users.phone", "like", `%${p.q}%`); });
  const grouped = base.clone().select("users.id", "users.full_name", "users.phone").count({ c: "*" }).sum({ s: "orders.total" }).max({ last: "orders.day" }).groupBy("users.id", "users.full_name", "users.phone");
  const total = num((await db.from(grouped.clone().as("g")).count<{ c: number }[]>({ c: "*" }))[0].c);
  const sort = p.sort === "recent" ? "last" : p.sort === "orders" ? "c" : "s";
  const rows = await grouped.orderBy(sort, "desc").limit(limit).offset((page - 1) * limit);
  const since = dayStr(addDays(new Date(), -30));
  const stats = await valid(bid).whereNotNull("customer_id").select(db.raw("count(distinct customer_id) as n"), db.raw("count(*) as c"), db.raw("sum(total) as s")).first();
  const active = await valid(bid).whereNotNull("customer_id").where("day", ">=", since).select(db.raw("count(distinct customer_id) as n")).first();
  const segment = (c: number, s: number) => (s >= 2_000_000 || c >= 12 ? "vip" : c >= 5 ? "regular" : "new");
  res.json({
    total, page, limit, stats: { customers: num(stats?.n), active: num(active?.n), avg: num(stats?.c) ? Math.round(num(stats?.s) / num(stats?.c)) : 0, ltv: num(stats?.n) ? Math.round(num(stats?.s) / num(stats?.n)) : 0 },
    rows: rows.map((r: any) => ({ id: r.id, name: r.full_name, phone: r.phone, orders: num(r.c), sales: num(r.s), last: r.last, segment: segment(num(r.c), num(r.s)) })),
  });
});

// ---------------- Moliyaviy natijalar ----------------
managerRouter.get("/finance", can("statistics", "view"), async (req, res) => {
  if (!res.locals.role?.view_finance) return res.status(403).json({ error: "FORBIDDEN" });
  const bid = await branchOf(req, res);
  const now = new Date();
  const from = dayStr(new Date(now.getFullYear(), now.getMonth() - 11, 1));
  const rows = await valid(bid).where("day", ">=", from).select(db.raw("substr(day, 1, 7) as m")).count({ c: "*" }).sum({ s: "total" }).sum({ k: "cost" }).groupByRaw("substr(day, 1, 7)").orderBy("m");
  const months = rows.map((r: any) => {
    const sales = num(r.s), cost = num(r.k), opex = Math.round(sales * OPEX_RATE);
    return { month: r.m, orders: num(r.c), sales, cost, gross: sales - cost, opex, net: sales - cost - opex };
  });
  const cur = months[months.length - 1] ?? { sales: 0, cost: 0, gross: 0, opex: 0, net: 0 };
  const writeoff = num((await db("stock_moves").where({ branch_id: bid, type: "writeoff" }).where("created_at", ">=", dayStr(now).slice(0, 8) + "01").sum<{ s: number }[]>({ s: "cost" }))[0].s);
  res.json({ months, current: cur, expenses: [
    { key: "food", value: cur.cost }, ...Object.entries(OPEX).map(([key, r]) => ({ key, value: Math.round(cur.sales * r) })), { key: "writeoff", value: writeoff },
  ] });
});

// ---------------- Hisobotlar (CSV) ----------------
const csv = (rows: (string | number | null)[][]) => "﻿" + rows.map((r) => r.map((c) => { const s = String(c ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\n");
managerRouter.get("/reports/:kind", can("reports", "view"), async (req, res) => {
  if (!res.locals.role?.export_reports) return res.status(403).json({ error: "FORBIDDEN" });
  const bid = await branchOf(req, res);
  const to = DAY.test(String(req.query.to)) ? String(req.query.to) : dayStr(new Date());
  const from = DAY.test(String(req.query.from)) ? String(req.query.from) : dayStr(addDays(parseDay(to), -29));
  let data: (string | number | null)[][] = [];
  switch (req.params.kind) {
    case "sales": data = [["Sana", "Buyurtmalar", "Savdo", "Tannarx", "Foyda"], ...(await valid(bid).whereBetween("day", [from, to]).select("day").count({ c: "*" }).sum({ s: "total" }).sum({ k: "cost" }).groupBy("day").orderBy("day")).map((r: any) => [r.day, num(r.c), num(r.s), num(r.k), num(r.s) - num(r.k)])]; break;
    case "orders": data = [["#", "Vaqt", "Turi", "Stol", "Mehmon", "Summa", "Holat"], ...(await orders(bid).whereBetween("day", [from, to]).orderBy("created_at")).map((o: any) => [o.id, o.created_at, o.type, o.table_no, o.guests, o.total, o.status])]; break;
    case "dishes": data = [["Taom", "Soni", "Savdo", "Tannarx"], ...(await db("order_items").join("orders", "orders.id", "order_items.order_id").where("orders.branch_id", bid).whereBetween("orders.day", [from, to]).whereNot("orders.status", "cancelled").select("order_items.name").sum({ q: "order_items.qty" }).sum({ s: db.raw("order_items.qty * order_items.price") }).sum({ k: db.raw("order_items.qty * order_items.cost") }).groupBy("order_items.name").orderBy("s", "desc")).map((r: any) => [r.name, num(r.q), num(r.s), num(r.k)])]; break;
    case "stock": data = [["Mahsulot", "Birlik", "Qoldiq", "Minimal", "Narx", "Qiymat"], ...(await db("stock").join("products", "products.id", "stock.product_id").where("stock.branch_id", bid).orderBy("products.name")).map((r: any) => [r.name, r.unit, num(r.qty), num(r.min_qty), num(r.cost), Math.round(num(r.qty) * num(r.cost))])]; break;
    case "staff": data = [["Xodim", "Buyurtmalar", "Savdo"], ...(await valid(bid).whereBetween("day", [from, to]).join("users", "users.id", "orders.staff_id").select("users.full_name").count({ c: "*" }).sum({ s: "orders.total" }).groupBy("users.full_name").orderBy("s", "desc")).map((r: any) => [r.full_name, num(r.c), num(r.s)])]; break;
    default: return res.status(404).json({ error: "NOT_FOUND" });
  }
  await audit(req, res.locals.user.id, "report_exported", { kind: req.params.kind });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${req.params.kind}-${from}_${to}.csv"`);
  res.send(csv(data));
});

// ---------------- Rejalashtirish (smenalar) ----------------
managerRouter.get("/shifts", can("staff", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const base = parseDay(dayParam(req));
  const monday = addDays(base, -((base.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => dayStr(addDays(monday, i)));
  const users = await db("users").leftJoin("roles", "roles.code", "users.role").where({ "users.branch_id": bid, "users.status": "active" }).whereNotIn("users.role", ["customer", "admin"])
    .select("users.id", "users.full_name", "users.role", "roles.name as position").orderBy(["users.role", "users.full_name"]);
  const shifts = await db("shifts").whereIn("user_id", users.map((u: any) => u.id)).whereBetween("day", [days[0], days[6]]);
  res.json({ days, rows: users.map((u: any) => ({ id: u.id, name: u.full_name, role: u.role, position: u.position, shifts: Object.fromEntries(shifts.filter((s: any) => s.user_id === u.id).map((s: any) => [s.day, `${s.start}–${s.end}`])) })) });
});
managerRouter.put("/shifts", can("staff", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ userId: z.number().int(), day: z.string().regex(DAY), start: z.string().regex(/^\d{2}:\d{2}$/).nullable(), end: z.string().regex(/^\d{2}:\d{2}$/).nullable() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  if (!(await db("users").where({ id: p.data.userId, branch_id: bid }).first())) return res.status(404).json({ error: "NOT_FOUND" });
  await db("shifts").where({ user_id: p.data.userId, day: p.data.day }).del();
  if (p.data.start && p.data.end) await db("shifts").insert({ user_id: p.data.userId, day: p.data.day, start: p.data.start, end: p.data.end });
  res.json({ ok: true });
});

// ---------------- Vazifalar ----------------
managerRouter.get("/tasks", can("dashboard", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("tasks").leftJoin("users", "users.id", "tasks.assignee_id").where("tasks.branch_id", bid).where("tasks.due", ">=", dayStr(addDays(new Date(), -7)))
    .select("tasks.*", "users.full_name as assignee").orderBy([{ column: "tasks.done" }, { column: "tasks.due" }, { column: "tasks.id" }]);
  const staff = await db("users").where({ branch_id: bid, status: "active" }).whereNotIn("role", ["customer", "admin"]).select("id", "full_name").orderBy("full_name");
  res.json({ rows: rows.map((t: any) => ({ id: t.id, title: t.title, due: t.due, done: !!t.done, priority: t.priority, assignee: t.assignee, assigneeId: t.assignee_id })), staff: staff.map((s: any) => ({ id: s.id, name: s.full_name })) });
});
const taskSchema = z.object({ title: z.string().trim().min(2).max(120), due: z.string().regex(DAY), priority: z.enum(["low", "normal", "high"]), assigneeId: z.number().int().nullable() });
managerRouter.post("/tasks", can("dashboard", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = taskSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("tasks").insert({ branch_id: bid, title: p.data.title, due: p.data.due, priority: p.data.priority, assignee_id: p.data.assigneeId, created_by: res.locals.user.id, created_at: dateTimeStr(new Date()) });
  res.json({ ok: true });
});
managerRouter.patch("/tasks/:id", can("dashboard", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const b = req.body ?? {};
  const upd: Record<string, unknown> = {};
  if (typeof b.done === "boolean") upd.done = b.done;
  const t = taskSchema.partial().safeParse(b);
  if (t.success) { const d = t.data; if (d.title) upd.title = d.title; if (d.due) upd.due = d.due; if (d.priority) upd.priority = d.priority; if (d.assigneeId !== undefined) upd.assignee_id = d.assigneeId; }
  if (!Object.keys(upd).length) return res.status(400).json({ error: "VALIDATION" });
  await db("tasks").where({ id: num(req.params.id), branch_id: bid }).update(upd);
  res.json({ ok: true });
});
managerRouter.delete("/tasks/:id", can("dashboard", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  await db("tasks").where({ id: num(req.params.id), branch_id: bid }).del();
  res.json({ ok: true });
});

// ---------------- Bildirishnomalar ----------------
managerRouter.get("/notifications", can("dashboard", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const today = dayStr(new Date());
  const list: { kind: string; level: "info" | "warning" | "critical"; params: Record<string, string | number>; at: string }[] = [];
  for (const s of await stockAlerts(bid)) list.push({ kind: "low_stock", level: s.qty < s.min / 2 ? "critical" : "warning", params: { name: s.name, qty: s.qty, min: s.min, unit: s.unit }, at: `${today} 08:00` });
  for (const r of await db("reservations").where({ branch_id: bid, status: "booked" }).where("at", "like", `${today}%`)) list.push({ kind: "reservation", level: "info", params: { name: r.name, time: r.at.slice(11), guests: r.guests }, at: `${today} 09:00` });
  for (const t of await db("tasks").where({ branch_id: bid, done: false }).where("due", "<", today)) list.push({ kind: "task_overdue", level: "warning", params: { title: t.title, due: t.due }, at: `${t.due} 18:00` });
  for (const o of await orders(bid).where("status", "new").where("day", today).orderBy("created_at", "desc").limit(5)) list.push({ kind: "new_order", level: "info", params: { id: o.id, total: o.total }, at: o.created_at.slice(0, 16) });
  for (const o of await orders(bid).where("status", "cancelled").where("day", today).orderBy("created_at", "desc").limit(3)) list.push({ kind: "order_cancelled", level: "warning", params: { id: o.id, total: o.total }, at: o.created_at.slice(0, 16) });
  const sys = await db("notifications").where({ user_id: res.locals.user.id }).orderBy("created_at", "desc").limit(10);
  for (const n of sys as any[]) list.push({ kind: n.type, level: "info", params: JSON.parse(n.params || "{}"), at: n.created_at.slice(0, 16) });
  list.sort((a, b) => b.at.localeCompare(a.at));
  res.json({ rows: list });
});
