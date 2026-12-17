import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { audit } from "./audit.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";
import { branchOf } from "./manager.js";

/** Omborchi paneli: qoldiq, kirim/chiqim, inventarizatsiya, yetkazib beruvchilar, ta'minot buyurtmalari. Faqat o'z filiali. */
export const storeRouter = Router();
storeRouter.use(requireAuth);
const num = (v: unknown) => Number(v ?? 0);
const idOf = (row: any) => (typeof row === "object" ? row.id : row);

const CATS: [string, RegExp][] = [
  ["Go‘sht mahsulotlari", /go.?sht/i], ["Yorma va don", /guruch|un$/i], ["Sabzavotlar", /sabzi|piyoz|kartoshka|pomidor|bodring|salat|qalampir/i],
  ["Yog‘ va souslar", /yog|zira|tuz/i], ["Sut mahsulotlari", /sut|qaymoq|pishloq|tuxum/i],
];
const catOf = (name: string) => CATS.find(([, re]) => re.test(name))?.[0] ?? "Boshqalar";

export async function migrateStore() {
  const s = () => db.schema;
  if (!(await s().hasColumn("products", "category"))) await s().alterTable("products", (t) => { t.string("category", 40); t.string("code", 20); });
  for (const p of await db("products").whereNull("category")) await db("products").where({ id: p.id }).update({ category: catOf(p.name), code: `MAH-${String(p.id).padStart(3, "0")}` });
  if (!(await s().hasTable("suppliers"))) await s().createTable("suppliers", (t) => {
    t.increments("id").primary(); t.string("name", 80).notNullable(); t.string("contact", 80); t.string("phone", 30); t.string("category", 40); t.float("rating"); t.boolean("is_active").notNullable().defaultTo(true);
  });
  if (!(await s().hasTable("purchase_orders"))) await s().createTable("purchase_orders", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("supplier_id").notNullable().references("suppliers.id").onDelete("CASCADE");
    t.enu("status", ["pending", "approved", "in_progress", "received", "cancelled"]).notNullable().defaultTo("pending"); t.text("items").notNullable(); t.integer("total").notNullable();
    t.string("expected", 10); t.integer("user_id"); t.string("created_at", 19).notNullable(); t.string("received_at", 19);
  });
  if (!(await s().hasTable("inventories"))) await s().createTable("inventories", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("user_id"); t.text("items").notNullable(); t.integer("diff_value").notNullable(); t.string("created_at", 19).notNullable();
  });
  await seedStore();
}

