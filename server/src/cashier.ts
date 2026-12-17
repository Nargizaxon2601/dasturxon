import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { audit } from "./audit.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";
import { branchOf, createOrder, orderSchema } from "./manager.js";

/** Kassir paneli: kassa (POS), to'lovlar, cheklar, qaytarish, bonus, kassa hisoboti va smena. Faqat o'z filiali. */
export const cashierRouter = Router();
cashierRouter.use(requireAuth);

const num = (v: unknown) => Number(v ?? 0);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const METHODS = ["cash", "click", "payme", "card"] as const;
const BONUS_RATE = 0.02;
const dayOf = (v: unknown) => (DAY.test(String(v ?? "")) ? String(v) : dayStr(new Date()));
const round100 = (n: number) => Math.round(n / 100) * 100;

// ---------------- Migratsiya va demo ma'lumot ----------------
export async function migrateCashier() {
  const s = () => db.schema;
  if (!(await s().hasColumn("orders", "pay_method"))) {
    await s().alterTable("orders", (t) => {
      t.integer("discount").notNullable().defaultTo(0); t.integer("bonus_used").notNullable().defaultTo(0); t.integer("bonus_earned").notNullable().defaultTo(0);
      t.string("pay_method", 10); t.string("paid_at", 19); t.integer("refunded").notNullable().defaultTo(0);
    });
  }
  if (!(await s().hasTable("refunds"))) await s().createTable("refunds", (t) => {
    t.increments("id").primary(); t.integer("order_id").notNullable().references("orders.id").onDelete("CASCADE"); t.integer("branch_id").notNullable();
    t.integer("amount").notNullable(); t.string("reason", 120).notNullable(); t.string("method", 10); t.integer("user_id"); t.string("created_at", 19).notNullable();
  });
  if (!(await s().hasTable("cash_shifts"))) await s().createTable("cash_shifts", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE");
    t.string("opened_at", 19).notNullable(); t.string("closed_at", 19); t.integer("opening_cash").notNullable(); t.integer("closing_cash"); t.integer("expected_cash"); t.string("note", 200);
  });
  await seedCashier();
}

async function seedCashier() {
  // To'lov usuli, chegirma va bonuslar (id asosida takrorlanadigan qiymatlar)
  if (await db("orders").whereNull("pay_method").whereNot("status", "cancelled").first()) {
    await db("orders").whereNull("pay_method").whereNot("status", "cancelled").update({
      pay_method: db.raw("case when id % 20 < 9 then 'cash' when id % 20 < 13 then 'click' when id % 20 < 16 then 'payme' else 'card' end"),
      paid_at: db.raw("case when status = 'new' and type = 'dine_in' then null else created_at end"),
      discount: db.raw("case when id % 9 = 0 then cast(total * 5 / 100000 as integer) * 1000 else 0 end"),
      bonus_used: db.raw("case when customer_id is not null and id % 11 = 0 then min(cast(total / 10000 as integer) * 1000, 10000) else 0 end"),
      bonus_earned: db.raw("case when customer_id is not null then cast(total * 2 / 100 as integer) else 0 end"),
    });
    await db("orders").whereNull("paid_at").update({ pay_method: null });
  }
  const now = new Date();
  if (!(await db("refunds").first())) {
    const since = dayStr(addDays(now, -30));
    const rows = await db("orders").where("day", ">=", since).where("status", "completed").whereRaw("id % 97 = 0").select("id", "branch_id", "total", "pay_method", "created_at", "staff_id");
    const reasons = ["Taom sifati bo‘yicha e’tiroz", "Noto‘g‘ri buyurtma", "Mijoz buyurtmadan voz kechdi", "Uzoq kutish"];
    for (const [i, o] of (rows as any[]).entries()) {
      await db("refunds").insert({ order_id: o.id, branch_id: o.branch_id, amount: o.total, reason: reasons[i % 4], method: o.pay_method, user_id: o.staff_id, created_at: o.created_at });
      await db("orders").where({ id: o.id }).update({ refunded: o.total });
    }
  }
  // Kassa smenalari: kassirlar uchun oxirgi 14 kun + bugungi ochiq smena (demo kassir)
  const cashiers = await db("users").where({ role: "cashier", status: "active" }).whereNotNull("branch_id").select("id", "branch_id", "username");
  const today = dayStr(now);
  if (!(await db("cash_shifts").first())) {
    for (let d = 14; d >= 1; d--) {
      const day = dayStr(addDays(now, -d));
      for (const c of cashiers as any[]) {
        if ((c.id + d) % 4 === 0) continue;
        const cash = num((await db("orders").where({ staff_id: c.id, day, pay_method: "cash" }).sum<{ s: number }[]>({ s: "total" }))[0]?.s);
        const expected = 500000 + cash;
        await db("cash_shifts").insert({ branch_id: c.branch_id, user_id: c.id, opened_at: `${day} 09:00:00`, closed_at: `${day} 22:30:00`, opening_cash: 500000, expected_cash: expected, closing_cash: expected - ((c.id + d) % 5 === 0 ? 5000 : 0) });
      }
    }
  }
  for (const c of cashiers as any[]) {
    if (c.username !== "kassir") continue;
    await db("cash_shifts").whereNull("closed_at").where("opened_at", "<", `${today} 00:00:00`).where({ user_id: c.id }).update({ closed_at: db.raw("substr(opened_at, 1, 10) || ' 22:30:00'"), closing_cash: db.raw("opening_cash") });
    if (!(await db("cash_shifts").where({ user_id: c.id }).where("opened_at", ">=", `${today} 00:00:00`).first()))
      await db("cash_shifts").insert({ branch_id: c.branch_id, user_id: c.id, opened_at: `${today} 09:00:00`, opening_cash: 500000 });
  }
}

