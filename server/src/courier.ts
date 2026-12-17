import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";
import { branchOf } from "./manager.js";

/** Kuryer paneli: yetkazishlar, yangi topshiriqlar, marshrut, daromad. Faqat o'z filiali. */
export const courierRouter = Router();
courierRouter.use(requireAuth);
const num = (v: unknown) => Number(v ?? 0);
const FEE = 40000; // bitta yetkazish uchun kuryer daromadi
const ADDR = ["Chilonzor, 12-mavze, 5-uy", "Yunusobod, 9-mavze, 18-uy", "Mirzo Ulug‘bek, Buyuk Ipak yo‘li 126", "Sergeli, 7-mavze, 22-uy", "Yakkasaroy, Shota Rustaveli 41", "Olmazor, Qorasaroy 15", "Shayxontohur, Navoiy ko‘chasi 30", "Mirobod, Afrosiyob 8", "Uchtepa, 23-mavze, 4-uy", "Yashnobod, Mahtumquli 77"];
const COMMENTS = ["Tez va issiq yetkazildi, rahmat!", "Kuryer juda xushmuomala", "Hammasi zo‘r", "Biroz kechikdi, lekin taom issiq edi", "A’lo xizmat"];

export async function migrateCourier() {
  const s = () => db.schema;
  if (!(await s().hasTable("deliveries"))) await s().createTable("deliveries", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("order_id").notNullable(); t.integer("courier_id");
    t.string("address", 120).notNullable(); t.float("distance").notNullable(); t.string("status", 12).notNullable(); t.string("pay", 8).notNullable();
    t.integer("fee").notNullable().defaultTo(0); t.integer("rating"); t.string("comment", 200);
    t.string("created_at", 19).notNullable(); t.string("picked_at", 19); t.string("delivered_at", 19);
  });
  const now = new Date();
  const today = dayStr(now);
  const ago = (m: number) => dateTimeStr(new Date(now.getTime() - m * 60000));
  for (const c of await db("users").where({ role: "courier", username: "kuryer" }).whereNotNull("branch_id").select("id", "branch_id")) {
    // Oxirgi 14 kun tarixi (bir marta)
    if (!(await db("deliveries").where({ courier_id: c.id }).where("created_at", "<", `${today} 00:00:00`).first())) {
      for (let d = 14; d >= 1; d--) {
        const day = dayStr(addDays(now, -d));
        const ords = await db("orders").where({ branch_id: c.branch_id, day, type: "delivery", status: "completed" }).orderBy("id").limit(8 + (d % 5)).select("id", "created_at");
        for (const [i, o] of (ords as any[]).entries()) {
          const del = dateTimeStr(new Date(new Date(o.created_at.replace(" ", "T")).getTime() + (25 + (o.id % 20)) * 60000));
          await db("deliveries").insert({ branch_id: c.branch_id, order_id: o.id, courier_id: c.id, address: ADDR[o.id % ADDR.length], distance: 1.5 + (o.id % 40) / 10, status: o.id % 17 === 0 ? "cancelled" : "delivered", pay: i % 2 ? "cash" : "card", fee: o.id % 17 === 0 ? 0 : FEE, rating: 4 + (o.id % 7 ? 1 : 0), comment: o.id % 3 ? null : COMMENTS[o.id % COMMENTS.length], created_at: o.created_at, picked_at: o.created_at, delivered_at: del });
        }
      }
    }
    // Bugungi holat: 9 ta yetkazilgan, 3 ta faol (1 jarayonda, 2 yo'lda), 2 ta yangi topshiriq — har ishga tushishda vaqtlar yangilanadi
    await db("deliveries").where({ branch_id: c.branch_id }).where("created_at", ">=", `${today} 00:00:00`).del();
    const ords = await db("orders").where({ branch_id: c.branch_id, day: today, type: "delivery" }).whereNot("status", "cancelled").orderBy("id").limit(14).select("id", "created_at");
    for (const [i, o] of (ords as any[]).entries()) {
      const st = i < 9 ? "delivered" : i === 9 ? "accepted" : i < 12 ? "on_way" : "new";
      const created = i < 9 ? ago(400 - i * 35) : ago(i < 12 ? 30 - (i - 9) * 6 : 4 + (i - 12) * 3);
      await db("deliveries").insert({ branch_id: c.branch_id, order_id: o.id, courier_id: st === "new" ? null : c.id, address: ADDR[(o.id + i) % ADDR.length], distance: [3.2, 4.7, 2.9, 2.4, 3.6, 1.8, 2.2, 3.9, 2.7, 3.2, 4.7, 2.9, 5.1, 2.3][i], status: st, pay: i % 3 === 1 ? "cash" : "card", fee: st === "delivered" ? FEE : 0, rating: st === "delivered" ? 5 : null, comment: st === "delivered" && i % 3 === 0 ? COMMENTS[i % COMMENTS.length] : null, created_at: created, picked_at: st === "new" ? null : created, delivered_at: st === "delivered" ? ago(400 - i * 35 - 16) : null });
      await db("orders").where({ id: o.id }).update({ status: st === "delivered" ? "completed" : st === "new" ? "ready" : "delivering" });
    }
  }
}

