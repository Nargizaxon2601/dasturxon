import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { audit } from "./audit.js";
import { dateTimeStr, dayStr } from "./time.js";
import { branchOf, createOrder, orderSchema } from "./manager.js";
import { receipt } from "./cashier.js";

/** Ofitsiant paneli: o'z stollari, faol buyurtmalar, mijoz chaqiruvlari, hisob. Faqat o'z filiali. */
export const waiterRouter = Router();
waiterRouter.use(requireAuth);
const num = (v: unknown) => Number(v ?? 0);
const ACTIVE = ["new", "preparing", "ready"];
const MY_TABLES = 15;

export async function migrateWaiter() {
  const s = () => db.schema;
  if (!(await s().hasColumn("orders", "bill_at"))) await s().alterTable("orders", (t) => { t.string("bill_at", 19); });
  if (!(await s().hasTable("waiter_calls"))) await s().createTable("waiter_calls", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("table_no").notNullable(); t.string("kind", 10).notNullable();
    t.string("created_at", 19).notNullable(); t.string("answered_at", 19);
  });
  const now = new Date();
  const today = dayStr(now);
  const ago = (m: number) => dateTimeStr(new Date(now.getTime() - m * 60000));
  const dishes = await db("dishes").where({ is_active: true }).select("id", "name", "price", "category_id").orderBy("id").limit(40);
  for (const w of await db("users").where({ role: "waiter", username: "ofitsiant" }).whereNotNull("branch_id").select("id", "branch_id")) { // demo ofitsiant
    // Bugungi bir qism yakunlangan zal buyurtmalari shu ofitsiantniki
    const mine = num((await db("orders").where({ staff_id: w.id, day: today, status: "completed" }).count({ c: "*" }).first())?.c);
    const done = mine >= 15 ? [] : await db("orders").where({ branch_id: w.branch_id, day: today, type: "dine_in", status: "completed" }).select("id").orderBy("id").limit(24);
    if (done.length) await db("orders").whereIn("id", done.map((o: any) => o.id)).update({ staff_id: w.id });
    // Band stollarda ochiq (to'lanmagan) buyurtma bo'lsin
    const tables = await db("restaurant_tables").where({ branch_id: w.branch_id, status: "busy" }).where("number", "<=", MY_TABLES);
    for (const [n, tb] of (tables as any[]).entries()) {
      const open = await db("orders").where({ branch_id: w.branch_id, table_no: tb.number, day: today }).whereNull("paid_at").whereIn("status", ACTIVE).first();
      const since = tb.since && tb.since <= dateTimeStr(now) ? tb.since : ago(15 + n * 9);
      if (open) { await db("orders").where({ id: open.id }).update({ staff_id: w.id }); continue; }
      const pick = [0, 1, 2, 3].map((i) => dishes[(tb.number * 3 + i * 5) % dishes.length]).slice(0, 2 + (tb.number % 3));
      const items = pick.map((d: any, i: number) => ({ dish_id: d.id, name: d.name, category_id: d.category_id, qty: i === pick.length - 1 ? 1 + (tb.number % 4) : 1, price: num(d.price), cost: Math.round(num(d.price) * 0.35) }));
      const total = items.reduce((a, i) => a + i.qty * i.price, 0);
      const [row] = await db("orders").insert({ branch_id: w.branch_id, type: "dine_in", status: ["preparing", "ready", "preparing", "new"][n % 4], total, cost: Math.round(total * 0.35), staff_id: w.id, day: today, created_at: since, guests: 2 + (tb.number % 4), table_no: tb.number, started_at: since }).returning("id");
      const id = typeof row === "object" ? row.id : row;
      await db("order_items").insert(items.map((i) => ({ ...i, order_id: id })));
      await db("restaurant_tables").where({ id: tb.id }).update({ since });
    }
  }
  // Mijoz chaqiruvlari: har filialda 2 ta ochiq chaqiruv
  for (const b of await db("branches").select("id")) {
    const open = await db("waiter_calls").where({ branch_id: b.id }).whereNull("answered_at").count({ c: "*" }).first();
    if (num(open?.c)) continue;
    const busy = await db("restaurant_tables").where({ branch_id: b.id, status: "busy" }).where("number", "<=", MY_TABLES).orderBy("number").limit(2);
    for (const [i, tb] of (busy as any[]).entries()) await db("waiter_calls").insert({ branch_id: b.id, table_no: tb.number, kind: i ? "bill" : "call", created_at: ago(2 + i * 2) });
  }
}

