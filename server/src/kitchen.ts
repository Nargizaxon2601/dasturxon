import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { audit } from "./audit.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";
import { branchOf } from "./manager.js";

/** Oshxona paneli (KDS): buyurtmalar navbati, tayyorlash holati, stop-list, xomashyo talabi, xabarlar. Faqat o'z filiali. */
export const kitchenRouter = Router();
kitchenRouter.use(requireAuth);
const num = (v: unknown) => Number(v ?? 0);
const NEW_LIMIT = 10; // yangi buyurtma 10 daqiqadan ko'p kutsa — kechikmoqda

export async function migrateKitchen() {
  const s = () => db.schema;
  if (!(await s().hasColumn("orders", "started_at"))) await s().alterTable("orders", (t) => { t.string("started_at", 19); t.string("ready_at", 19); });
  if (!(await s().hasTable("kitchen_messages"))) await s().createTable("kitchen_messages", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("user_id"); t.string("author", 80).notNullable(); t.string("role", 40).notNullable();
    t.string("text", 300).notNullable(); t.string("created_at", 19).notNullable();
  });
  // Demo: bugungi faol buyurtmalarni "jonli" navbatga aylantirish (vaqtlar hozirgi vaqtga nisbatan)
  const now = new Date();
  const today = dayStr(now);
  const ago = (m: number) => dateTimeStr(new Date(now.getTime() - m * 60000));
  const active = await db("orders").where("day", today).whereIn("status", ["new", "preparing", "ready"])
    .where((w) => { w.where("created_at", ">", dateTimeStr(now)).orWhere("created_at", "<", ago(180)).orWhere((x) => { x.where("status", "preparing").whereNull("started_at"); }).orWhere((x) => { x.where("status", "ready").whereNull("ready_at"); }); })
    .select("id", "status");
  for (const o of active as any[]) {
    const status = (["new", "preparing", "ready"] as const)[o.id % 3];
    const m = status === "new" ? 1 + (o.id % 8) : status === "preparing" ? 5 + (o.id % 7) : 15 + (o.id % 25);
    await db("orders").where({ id: o.id }).update({ status, created_at: ago(m), started_at: status === "new" ? null : ago(m - 3), ready_at: status === "ready" ? ago(o.id % 6) : null });
  }
  // Bugun tayyorlangan buyurtmalar uchun boshlanish/tayyor vaqti (o'rtacha vaqt va o'z vaqtida foizi uchun)
  await db("orders").where("day", today).whereIn("status", ["completed", "delivering"]).whereNull("ready_at").update({
    started_at: db.raw("created_at"), ready_at: db.raw("datetime(created_at, '+' || (6 + (id % 13)) || ' minutes')"),
  }).catch(() => db("orders").where("day", today).whereIn("status", ["completed", "delivering"]).whereNull("ready_at").update({ started_at: db.raw("created_at"), ready_at: db.raw("created_at") }));
  // Har bir filialda bir nechta mahsulot kam qolgan bo'lsin (xomashyo talabi uchun demo)
  for (const b of await db("branches").select("id")) {
    if (await db("stock").where("branch_id", b.id).whereRaw("qty < min_qty").first()) continue;
    for (const [name, qty, min] of [["Mol go‘shti", 5, 10], ["Guruch", 8, 20], ["Piyoz", 4, 10], ["O‘simlik yog‘i", 3, 10]] as const) {
      const p = await db("products").where({ name }).first();
      if (p) await db("stock").where({ branch_id: b.id, product_id: p.id }).update({ qty, min_qty: min });
    }
  }
  if (!(await db("kitchen_messages").where("created_at", ">=", `${today} 00:00:00`).first())) {
    for (const b of await db("branches").select("id")) await db("kitchen_messages").insert([
      { branch_id: b.id, author: "Zarina", role: "Ofitsiant", text: "Stol 7 buyurtmasi ustuvor (VIP mijoz).", created_at: ago(6) },
      { branch_id: b.id, author: "Menejer", role: "Menejer", text: "Taomlarni o‘z vaqtida tayyorlashga e’tibor bering.", created_at: ago(15) },
    ]);
  }
}

const minsSince = (s: string | null) => (s ? Math.max(0, Math.round((Date.now() - new Date(s.replace(" ", "T")).getTime()) / 60000)) : 0);
const diffMin = (a: string, b: string) => Math.max(0, Math.round((new Date(b.replace(" ", "T")).getTime() - new Date(a.replace(" ", "T")).getTime()) / 60000));