interface DRow { id: number; orderId: number; status: string; time: string; at: string; deliveredAt: string | null; customer: string; phone: string; address: string; distance: number; pay: string; total: number; fee: number; rating: number | null; comment: string | null; image: string | null; items: string }
async function rowsOf(where: (q: any) => any, limit = 50, offset = 0): Promise<DRow[]> {
  const rows = await where(db("deliveries").join("orders", "orders.id", "deliveries.order_id").leftJoin("users", "users.id", "orders.customer_id"))
    .select("deliveries.*", "orders.total", "users.full_name as customer", "users.phone").orderBy("deliveries.created_at", "desc").limit(limit).offset(offset);
  const ids = rows.map((r: any) => r.order_id);
  const items = ids.length ? await db("order_items").leftJoin("dishes", "dishes.id", "order_items.dish_id").whereIn("order_id", ids).select("order_items.order_id", "order_items.name", "order_items.qty", "dishes.image").orderBy("order_items.id") : [];
  return rows.map((r: any) => {
    const its = items.filter((i: any) => i.order_id === r.order_id);
    return { id: r.id, orderId: r.order_id, status: r.status, time: String(r.created_at).slice(11, 16), at: r.created_at, deliveredAt: r.delivered_at, customer: r.customer ?? "Mijoz", phone: r.phone ?? "—", address: r.address, distance: r.distance, pay: r.pay, total: num(r.total), fee: num(r.fee), rating: r.rating, comment: r.comment, image: its.find((i: any) => i.image)?.image ?? null, items: its.map((i: any) => `${i.name} ×${i.qty}`).join(", ") };
  });
}
const mins = (a: string, b: string) => Math.round((new Date(b.replace(" ", "T")).getTime() - new Date(a.replace(" ", "T")).getTime()) / 60000);

courierRouter.get("/dashboard", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const me = res.locals.user.id;
  const today = `${dayStr(new Date())} 00:00:00`;
  const all = await rowsOf((q) => q.where("deliveries.courier_id", me).where("deliveries.created_at", ">=", today), 100);
  const fresh = await rowsOf((q) => q.where({ "deliveries.branch_id": bid, "deliveries.status": "new" }).whereIn("orders.status", ["ready", "delivering", "completed"])); // oshpaz "Tayyor" degandan keyin
  const done = all.filter((d) => d.status === "delivered");
  const branch = await db("branches").where("id", bid).first();
  const avg = done.length ? Math.round(done.reduce((a, d) => a + mins(d.at, d.deliveredAt!), 0) / done.length) : 0;
  const rt = await db("deliveries").where({ courier_id: me }).whereNotNull("rating").avg({ a: "rating" }).first();
  const rating = Math.round(num(rt?.a) * 10) / 10 || 5;
  res.json({
    branch: { id: branch.id, name: branch.name },
    cards: { total: all.length, delivered: done.length, active: all.filter((d) => ["accepted", "on_way"].includes(d.status)).length, cancelled: all.filter((d) => d.status === "cancelled").length, income: done.reduce((a, d) => a + d.fee, 0), rating },
    mine: all.filter((d) => ["accepted", "on_way"].includes(d.status)).reverse(), fresh,
    stats: { count: all.length, delivered: done.length, km: Math.round(all.reduce((a, d) => a + d.distance, 0) * 10) / 10, avg, income: done.reduce((a, d) => a + d.fee, 0) },
  });
});