const minutesSince = (s: string | null) => (s ? Math.max(1, Math.round((Date.now() - new Date(s.replace(" ", "T") + "+05:00").getTime()) / 60000)) : 0);

async function tableOrder(bid: number, no: number) {
  const o = await db("orders").where({ branch_id: bid, table_no: no, day: dayStr(new Date()) }).whereNull("paid_at").whereIn("status", ACTIVE).orderBy("id", "desc").first();
  if (!o) return null;
  const items = await db("order_items").where({ order_id: o.id }).orderBy("id");
  return { id: o.id, table: o.table_no, guests: o.guests, status: o.status, createdAt: o.created_at, minutes: minutesSince(o.created_at), total: num(o.total), bill: !!o.bill_at, items: items.map((i: any) => ({ id: i.id, dishId: i.dish_id, name: i.name, qty: i.qty, price: num(i.price) })) };
}

waiterRouter.get("/dashboard", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const me = res.locals.user.id;
  const today = dayStr(new Date());
  const tables = (await db("restaurant_tables").where("branch_id", bid).where("number", "<=", MY_TABLES).orderBy("number")).map((t: any) => ({ id: t.id, number: t.number, seats: t.seats, hall: t.hall, status: t.status, minutes: t.status === "busy" ? minutesSince(t.since) : 0, reservedFor: t.reserved_for }));
  const active = await db("orders").where({ branch_id: bid, day: today, type: "dine_in" }).whereIn("status", ACTIVE).whereNull("paid_at").where("table_no", "<=", MY_TABLES).orderBy("id");
  const done = await db("orders").where({ branch_id: bid, day: today, staff_id: me }).whereNot("status", "cancelled").select(db.raw("count(*) as c"), db.raw("sum(total) as s")).first();
  const doneN = num((done as any)?.c), doneS = num((done as any)?.s);
  const calls = await db("waiter_calls").where({ branch_id: bid }).whereNull("answered_at").orderBy("created_at", "desc");
  const branch = await db("branches").where("id", bid).first();
  const resv = await db("reservations").leftJoin("restaurant_tables", "restaurant_tables.id", "reservations.table_id").where("reservations.branch_id", bid).where("at", ">=", today).select("reservations.*", "restaurant_tables.number").orderBy("at").limit(20);
  res.json({
    branch: { id: branch.id, name: branch.name },
    cards: { tables: tables.filter((t) => t.status === "busy").length, active: active.length, served: doneN, sales: doneS, rating: 4.8, calls: calls.length },
    tables, active: active.map((o: any) => ({ id: o.id, table: o.table_no, total: num(o.total), time: String(o.created_at).slice(11, 16), status: o.status, bill: !!o.bill_at })),
    calls: calls.map((c: any) => ({ id: c.id, table: c.table_no, kind: c.kind, minutes: minutesSince(c.created_at) })),
    stats: { served: doneN, total: doneS, avg: doneN ? Math.round(doneS / doneN / 1000) * 1000 : 0, rating: 4.8 },
    reservations: resv.map((r: any) => ({ id: r.id, name: r.name, phone: r.phone, guests: r.guests, at: r.at, status: r.status, table: r.number })),
  });
});

waiterRouter.get("/tables/:no", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  res.json({ order: await tableOrder(bid, num(req.params.no)) });
});

waiterRouter.get("/menu", can("catalog", "view"), async (_req, res) => {
  const cats = await db("categories").where({ is_active: true }).orderBy("sort").select("id", "name");
  const dishes = await db("dishes").where({ is_active: true, available: true }).orderBy("name").select("id", "name", "price", "image", "category_id", "prep_minutes");
  res.json({ categories: cats, dishes: dishes.map((d: any) => ({ id: d.id, name: d.name, price: num(d.price), image: d.image, categoryId: d.category_id, prep: d.prep_minutes })) });
});