// ---------------- Yordamchilar ----------------
const orders = (bid: number) => db("orders").where("orders.branch_id", bid);
async function bonusBalance(customerId: number) {
  const r = await db("orders").where({ customer_id: customerId }).whereNotNull("paid_at").select(db.raw("coalesce(sum(bonus_earned),0) as e"), db.raw("coalesce(sum(bonus_used),0) as u")).first();
  return num(r?.e) - num(r?.u);
}
async function openShift(bid: number, userId: number) {
  return db("cash_shifts").where({ branch_id: bid, user_id: userId }).whereNull("closed_at").orderBy("id", "desc").first();
}
export async function receipt(bid: number, id: number) {
  const o = await orders(bid).leftJoin("users as s", "s.id", "orders.staff_id").leftJoin("users as c", "c.id", "orders.customer_id")
    .where("orders.id", id).select("orders.*", "s.full_name as cashier", "c.full_name as customer", "c.phone as customer_phone").first();
  if (!o) return null;
  const items = await db("order_items").where("order_id", id).orderBy("id");
  const branch = await db("branches").where("id", bid).first();
  const refunds = await db("refunds").where("order_id", id).orderBy("id");
  return {
    id: o.id, type: o.type, status: o.status, table: o.table_no, guests: o.guests, createdAt: o.created_at, paidAt: o.paid_at, method: o.pay_method, cashier: o.cashier,
    customer: o.customer ? { id: o.customer_id, name: o.customer, phone: o.customer_phone } : null, note: o.note,
    items: items.map((i: any) => ({ name: i.name, qty: i.qty, price: i.price })), subtotal: o.total + o.discount + o.bonus_used,
    discount: o.discount, bonusUsed: o.bonus_used, bonusEarned: o.bonus_earned, total: o.total, refunded: o.refunded,
    refunds: refunds.map((r: any) => ({ amount: r.amount, reason: r.reason, at: r.created_at })),
    branch: { name: branch.name, address: branch.address, phone: branch.phone },
  };
}
const rowOf = (o: any) => ({ id: o.id, time: o.created_at.slice(11, 16), day: o.day, type: o.type, table: o.table_no, total: o.total, discount: o.discount, bonusUsed: o.bonus_used, method: o.pay_method, paid: !!o.paid_at, status: o.status, refunded: o.refunded, cashier: o.cashier ?? null, customer: o.customer ?? null });