courierRouter.post("/:id/accept", can("orders", "edit"), async (req, res) => {
  const bid = await branchOf(req, res);
  const n = await db("deliveries").where({ id: num(req.params.id), branch_id: bid, status: "new" }).update({ courier_id: res.locals.user.id, status: "accepted", picked_at: dateTimeStr(new Date()) });
  if (!n) return res.status(409).json({ error: "TAKEN" });
  res.json({ ok: true });
});
courierRouter.patch("/:id", can("orders", "edit"), async (req, res) => {
  const p = z.object({ status: z.enum(["on_way", "delivered", "cancelled"]) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const d = await db("deliveries").where({ id: num(req.params.id), courier_id: res.locals.user.id }).whereIn("status", ["accepted", "on_way"]).first();
  if (!d) return res.status(404).json({ error: "NOT_FOUND" });
  const now = dateTimeStr(new Date());
  await db("deliveries").where({ id: d.id }).update({ status: p.data.status, delivered_at: p.data.status === "delivered" ? now : null, fee: p.data.status === "delivered" ? FEE : 0 });
  await db("orders").where({ id: d.order_id }).update({ status: p.data.status === "delivered" ? "completed" : p.data.status === "cancelled" ? "cancelled" : "delivering" });
  res.json({ ok: true });
});

courierRouter.get("/history", can("orders", "view"), async (req, res) => {
  const me = res.locals.user.id;
  const page = Math.max(1, num(req.query.page) || 1), limit = 12;
  const total = num((await db("deliveries").where({ courier_id: me }).count({ c: "*" }).first())?.c);
  res.json({ total, page, limit, rows: await rowsOf((q) => q.where("deliveries.courier_id", me), limit, (page - 1) * limit) });
});

courierRouter.get("/earnings", can("orders", "view"), async (_req, res) => {
  const me = res.locals.user.id;
  const rows = await db("deliveries").where({ courier_id: me, status: "delivered" }).select(db.raw("substr(created_at, 1, 10) as day"), db.raw("count(*) as c"), db.raw("sum(fee) as s"), db.raw("sum(distance) as km")).groupByRaw("substr(created_at, 1, 10)").orderBy("day");
  const days = rows.slice(-14).map((r: any) => ({ day: r.day, count: num(r.c), income: num(r.s), km: Math.round(num(r.km) * 10) / 10 }));
  res.json({ days, total: days.reduce((a, d) => a + d.income, 0), count: days.reduce((a, d) => a + d.count, 0), km: Math.round(days.reduce((a, d) => a + d.km, 0) * 10) / 10, fee: FEE });
});

courierRouter.get("/reviews", can("orders", "view"), async (_req, res) => {
  const me = res.locals.user.id;
  const rows = await rowsOf((q) => q.where("deliveries.courier_id", me).whereNotNull("deliveries.comment"), 20);
  const dist = await db("deliveries").where({ courier_id: me }).whereNotNull("rating").select("rating").count({ c: "*" }).groupBy("rating");
  res.json({ rows, dist: dist.map((d: any) => ({ rating: d.rating, count: num(d.c) })) });
});

courierRouter.get("/messages", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const rows = await db("kitchen_messages").where({ branch_id: bid }).orderBy("id", "desc").limit(30);
  res.json({ rows: rows.map((m: any) => ({ id: m.id, author: m.author, role: m.role, text: m.text, at: m.created_at })) });
});
courierRouter.post("/messages", can("orders", "view"), async (req, res) => {
  const bid = await branchOf(req, res);
  const p = z.object({ text: z.string().trim().min(1).max(300) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "VALIDATION" });
  const u = await db("users").where({ id: res.locals.user.id }).first();
  await db("kitchen_messages").insert({ branch_id: bid, user_id: u.id, author: u.full_name, role: "Kuryer", text: p.data.text, created_at: dateTimeStr(new Date()) });
  res.json({ ok: true });
});