waiterRouter.post("/orders", can("orders", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = orderSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  if (p.data.table && (await tableOrder(bid, p.data.table))) return res.status(409).json({ error: "TABLE_BUSY" });
  const r = await createOrder(bid, res.locals.user.id, p.data).catch(() => null);
  if (!r) return res.status(400).json({ error: "VALIDATION" });
  await audit(req, res.locals.user.id, "order_created", { id: String(r.id) });
  res.json({ ok: true, id: r.id });
});

// Mavjud buyurtmaga taom qo'shish yoki miqdorni o'zgartirish
waiterRouter.put("/orders/:id/items", can("orders", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ items: z.array(z.object({ dishId: z.number().int(), qty: z.number().int().min(0).max(99) })).min(1) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const o = await db("orders").where({ id: num(req.params.id), branch_id: bid }).whereNull("paid_at").whereIn("status", ACTIVE).first();
  if (!o) return res.status(404).json({ error: "NOT_FOUND" });
  const dishes = await db("dishes").whereIn("id", p.data.items.map((i) => i.dishId));
  await db.transaction(async (trx) => {
    for (const it of p.data.items) {
      const d: any = dishes.find((x: any) => x.id === it.dishId);
      if (!d) continue;
      const ex = await trx("order_items").where({ order_id: o.id, dish_id: d.id }).first();
      if (ex && it.qty === 0) await trx("order_items").where({ id: ex.id }).del();
      else if (ex) await trx("order_items").where({ id: ex.id }).update({ qty: it.qty });
      else if (it.qty > 0) await trx("order_items").insert({ order_id: o.id, dish_id: d.id, name: d.name, category_id: d.category_id, qty: it.qty, price: num(d.price), cost: Math.round(num(d.price) * 0.35) });
    }
    const rows = await trx("order_items").where({ order_id: o.id });
    const total = rows.reduce((a: number, r: any) => a + r.qty * num(r.price), 0);
    await trx("orders").where({ id: o.id }).update({ total, cost: rows.reduce((a: number, r: any) => a + r.qty * num(r.cost), 0), status: o.status === "ready" ? "preparing" : o.status });
  });
  res.json({ ok: true, order: await tableOrder(bid, o.table_no) });
});

// Hisob (chek) ochish: kassaga yuboriladi, chek ma'lumoti qaytadi
waiterRouter.post("/orders/:id/bill", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const o = await db("orders").where({ id: num(req.params.id), branch_id: bid }).first();
  if (!o) return res.status(404).json({ error: "NOT_FOUND" });
  await db("orders").where({ id: o.id }).update({ bill_at: dateTimeStr(new Date()) });
  await db("waiter_calls").where({ branch_id: bid, table_no: o.table_no, kind: "bill" }).whereNull("answered_at").update({ answered_at: dateTimeStr(new Date()) });
  res.json({ ok: true, receipt: await receipt(bid, o.id) });
});
waiterRouter.get("/orders/:id/receipt", can("orders", "view"), async (req, res) => {
  const r = await receipt(await branchOf(req, res), num(req.params.id));
  if (!r) return res.status(404).json({ error: "NOT_FOUND" });
  res.json(r);
});
waiterRouter.patch("/orders/:id/served", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  await db("orders").where({ id: num(req.params.id), branch_id: bid, status: "ready" }).update({ status: "completed" });
  res.json({ ok: true });
});

waiterRouter.patch("/calls/:id", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  await db("waiter_calls").where({ id: num(req.params.id), branch_id: bid }).update({ answered_at: dateTimeStr(new Date()) });
  res.json({ ok: true });
});