async function seedStore() {
  const now = new Date();
  const today = dayStr(now);
  if (!(await db("suppliers").first())) {
    await db("suppliers").insert([
      { name: "Agro Food MChJ", contact: "Rustam Aliyev", phone: "+998 90 300 11 22", category: "Go‘sht mahsulotlari", rating: 4.8 },
      { name: "UzMeva MChJ", contact: "Dilnoza Karimova", phone: "+998 91 455 66 77", category: "Sabzavotlar", rating: 4.6 },
      { name: "Sut Sanoat MChJ", contact: "Bekzod Tursunov", phone: "+998 93 120 45 45", category: "Sut mahsulotlari", rating: 4.5 },
      { name: "Don Mahsulot", contact: "Akmal Usmonov", phone: "+998 94 780 12 12", category: "Yorma va don", rating: 4.7 },
      { name: "Oltin Yog‘ MChJ", contact: "Sevara Ergasheva", phone: "+998 97 222 33 44", category: "Yog‘ va souslar", rating: 4.4 },
    ]);
    const prods = await db("products").orderBy("id");
    const p = (name: string) => prods.find((x: any) => x.name === name);
    for (const b of await db("branches").select("id")) {
      const mk = (sup: number, names: string[], status: string, days: number) => {
        const items = names.map((n, i) => ({ productId: p(n)?.id, name: n, qty: 10 + i * 5, price: num(p(n)?.cost) }));
        return { branch_id: b.id, supplier_id: sup, status, items: JSON.stringify(items), total: items.reduce((a, x) => a + x.qty * x.price, 0), expected: dayStr(addDays(now, days)), created_at: dateTimeStr(addDays(now, -1)) };
      };
      await db("purchase_orders").insert([
        mk(1, ["Mol go‘shti", "Qo‘y go‘shti", "Tovuq go‘shti", "Zira", "Tuz"], "in_progress", 1),
        mk(2, ["Piyoz", "Sabzi", "Pomidor"], "approved", 2),
        mk(3, ["Sut", "Qaymoq", "Pishloq", "Tuxum"], "pending", 3),
      ]);
    }
  }
  // Bugungi kirim/chiqim harakatlari (har kuni bir marta)
  const users = await db("users").whereIn("role", ["storekeeper", "kitchen"]).whereNotNull("branch_id").select("id", "branch_id", "role");
  for (const b of await db("branches").select("id")) {
    if (await db("stock_moves").where({ branch_id: b.id }).whereIn("type", ["in", "out"]).where("created_at", ">=", `${today} 00:00:00`).first()) continue;
    const uid = (users.find((u: any) => u.branch_id === b.id && u.role === "storekeeper") ?? users.find((u: any) => u.branch_id === b.id))?.id ?? null;
    const prods = await db("products").orderBy("id");
    const plan: [string, "in" | "out", number, number][] = [["Un", "in", 25, 16], ["Mol go‘shti", "out", 7, 15], ["Guruch", "in", 50, 9], ["Piyoz", "out", 5, 10], ["Mol go‘shti", "in", 30, 11], ["Tovuq go‘shti", "out", 6, 13], ["Sabzi", "out", 8, 12]];
    for (const [name, type, qty, h] of plan) {
      const pr: any = prods.find((x: any) => x.name === name);
      if (!pr) continue;
      const at = new Date(now); at.setHours(Math.min(h, now.getHours()), (qty * 7) % 60, 0);
      await db("stock_moves").insert({ branch_id: b.id, product_id: pr.id, type, qty, cost: Math.round(qty * num(pr.cost)), note: type === "in" ? "Yetkazib beruvchidan qabul" : "Oshxonaga berildi", user_id: uid, created_at: dateTimeStr(at) });
    }
  }
}

async function stockOf(bid: number) {
  const rows = await db("stock").join("products", "products.id", "stock.product_id").where("stock.branch_id", bid)
    .select("products.id", "products.code", "products.name", "products.unit", "products.cost", "products.category", "stock.qty", "stock.min_qty").orderBy("products.id");
  const since = dayStr(addDays(new Date(), -7));
  const use = new Map((await db("stock_moves").where("branch_id", bid).whereIn("type", ["out", "sale", "writeoff"]).where("created_at", ">=", since).select("product_id").sum({ q: "qty" }).groupBy("product_id"))
    .map((u: any) => [u.product_id, num(u.q) / 7]));
  return rows.map((r: any) => {
    const qty = num(r.qty), perDay = Math.round((use.get(r.id) ?? 0) * 100) / 100;
    return { id: r.id, code: r.code, name: r.name, unit: r.unit, cost: num(r.cost), category: r.category ?? "Boshqalar", qty, min: num(r.min_qty), value: Math.round(qty * num(r.cost)), perDay, daysLeft: perDay ? Math.floor(qty / perDay) : null };
  });
}
async function movesOf(bid: number, p: { type?: string; page?: number; limit?: number }) {
  const q = db("stock_moves").join("products", "products.id", "stock_moves.product_id").leftJoin("users", "users.id", "stock_moves.user_id").where("stock_moves.branch_id", bid);
  if (p.type && p.type !== "all") q.where("stock_moves.type", p.type); else q.whereNot("stock_moves.type", "sale");
  const total = num((await q.clone().count<{ c: number }[]>({ c: "*" }))[0].c);
  const limit = p.limit ?? 12, page = Math.max(1, p.page ?? 1);
  const rows = await q.select("stock_moves.*", "products.name", "products.unit", "users.full_name as user").orderBy("stock_moves.created_at", "desc").orderBy("stock_moves.id", "desc").limit(limit).offset((page - 1) * limit);
  return { total, page, limit, rows: rows.map((m: any) => ({ id: m.id, type: m.type, productId: m.product_id, name: m.name, unit: m.unit, qty: num(m.qty), cost: num(m.cost), note: m.note, user: m.user, at: m.created_at })) };
}
async function posOf(bid: number) {
  const rows = await db("purchase_orders").join("suppliers", "suppliers.id", "purchase_orders.supplier_id").where("purchase_orders.branch_id", bid).select("purchase_orders.*", "suppliers.name as supplier").orderBy("purchase_orders.id", "desc").limit(30);
  return rows.map((r: any) => { const items = JSON.parse(r.items); return { id: r.id, supplierId: r.supplier_id, supplier: r.supplier, status: r.status, items, count: items.length, total: r.total, expected: r.expected, createdAt: r.created_at, receivedAt: r.received_at }; });
}