// ---------------- Kassa (POS) bosh sahifasi ----------------
cashierRouter.get("/dashboard", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const today = dayStr(new Date());
  const t = await orders(bid).where("day", today).whereNot("status", "cancelled")
    .select(db.raw("count(*) as c"), db.raw("coalesce(sum(total),0) as s"), db.raw("coalesce(sum(discount),0) as d"), db.raw("coalesce(sum(bonus_earned),0) as b")).first();
  const cats = await db("categories").where("is_active", true).orderBy("sort").select("id", "name", "icon", "color").catch(() => db("categories").orderBy("id").select("id", "name", "icon", "color"));
  const dishes = await db("dishes").join("dish_branches", "dish_branches.dish_id", "dishes.id").where("dish_branches.branch_id", bid).where("dishes.is_active", true)
    .select("dishes.id", "dishes.code", "dishes.name", "dishes.subtitle", "dishes.price", "dishes.image", "dishes.category_id", "dishes.available", "dishes.temp_disabled").orderBy("dishes.id");
  const top = await db("order_items").join("orders", "orders.id", "order_items.order_id").where("orders.branch_id", bid).where("orders.day", ">=", dayStr(addDays(new Date(), -7)))
    .select("order_items.dish_id").sum({ q: "order_items.qty" }).groupBy("order_items.dish_id").orderBy("q", "desc").limit(1);
  const newest = Math.max(0, ...dishes.map((d: any) => d.id));
  const nextNo = num((await db("orders").max<{ m: number }[]>({ m: "id" }))[0]?.m) + 1;
  const promos = await db("promos").where("is_active", true).where("starts", "<=", today).where("ends", ">=", today).select("id", "title", "discount", "category_id");
  const tables = await db("restaurant_tables").where("branch_id", bid).orderBy("number").select("id", "number", "hall", "seats", "status");
  const shift = await openShift(bid, res.locals.user.id);
  const branch = await db("branches").where("id", bid).first();
  const c = num(t?.c), sales = num(t?.s);
  res.json({
    branch: { id: branch.id, name: branch.name }, nextNo, shift: shift ? { id: shift.id, openedAt: shift.opened_at, openingCash: shift.opening_cash } : null,
    cards: { sales, orders: c, avg: c ? Math.round(sales / c) : 0, discounts: num(t?.d), bonus: num(t?.b) },
    categories: cats, promos: promos.map((p: any) => ({ id: p.id, title: p.title, discount: p.discount, categoryId: p.category_id })), tables,
    dishes: dishes.map((d: any) => ({ id: d.id, code: d.code, name: d.name, subtitle: d.subtitle, price: d.price, image: d.image, categoryId: d.category_id, available: !!d.available && !d.temp_disabled,
      badge: d.id === (top[0] as any)?.dish_id ? "popular" : d.id === newest ? "new" : null })),
  });
});

const posSchema = orderSchema.extend({
  customerId: z.number().int().nullable().optional(), discount: z.number().int().min(0).default(0), bonusUse: z.number().int().min(0).default(0),
  method: z.enum(METHODS).nullable().optional(), received: z.number().int().min(0).optional(),
});
cashierRouter.post("/orders", can("orders", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = posSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const d = p.data;
  if (d.method && !(await openShift(bid, res.locals.user.id))) return res.status(409).json({ error: "SHIFT_CLOSED" });
  if (d.bonusUse && (!d.customerId || d.bonusUse > (await bonusBalance(d.customerId)))) return res.status(400).json({ error: "BONUS_EXCEEDED" });
  let bad = false;
  const r = await createOrder(bid, res.locals.user.id, d, (subtotal) => {
    const total = subtotal - d.discount - d.bonusUse;
    if (total < 0 || (d.method === "cash" && d.received !== undefined && d.received < total)) bad = true;
    const paid = !!d.method;
    return { total: Math.max(0, total), discount: d.discount, bonus_used: d.bonusUse, customer_id: d.customerId ?? null, pay_method: d.method ?? null,
      paid_at: paid ? dateTimeStr(new Date()) : null, bonus_earned: paid && d.customerId ? round100(Math.max(0, total) * BONUS_RATE) : 0 };
  }).catch(() => null);
  if (!r) return res.status(400).json({ error: "VALIDATION" });
  if (bad) { await db("orders").where({ id: r.id }).del(); return res.status(400).json({ error: "AMOUNT" }); }
  await audit(req, res.locals.user.id, d.method ? "payment_received" : "order_created", { id: String(r.id), amount: String(r.total), method: d.method ?? "" });
  res.json({ ok: true, id: r.id, receipt: await receipt(bid, r.id) });
});