// Stolni almashtirish / birlashtirish / bo'shatish
waiterRouter.post("/tables/move", can("tables", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ from: z.number().int(), to: z.number().int(), merge: z.boolean().optional() }).safeParse(req.body);
  if (!p.success || p.data.from === p.data.to) return res.status(400).json({ error: "VALIDATION" });
  const src = await tableOrder(bid, p.data.from);
  if (!src) return res.status(404).json({ error: "NOT_FOUND" });
  const dst = await tableOrder(bid, p.data.to);
  if (dst && !p.data.merge) return res.status(409).json({ error: "TABLE_BUSY" });
  if (!dst && p.data.merge) return res.status(400).json({ error: "VALIDATION" });
  const from = await db("restaurant_tables").where({ branch_id: bid, number: p.data.from }).first();
  if (dst) {
    await db("order_items").where({ order_id: src.id }).update({ order_id: dst.id });
    await db("orders").where({ id: dst.id }).update({ total: dst.total + src.total, guests: num(dst.guests) + num(src.guests) });
    await db("orders").where({ id: src.id }).update({ status: "cancelled", total: 0, note: `#${dst.id} ga birlashtirildi` });
  } else {
    await db("orders").where({ id: src.id }).update({ table_no: p.data.to });
    await db("restaurant_tables").where({ branch_id: bid, number: p.data.to }).update({ status: "busy", since: from?.since ?? dateTimeStr(new Date()), reserved_for: null });
  }
  await db("restaurant_tables").where({ branch_id: bid, number: p.data.from }).update({ status: "free", since: null });
  res.json({ ok: true });
});
waiterRouter.patch("/tables/:no", can("tables", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ status: z.enum(["free", "busy", "reserved"]), reservedFor: z.string().regex(/^\d{2}:\d{2}$/).optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("restaurant_tables").where({ branch_id: bid, number: num(req.params.no) }).update({ status: p.data.status, since: p.data.status === "busy" ? dateTimeStr(new Date()) : null, reserved_for: p.data.status === "reserved" ? p.data.reservedFor ?? null : null });
  res.json({ ok: true });
});

waiterRouter.get("/history", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const page = Math.max(1, num(req.query.page) || 1), limit = 12;
  const q = () => db("orders").where({ branch_id: bid, staff_id: res.locals.user.id });
  const total = num((await q().count({ c: "*" }).first())?.c);
  const rows = await q().orderBy("id", "desc").offset((page - 1) * limit).limit(limit);
  res.json({ total, page, limit, rows: rows.map((o: any) => ({ id: o.id, at: o.created_at, table: o.table_no, guests: o.guests, total: num(o.total), status: o.status, paid: !!o.paid_at })) });
});

waiterRouter.get("/messages", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("kitchen_messages").where({ branch_id: bid }).orderBy("id", "desc").limit(30);
  res.json({ rows: rows.map((m: any) => ({ id: m.id, author: m.author, role: m.role, text: m.text, at: m.created_at })) });
});
waiterRouter.post("/messages", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ text: z.string().trim().min(1).max(300) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const u = await db("users").where({ id: res.locals.user.id }).first();
  await db("kitchen_messages").insert({ branch_id: bid, user_id: u.id, author: u.full_name, role: "Ofitsiant", text: p.data.text, created_at: dateTimeStr(new Date()) });
  res.json({ ok: true });
});

waiterRouter.post("/reservations", can("tables", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().max(30).optional(), guests: z.number().int().min(1).max(50), at: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/), table: z.number().int() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const tb = await db("restaurant_tables").where({ branch_id: bid, number: p.data.table }).first();
  if (!tb) return res.status(404).json({ error: "NOT_FOUND" });
  await db("reservations").insert({ branch_id: bid, table_id: tb.id, name: p.data.name, phone: p.data.phone ?? null, guests: p.data.guests, at: p.data.at, status: "booked" });
  if (p.data.at.slice(0, 10) === dayStr(new Date()) && tb.status === "free") await db("restaurant_tables").where({ id: tb.id }).update({ status: "reserved", reserved_for: p.data.at.slice(11) });
  await audit(req, res.locals.user.id, "reservation_created", { name: p.data.name });
  res.json({ ok: true });
});