storeRouter.get("/dashboard", can("stock", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const today = dayStr(new Date());
  const items = await stockOf(bid);
  const sums = await db("stock_moves").where("branch_id", bid).where("created_at", ">=", `${today} 00:00:00`).select("type").sum({ s: "cost" }).groupBy("type");
  const sumOf = (...t: string[]) => sums.filter((x: any) => t.includes(x.type)).reduce((a: number, x: any) => a + num(x.s), 0);
  const value = items.reduce((a, i) => a + i.value, 0);
  const cats = new Map<string, number>();
  for (const i of items) cats.set(i.category, (cats.get(i.category) ?? 0) + i.value);
  const pos = await posOf(bid);
  const low = items.filter((i) => i.qty < i.min);
  const soon = items.filter((i) => i.qty >= i.min && i.daysLeft !== null && i.daysLeft <= 3);
  const branch = await db("branches").where("id", bid).first();
  res.json({
    branch: { id: branch.id, name: branch.name },
    cards: { products: items.length, value, inToday: sumOf("in"), outToday: sumOf("out", "writeoff", "sale"), orders: pos.filter((p) => ["pending", "approved", "in_progress"].includes(p.status)).length, low: low.length },
    items, categories: [...cats.entries()].map(([name, v]) => ({ name, value: v, share: value ? Math.round((v / value) * 1000) / 10 : 0 })).sort((a, b) => b.value - a.value),
    moves: (await movesOf(bid, { limit: 5 })).rows, orders: pos.slice(0, 3),
    alerts: [...low.map((i) => ({ kind: "low", ...i })), ...soon.map((i) => ({ kind: "soon", ...i }))],
  });
});

storeRouter.get("/moves", can("stock", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  res.json(await movesOf(bid, { type: String(req.query.type ?? "all"), page: num(req.query.page) || 1 }));
});
storeRouter.post("/move", can("stock", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ productId: z.number().int(), type: z.enum(["in", "out", "writeoff"]), qty: z.number().positive().max(100000), cost: z.number().min(0).optional(), note: z.string().max(120).optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const prod = await db("products").where("id", p.data.productId).first();
  if (!prod) return res.status(404).json({ error: "NOT_FOUND" });
  const st = await db("stock").where({ branch_id: bid, product_id: prod.id }).first();
  if (p.data.type !== "in" && num(st?.qty) < p.data.qty) return res.status(400).json({ error: "NOT_ENOUGH" });
  if (!st) await db("stock").insert({ branch_id: bid, product_id: prod.id, qty: 0, min_qty: 0 });
  await db("stock").where({ branch_id: bid, product_id: prod.id }).increment("qty", p.data.type === "in" ? p.data.qty : -p.data.qty);
  if (p.data.type === "in" && p.data.cost) await db("products").where({ id: prod.id }).update({ cost: Math.round(p.data.cost / p.data.qty) });
  await db("stock_moves").insert({ branch_id: bid, product_id: prod.id, type: p.data.type, qty: p.data.qty, cost: Math.round(p.data.cost ?? p.data.qty * num(prod.cost)), note: p.data.note ?? null, user_id: res.locals.user.id, created_at: dateTimeStr(new Date()) });
  await audit(req, res.locals.user.id, p.data.type === "in" ? "stock_in" : "stock_writeoff", { name: prod.name, qty: String(p.data.qty) });
  res.json({ ok: true });
});
storeRouter.patch("/stock/:id", can("stock", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ min: z.number().min(0) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("stock").where({ branch_id: bid, product_id: num(req.params.id) }).update({ min_qty: p.data.min });
  res.json({ ok: true });
});