cashierRouter.get("/orders", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = req.query as Record<string, string>;
  const page = Math.max(1, num(p.page) || 1), limit = 12;
  const q = orders(bid).where("orders.day", dayOf(p.day)).leftJoin("users as s", "s.id", "orders.staff_id").leftJoin("users as c", "c.id", "orders.customer_id");
  if (p.status === "paid") q.whereNotNull("orders.paid_at"); else if (p.status === "unpaid") q.whereNull("orders.paid_at").whereNot("orders.status", "cancelled");
  else if (p.status === "refunded") q.where("orders.refunded", ">", 0); else if (p.status === "cancelled") q.where("orders.status", "cancelled");
  if (p.method && p.method !== "all") q.where("orders.pay_method", p.method);
  if (p.q) q.where((w) => { w.where("orders.id", num(p.q.replace(/[#№\s]/g, ""))).orWhere("c.full_name", "like", `%${p.q}%`); });
  const total = num((await q.clone().count<{ c: number }[]>({ c: "*" }))[0].c);
  const rows = await q.select("orders.*", "s.full_name as cashier", "c.full_name as customer").orderBy("orders.created_at", "desc").limit(limit).offset((page - 1) * limit);
  res.json({ total, page, limit, rows: rows.map(rowOf) });
});

cashierRouter.get("/orders/:id", can("orders", "view"), async (req, res) => {
  const r = await receipt(await branchOf(req, res), num(req.params.id));
  r ? res.json(r) : res.status(404).json({ error: "NOT_FOUND" });
});

cashierRouter.post("/orders/:id/pay", can("orders", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ method: z.enum(METHODS) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  if (!(await openShift(bid, res.locals.user.id))) return res.status(409).json({ error: "SHIFT_CLOSED" });
  const o = await orders(bid).where("id", num(req.params.id)).whereNull("paid_at").whereNot("status", "cancelled").first();
  if (!o) return res.status(404).json({ error: "NOT_FOUND" });
  await db("orders").where({ id: o.id }).update({ pay_method: p.data.method, paid_at: dateTimeStr(new Date()), bonus_earned: o.customer_id ? round100(o.total * BONUS_RATE) : 0 });
  await audit(req, res.locals.user.id, "payment_received", { id: String(o.id), amount: String(o.total), method: p.data.method });
  res.json({ ok: true, receipt: await receipt(bid, o.id) });
});

cashierRouter.post("/orders/:id/refund", can("orders", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ amount: z.number().int().positive(), reason: z.string().trim().min(3).max(120) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const o = await orders(bid).where("id", num(req.params.id)).first();
  if (!o || !o.paid_at) return res.status(404).json({ error: "NOT_FOUND" });
  if (p.data.amount > o.total - o.refunded) return res.status(400).json({ error: "AMOUNT" });
  await db("refunds").insert({ order_id: o.id, branch_id: bid, amount: p.data.amount, reason: p.data.reason, method: o.pay_method, user_id: res.locals.user.id, created_at: dateTimeStr(new Date()) });
  await db("orders").where({ id: o.id }).update({ refunded: o.refunded + p.data.amount });
  await audit(req, res.locals.user.id, "order_refunded", { id: String(o.id), amount: String(p.data.amount) });
  res.json({ ok: true, receipt: await receipt(bid, o.id) });
});

cashierRouter.get("/refunds", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("refunds").leftJoin("users", "users.id", "refunds.user_id").where("refunds.branch_id", bid).where("refunds.created_at", ">=", dayStr(addDays(new Date(), -30)))
    .select("refunds.*", "users.full_name as user").orderBy("refunds.created_at", "desc").limit(50);
  const today = dayStr(new Date());
  res.json({ rows: rows.map((r: any) => ({ id: r.id, orderId: r.order_id, amount: r.amount, reason: r.reason, method: r.method, user: r.user, at: r.created_at })),
    today: rows.filter((r: any) => r.created_at.startsWith(today)).reduce((a: number, r: any) => a + r.amount, 0), month: rows.reduce((a: number, r: any) => a + r.amount, 0) });
});

// ---------------- To'lovlar va kassa hisoboti ----------------
async function dayReport(bid: number, day: string) {
  const by = await orders(bid).where("day", day).whereNotNull("paid_at").select("pay_method").count({ c: "*" }).sum({ s: "total" }).groupBy("pay_method");
  const t = await orders(bid).where("day", day).whereNotNull("paid_at").select(db.raw("count(*) as c"), db.raw("coalesce(sum(total),0) as s"), db.raw("coalesce(sum(discount),0) as d"), db.raw("coalesce(sum(bonus_used),0) as bu"), db.raw("coalesce(sum(bonus_earned),0) as be")).first();
  const unpaid = await orders(bid).where("day", day).whereNull("paid_at").whereNot("status", "cancelled").select(db.raw("count(*) as c"), db.raw("coalesce(sum(total),0) as s")).first();
  const cancelled = num((await orders(bid).where("day", day).where("status", "cancelled").count<{ c: number }[]>({ c: "*" }))[0].c);
  const ref = await db("refunds").where("branch_id", bid).where("created_at", "like", `${day}%`).select("method").sum({ s: "amount" }).count({ c: "*" }).groupBy("method");
  const methods = METHODS.map((m) => ({ method: m, orders: num(by.find((x: any) => x.pay_method === m)?.c), amount: num(by.find((x: any) => x.pay_method === m)?.s), refunds: num(ref.find((x: any) => x.method === m)?.s) }));
  return { day, methods, orders: num(t?.c), gross: num(t?.s), discounts: num(t?.d), bonusUsed: num(t?.bu), bonusEarned: num(t?.be),
    refunds: ref.reduce((a: number, r: any) => a + num(r.s), 0), refundCount: ref.reduce((a: number, r: any) => a + num(r.c), 0), unpaid: { orders: num(unpaid?.c), amount: num(unpaid?.s) }, cancelled };
}
cashierRouter.get("/payments", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const day = dayOf(req.query.day);
  const hourly = await orders(bid).where("day", day).whereNotNull("paid_at").select(db.raw("substr(paid_at, 12, 2) as h"), "pay_method").sum({ s: "total" }).groupByRaw("substr(paid_at, 12, 2), pay_method").orderBy("h");
  const last = await orders(bid).where("orders.day", day).whereNotNull("orders.paid_at").leftJoin("users as s", "s.id", "orders.staff_id").leftJoin("users as c", "c.id", "orders.customer_id")
    .select("orders.*", "s.full_name as cashier", "c.full_name as customer").orderBy("orders.paid_at", "desc").limit(15);
  res.json({ report: await dayReport(bid, day), hourly: hourly.map((h: any) => ({ hour: h.h, method: h.pay_method, amount: num(h.s) })), rows: last.map(rowOf) });
});
cashierRouter.get("/report", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const day = dayOf(req.query.day);
  const shift = await db("cash_shifts").where({ branch_id: bid, user_id: res.locals.user.id }).where("opened_at", "like", `${day}%`).orderBy("id", "desc").first();
  const rep = await dayReport(bid, day);
  const cash = rep.methods.find((m) => m.method === "cash")!;
  const opening = num(shift?.opening_cash);
  const top = await db("order_items").join("orders", "orders.id", "order_items.order_id").where("orders.branch_id", bid).where("orders.day", day).whereNotNull("orders.paid_at")
    .select("order_items.name").sum({ q: "order_items.qty" }).sum({ s: db.raw("order_items.qty * order_items.price") }).groupBy("order_items.name").orderBy("s", "desc").limit(8);
  res.json({ ...rep, shift: shift ? { openedAt: shift.opened_at, closedAt: shift.closed_at, openingCash: opening, closingCash: shift.closing_cash } : null,
    cashInDrawer: opening + cash.amount - cash.refunds, top: top.map((r: any) => ({ name: r.name, qty: num(r.q), amount: num(r.s) })) });
});

// ---------------- Mijozlar (bonus) ----------------
cashierRouter.get("/customers", can("crm", "view"), async (req, res) => {
  const p = req.query as Record<string, string>;
  const q = db("users").leftJoin("orders", function () { this.on("orders.customer_id", "=", "users.id").andOnNotNull("orders.paid_at"); }).where("users.role", "customer");
  if (p.q) q.where((w) => { w.where("users.full_name", "like", `%${p.q}%`).orWhere("users.phone", "like", `%${p.q.replace(/\s/g, "%")}%`); });
  const page = Math.max(1, num(p.page) || 1), limit = p.limit === "8" ? 8 : 12;
  const g = q.select("users.id", "users.full_name", "users.phone").count({ c: "orders.id" }).sum({ s: "orders.total" }).sum({ e: "orders.bonus_earned" }).sum({ u: "orders.bonus_used" }).max({ last: "orders.day" })
    .groupBy("users.id", "users.full_name", "users.phone");
  const total = num((await db.from(g.clone().as("x")).count<{ c: number }[]>({ c: "*" }))[0].c);
  const rows = await g.orderBy("s", "desc").limit(limit).offset((page - 1) * limit);
  res.json({ total, page, limit, rows: rows.map((r: any) => ({ id: r.id, name: r.full_name, phone: r.phone, orders: num(r.c), spent: num(r.s), bonus: num(r.e) - num(r.u), earned: num(r.e), used: num(r.u), last: r.last,
    level: num(r.s) >= 3_000_000 ? "gold" : num(r.s) >= 1_000_000 ? "silver" : "bronze" })) });
});

// ---------------- Smena (kassa ochish/yopish) ----------------
cashierRouter.get("/shift", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const uid = res.locals.user.id;
  const cur = await openShift(bid, uid);
  let current = null;
  if (cur) {
    const cash = num((await orders(bid).where("pay_method", "cash").where("paid_at", ">=", cur.opened_at).sum<{ s: number }[]>({ s: "total" }))[0]?.s);
    const all = await orders(bid).whereNotNull("paid_at").where("paid_at", ">=", cur.opened_at).select(db.raw("count(*) as c"), db.raw("coalesce(sum(total),0) as s")).first();
    const ref = num((await db("refunds").where({ branch_id: bid, method: "cash" }).where("created_at", ">=", cur.opened_at).sum<{ s: number }[]>({ s: "amount" }))[0]?.s);
    current = { id: cur.id, openedAt: cur.opened_at, openingCash: cur.opening_cash, cashSales: cash, cashRefunds: ref, expected: cur.opening_cash + cash - ref, orders: num(all?.c), sales: num(all?.s) };
  }
  const history = await db("cash_shifts").leftJoin("users", "users.id", "cash_shifts.user_id").where("cash_shifts.branch_id", bid).whereNotNull("closed_at")
    .select("cash_shifts.*", "users.full_name as user").orderBy("cash_shifts.id", "desc").limit(12);
  res.json({ current, history: history.map((h: any) => ({ id: h.id, user: h.user, openedAt: h.opened_at, closedAt: h.closed_at, openingCash: h.opening_cash, expected: h.expected_cash, closingCash: h.closing_cash, diff: num(h.closing_cash) - num(h.expected_cash), note: h.note })) });
});
cashierRouter.post("/shift/open", can("orders", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ cash: z.number().int().min(0) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  if (await openShift(bid, res.locals.user.id)) return res.status(409).json({ error: "SHIFT_OPEN" });
  await db("cash_shifts").insert({ branch_id: bid, user_id: res.locals.user.id, opened_at: dateTimeStr(new Date()), opening_cash: p.data.cash });
  await audit(req, res.locals.user.id, "shift_opened", { cash: String(p.data.cash) });
  res.json({ ok: true });
});
cashierRouter.post("/shift/close", can("orders", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ cash: z.number().int().min(0), note: z.string().max(200).optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const cur = await openShift(bid, res.locals.user.id);
  if (!cur) return res.status(409).json({ error: "SHIFT_CLOSED" });
  const cash = num((await orders(bid).where("pay_method", "cash").where("paid_at", ">=", cur.opened_at).sum<{ s: number }[]>({ s: "total" }))[0]?.s);
  const ref = num((await db("refunds").where({ branch_id: bid, method: "cash" }).where("created_at", ">=", cur.opened_at).sum<{ s: number }[]>({ s: "amount" }))[0]?.s);
  const expected = cur.opening_cash + cash - ref;
  await db("cash_shifts").where({ id: cur.id }).update({ closed_at: dateTimeStr(new Date()), closing_cash: p.data.cash, expected_cash: expected, note: p.data.note ?? null });
  await audit(req, res.locals.user.id, "shift_closed", { cash: String(p.data.cash), diff: String(p.data.cash - expected) });
  res.json({ ok: true, expected, diff: p.data.cash - expected });
});