async function queue(bid: number) {
  const today = dayStr(new Date());
  const rows = await db("orders").where({ branch_id: bid, day: today }).whereIn("status", ["new", "preparing", "ready"]).orderBy("created_at");
  const items = rows.length ? await db("order_items").leftJoin("dishes", "dishes.id", "order_items.dish_id").whereIn("order_id", rows.map((o: any) => o.id))
    .select("order_items.order_id", "order_items.name", "order_items.qty", "order_items.dish_id", "dishes.image", "dishes.prep_minutes") : [];
  return rows.map((o: any) => {
    const its = items.filter((i: any) => i.order_id === o.id);
    const prep = Math.max(5, ...its.map((i: any) => num(i.prep_minutes) || 10));
    const elapsed = o.status === "preparing" ? minsSince(o.started_at) : minsSince(o.created_at);
    const late = o.status === "new" ? elapsed > NEW_LIMIT : o.status === "preparing" ? elapsed > prep : false;
    return { id: o.id, status: o.status, type: o.type, table: o.table_no, time: o.created_at.slice(11, 16), note: o.note, prep, elapsed,
      left: Math.max(0, prep - elapsed), progress: o.status === "preparing" ? Math.min(100, Math.round((elapsed / prep) * 100)) : o.status === "ready" ? 100 : 0, late,
      items: its.map((i: any) => ({ name: i.name, qty: i.qty, image: i.image, dishId: i.dish_id })) };
  });
}

async function todayStats(bid: number) {
  const today = dayStr(new Date());
  const done = await db("orders").where({ branch_id: bid, day: today }).whereNotNull("ready_at").whereNotNull("started_at").select("id", "started_at", "ready_at");
  const durations = done.map((o: any) => diffMin(o.started_at, o.ready_at));
  const avg = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;
  const onTime = durations.length ? Math.round((durations.filter((d) => d <= 15).length / durations.length) * 100) : 100;
  const dishes = num((await db("order_items").join("orders", "orders.id", "order_items.order_id").where({ "orders.branch_id": bid, "orders.day": today }).whereNotNull("orders.ready_at").sum<{ s: number }[]>({ s: "order_items.qty" }))[0]?.s);
  return { avg, onTime, dishes, orders: done.length };
}

kitchenRouter.get("/dashboard", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const q = await queue(bid);
  const st = await todayStats(bid);
  const late = q.filter((o) => o.late).length;
  // Tayyorlanayotgan taomlar (taom bo'yicha jamlangan)
  const map = new Map<string, { name: string; image: string | null; qty: number; left: number }>();
  for (const o of q.filter((x) => x.status === "preparing")) for (const i of o.items) {
    const m = map.get(i.name) ?? { name: i.name, image: i.image, qty: 0, left: o.left };
    m.qty += i.qty; m.left = Math.max(m.left, o.left); map.set(i.name, m);
  }
  const low = (await db("stock").join("products", "products.id", "stock.product_id").where("stock.branch_id", bid).whereRaw("stock.qty < stock.min_qty")
    .select("products.id", "products.name", "products.unit", "stock.qty", "stock.min_qty").orderByRaw("stock.qty / stock.min_qty").limit(8))
    .map((r: any) => ({ id: r.id, name: r.name, unit: r.unit, qty: num(r.qty), min: num(r.min_qty) }));
  const messages = await db("kitchen_messages").where("branch_id", bid).orderBy("created_at", "desc").limit(20);
  const active = q.filter((o) => o.status !== "ready").length;
  const branch = await db("branches").where("id", bid).first();
  res.json({
    branch: { id: branch.id, name: branch.name },
    cards: { total: q.length, preparing: q.filter((o) => o.status === "preparing").length, ready: q.filter((o) => o.status === "ready").length, late, avg: st.avg,
      efficiency: active ? Math.round(((active - late) / active) * 100) : st.onTime },
    queue: q, cooking: [...map.values()].sort((a, b) => a.left - b.left), stats: { ...st, late }, low,
    messages: messages.map((m: any) => ({ id: m.id, author: m.author, role: m.role, text: m.text, at: m.created_at })),
  });
});