// Inventarizatsiya: haqiqiy qoldiqni kiritish, farq harakat sifatida yoziladi
storeRouter.get("/inventories", can("stock", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("inventories").leftJoin("users", "users.id", "inventories.user_id").where("inventories.branch_id", bid).select("inventories.*", "users.full_name as user").orderBy("id", "desc").limit(20);
  res.json({ rows: rows.map((r: any) => ({ id: r.id, user: r.user, at: r.created_at, diff: r.diff_value, items: JSON.parse(r.items) })) });
});
storeRouter.post("/inventories", can("stock", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ items: z.array(z.object({ productId: z.number().int(), actual: z.number().min(0) })).min(1) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const items = await stockOf(bid);
  const now = dateTimeStr(new Date());
  const lines = [];
  let diffValue = 0;
  for (const x of p.data.items) {
    const it = items.find((i) => i.id === x.productId);
    if (!it) continue;
    const diff = Math.round((x.actual - it.qty) * 1000) / 1000;
    if (!diff) continue;
    await db("stock").where({ branch_id: bid, product_id: it.id }).update({ qty: x.actual });
    await db("stock_moves").insert({ branch_id: bid, product_id: it.id, type: diff > 0 ? "in" : "writeoff", qty: Math.abs(diff), cost: Math.round(Math.abs(diff) * it.cost), note: "Inventarizatsiya", user_id: res.locals.user.id, created_at: now });
    diffValue += Math.round(diff * it.cost);
    lines.push({ name: it.name, unit: it.unit, before: it.qty, actual: x.actual, diff });
  }
  await db("inventories").insert({ branch_id: bid, user_id: res.locals.user.id, items: JSON.stringify(lines), diff_value: diffValue, created_at: now });
  await audit(req, res.locals.user.id, "stock_writeoff", { name: "Inventarizatsiya", qty: String(lines.length) });
  res.json({ ok: true, lines: lines.length, diff: diffValue });
});

// Yetkazib beruvchilar
storeRouter.get("/suppliers", can("stock", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("suppliers").orderBy("id");
  const stats = await db("purchase_orders").where("branch_id", bid).select("supplier_id").count({ c: "*" }).sum({ s: "total" }).groupBy("supplier_id");
  res.json({ rows: rows.map((s: any) => { const x: any = stats.find((y: any) => y.supplier_id === s.id); return { id: s.id, name: s.name, contact: s.contact, phone: s.phone, category: s.category, rating: s.rating, active: !!s.is_active, orders: num(x?.c), total: num(x?.s) }; }) });
});
const supSchema = z.object({ name: z.string().trim().min(2).max(80), contact: z.string().max(80).optional(), phone: z.string().max(30).optional(), category: z.string().max(40).optional() });
storeRouter.post("/suppliers", can("stock", "create"), async (req, res) => {
  const p = supSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  await db("suppliers").insert({ ...p.data, rating: 5 });
  res.json({ ok: true });
});