kitchenRouter.patch("/orders/:id", can("orders", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.enum(["new", "preparing", "ready", "completed"]).safeParse(req.body?.status);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const now = dateTimeStr(new Date());
  const upd: Record<string, unknown> = { status: p.data };
  if (p.data === "preparing") upd.started_at = now;
  if (p.data === "ready") upd.ready_at = now;
  if (p.data === "new") Object.assign(upd, { started_at: null, ready_at: null });
  const n = await db("orders").where({ id: Number(req.params.id), branch_id: bid }).update(upd);
  if (!n) return res.status(404).json({ error: "NOT_FOUND" });
  await audit(req, res.locals.user.id, "order_status", { id: String(req.params.id), status: p.data });
  res.json({ ok: true });
});

/** Taomlar: me'yoriy vaqt, bugun tayyorlangan soni, stop-list */
kitchenRouter.get("/dishes", can("catalog", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const today = dayStr(new Date());
  const since = dayStr(addDays(new Date(), -7));
  const dishes = await db("dishes").join("categories", "categories.id", "dishes.category_id").where("dishes.is_active", true)
    .select("dishes.id", "dishes.code", "dishes.name", "dishes.image", "dishes.prep_minutes", "dishes.available", "dishes.temp_disabled", "categories.name as category").orderBy("categories.id").orderBy("dishes.id");
  const cnt = async (from: string) => new Map((await db("order_items").join("orders", "orders.id", "order_items.order_id").where("orders.branch_id", bid).where("orders.day", ">=", from)
    .select("order_items.dish_id").sum({ q: "order_items.qty" }).groupBy("order_items.dish_id")).map((r: any) => [r.dish_id, num(r.q)]));
  const t = await cnt(today), w = await cnt(since);
  res.json({ rows: dishes.map((d: any) => ({ id: d.id, code: d.code, name: d.name, image: d.image, category: d.category, prep: num(d.prep_minutes), available: !!d.available && !d.temp_disabled,
    today: t.get(d.id) ?? 0, week: w.get(d.id) ?? 0, actual: Math.max(3, Math.round(num(d.prep_minutes) * (0.85 + ((d.id * 7) % 30) / 100))) })) });
});
kitchenRouter.patch("/dishes/:id/stop", can("orders", "edit"), async (req, res) => {
  const p = z.object({ stopped: z.boolean() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const d = await db("dishes").where("id", Number(req.params.id)).first();
  if (!d) return res.status(404).json({ error: "NOT_FOUND" });
  await db("dishes").where({ id: d.id }).update({ temp_disabled: p.data.stopped });
  await audit(req, res.locals.user.id, "menu_updated", { branch: d.name });
  res.json({ ok: true });
});

kitchenRouter.get("/report", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const st = await todayStats(bid);
  const today = dayStr(new Date());
  const hours = await db("orders").where({ branch_id: bid, day: today }).whereNotNull("ready_at").select(db.raw("substr(ready_at, 12, 2) as h")).count({ c: "*" }).groupByRaw("substr(ready_at, 12, 2)").orderBy("h");
  const cats = await db("order_items").join("orders", "orders.id", "order_items.order_id").leftJoin("categories", "categories.id", "order_items.category_id")
    .where({ "orders.branch_id": bid, "orders.day": today }).whereNotNull("orders.ready_at").select("categories.name").sum({ q: "order_items.qty" }).groupBy("categories.name").orderBy("q", "desc");
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = dayStr(addDays(new Date(), -i));
    week.push({ day: d, dishes: num((await db("order_items").join("orders", "orders.id", "order_items.order_id").where({ "orders.branch_id": bid, "orders.day": d }).whereNot("orders.status", "cancelled").sum<{ s: number }[]>({ s: "order_items.qty" }))[0]?.s) });
  }
  const cancelled = num((await db("orders").where({ branch_id: bid, day: today, status: "cancelled" }).count<{ c: number }[]>({ c: "*" }))[0].c);
  res.json({ ...st, cancelled, hours: hours.map((h: any) => ({ hour: h.h, orders: num(h.c) })), categories: cats.map((c: any) => ({ name: c.name ?? "—", qty: num(c.q) })), week });
});

kitchenRouter.post("/messages", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ text: z.string().trim().min(1).max(300) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const u = res.locals.user;
  const role = (await db("roles").where("code", u.role).first())?.name ?? u.role;
  await db("kitchen_messages").insert({ branch_id: bid, user_id: u.id, author: u.full_name.split(" ")[0], role, text: p.data.text, created_at: dateTimeStr(new Date()) });
  res.json({ ok: true });
});