// Ta'minot buyurtmalari
storeRouter.get("/orders", can("stock", "view"), async (req, res) => res.json({ rows: await posOf(await branchOf(req, res)) }));
storeRouter.post("/orders", can("stock", "create"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ supplierId: z.number().int(), expected: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), items: z.array(z.object({ productId: z.number().int(), qty: z.number().positive(), price: z.number().min(0) })).min(1) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const prods = await db("products").whereIn("id", p.data.items.map((i) => i.productId));
  const items = p.data.items.map((i) => ({ ...i, name: prods.find((x: any) => x.id === i.productId)?.name ?? "—" }));
  const [row] = await db("purchase_orders").insert({ branch_id: bid, supplier_id: p.data.supplierId, status: "pending", items: JSON.stringify(items), total: Math.round(items.reduce((a, i) => a + i.qty * i.price, 0)), expected: p.data.expected, user_id: res.locals.user.id, created_at: dateTimeStr(new Date()) }).returning("id");
  res.json({ ok: true, id: idOf(row) });
});
storeRouter.patch("/orders/:id", can("stock", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const st = z.enum(["pending", "approved", "in_progress", "received", "cancelled"]).safeParse(req.body?.status);
  if (!st.success) return res.status(400).json({ error: "VALIDATION" });
  const po = await db("purchase_orders").where({ id: num(req.params.id), branch_id: bid }).first();
  if (!po) return res.status(404).json({ error: "NOT_FOUND" });
  if (po.status === "received") return res.status(409).json({ error: "ALREADY_RECEIVED" });
  const now = dateTimeStr(new Date());
  if (st.data === "received") {
    const sup = await db("suppliers").where("id", po.supplier_id).first();
    for (const i of JSON.parse(po.items) as { productId: number; qty: number; price: number }[]) {
      if (!(await db("stock").where({ branch_id: bid, product_id: i.productId }).first())) await db("stock").insert({ branch_id: bid, product_id: i.productId, qty: 0, min_qty: 0 });
      await db("stock").where({ branch_id: bid, product_id: i.productId }).increment("qty", i.qty);
      await db("stock_moves").insert({ branch_id: bid, product_id: i.productId, type: "in", qty: i.qty, cost: Math.round(i.qty * i.price), note: sup?.name ?? "Ta’minot", user_id: res.locals.user.id, created_at: now });
    }
  }
  await db("purchase_orders").where({ id: po.id }).update({ status: st.data, received_at: st.data === "received" ? now : null });
  res.json({ ok: true });
});

// Hisobot: oylar bo'yicha kirim/chiqim, eng ko'p sarflangan mahsulotlar
storeRouter.get("/report", can("stock", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const from = dayStr(addDays(new Date(), -30));
  const by = await db("stock_moves").where("branch_id", bid).where("created_at", ">=", from).select(db.raw("substr(created_at, 1, 10) as d"), "type").sum({ s: "cost" }).groupByRaw("substr(created_at, 1, 10), type").orderBy("d");
  const days = new Map<string, { day: string; in: number; out: number }>();
  for (const r of by as any[]) { const x = days.get(r.d) ?? { day: r.d, in: 0, out: 0 }; if (r.type === "in") x.in += num(r.s); else x.out += num(r.s); days.set(r.d, x); }
  const top = await db("stock_moves").join("products", "products.id", "stock_moves.product_id").where("stock_moves.branch_id", bid).whereIn("stock_moves.type", ["out", "sale"]).where("stock_moves.created_at", ">=", from)
    .select("products.name", "products.unit").sum({ q: "stock_moves.qty" }).sum({ s: "stock_moves.cost" }).groupBy("products.name", "products.unit").orderBy("s", "desc").limit(8);
  const wo = num((await db("stock_moves").where({ branch_id: bid, type: "writeoff" }).where("created_at", ">=", from).sum<{ s: number }[]>({ s: "cost" }))[0]?.s);
  const list = [...days.values()];
  res.json({ days: list, totalIn: list.reduce((a, d) => a + d.in, 0), totalOut: list.reduce((a, d) => a + d.out, 0), writeoff: wo, top: top.map((t: any) => ({ name: t.name, unit: t.unit, qty: num(t.q), value: num(t.s) })) });
});
