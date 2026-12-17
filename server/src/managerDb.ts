import { db } from "./db.js";
import { addDays, dateTimeStr, dayStr } from "./time.js";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Menejer paneli uchun jadvallar: stollar, ombor qoldig'i, harakatlar, vazifalar, bron, smenalar, buyurtma tarkibi */
export async function migrateManager() {
  const s = () => db.schema;
  if (!(await s().hasColumn("orders", "guests"))) {
    await s().alterTable("orders", (t) => {
      t.integer("guests"); t.integer("table_no"); t.integer("cost"); t.integer("customer_id"); t.string("note", 200);
    });
  }
  if (!(await s().hasTable("order_items"))) await s().createTable("order_items", (t) => {
    t.increments("id").primary(); t.integer("order_id").notNullable().references("orders.id").onDelete("CASCADE");
    t.integer("dish_id").references("dishes.id").onDelete("SET NULL"); t.string("name", 80).notNullable(); t.integer("category_id");
    t.integer("qty").notNullable(); t.integer("price").notNullable(); t.integer("cost").notNullable(); t.index(["order_id"]);
  });
  if (!(await s().hasTable("restaurant_tables"))) await s().createTable("restaurant_tables", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable().references("branches.id").onDelete("CASCADE");
    t.integer("number").notNullable(); t.string("hall", 40).notNullable(); t.integer("seats").notNullable().defaultTo(4);
    t.enu("status", ["free", "busy", "reserved"]).notNullable().defaultTo("free"); t.string("since", 19); t.string("reserved_for", 5);
  });
  if (!(await s().hasTable("reservations"))) await s().createTable("reservations", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable().references("branches.id").onDelete("CASCADE");
    t.integer("table_id").references("restaurant_tables.id").onDelete("SET NULL"); t.string("name", 80).notNullable(); t.string("phone", 30);
    t.integer("guests").notNullable(); t.string("at", 16).notNullable(); t.enu("status", ["booked", "seated", "cancelled"]).notNullable().defaultTo("booked");
  });
  if (!(await s().hasTable("stock"))) await s().createTable("stock", (t) => {
    t.integer("branch_id").notNullable().references("branches.id").onDelete("CASCADE"); t.integer("product_id").notNullable().references("products.id").onDelete("CASCADE");
    t.decimal("qty", 14, 3).notNullable(); t.decimal("min_qty", 14, 3).notNullable(); t.primary(["branch_id", "product_id"]);
  });
  if (!(await s().hasTable("stock_moves"))) await s().createTable("stock_moves", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.integer("product_id").notNullable().references("products.id").onDelete("CASCADE");
    t.enu("type", ["in", "out", "writeoff", "sale"]).notNullable(); t.decimal("qty", 14, 3).notNullable(); t.integer("cost");
    t.string("note", 120); t.integer("user_id"); t.string("created_at", 19).notNullable();
  });
  if (!(await s().hasTable("tasks"))) await s().createTable("tasks", (t) => {
    t.increments("id").primary(); t.integer("branch_id").notNullable(); t.string("title", 120).notNullable(); t.string("due", 10).notNullable();
    t.integer("assignee_id"); t.boolean("done").notNullable().defaultTo(false); t.enu("priority", ["low", "normal", "high"]).notNullable().defaultTo("normal");
    t.integer("created_by"); t.string("created_at", 19).notNullable();
  });
  if (!(await s().hasTable("shifts"))) await s().createTable("shifts", (t) => {
    t.increments("id").primary(); t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE"); t.string("day", 10).notNullable();
    t.string("start", 5).notNullable(); t.string("end", 5).notNullable(); t.unique(["user_id", "day"]);
  });
  await seedManager();
}

async function seedManager() {
  // Buyurtmalarga mehmonlar, stol, tannarx va mijoz (id asosida takrorlanadigan qiymatlar)
  const since30 = dayStr(addDays(new Date(), -30));
  const fresh = !(await db("restaurant_tables").first());
  // 30 kundan eski buyurtmalar summasini taom narxlari darajasiga keltirish (tarkibi bor buyurtmalar bilan mos bo'lsin)
  if (fresh) await db("orders").where("day", "<", since30).update({ total: db.raw("cast(total * 7 / 4000 as integer) * 1000") });
  const minCustomer = (await db("users").where("role", "customer").min<{ m: number }[]>({ m: "id" }))[0]?.m ?? 0;
  await db("orders").whereNull("guests").update({
    guests: db.raw("1 + ((id * 7) % 5)"),
    table_no: db.raw("case when type = 'dine_in' then 1 + (id % 12) else null end"),
    cost: db.raw("cast(total * (40 + (id % 10)) / 100 as integer)"),
    customer_id: db.raw(`case when type = 'dine_in' then null else ${Number(minCustomer)} + (id % 1200) end`),
  });
  if (fresh) await seedTables();
  const now = new Date();
  const today = dayStr(now);
  // Har kuni: bugungi vazifalar
  for (const b of await db("branches").select("id")) {
    if (await db("tasks").where({ branch_id: b.id, due: today }).first()) continue;
    const titles = ["Ombor qoldig‘ini tekshirish", "Yetkazib beruvchidan mahsulot qabul qilish", "Kechki smena jadvalini tasdiqlash", "Kunlik hisobotni tayyorlash"];
    for (const [i, title] of titles.entries()) await db("tasks").insert({ branch_id: b.id, title, due: today, done: i === 0, priority: i === 1 ? "high" : "normal", created_at: dateTimeStr(now) });
  }
  // Band stollar vaqti: kecha band qilinganlarini bugungi vaqtga yangilash
  const stale = await db("restaurant_tables").where("status", "busy").where("since", "<", dateTimeStr(new Date(now.getTime() - 3 * 3600e3)));
  for (const t of stale as any[]) await db("restaurant_tables").where({ id: t.id }).update({ since: dateTimeStr(new Date(now.getTime() - (20 + ((t.number * 23) % 70)) * 60000)) });
  await db("reservations").where("status", "booked").where("at", "<", `${today} 00:00`).update({ at: db.raw(`'${today}' || substr(at, 11)`) });
  // Smenalar (har hafta): joriy haftaning dushanba–shanba kunlari, xodimning ish vaqti bo'yicha
  if (!(await db("shifts").where("day", dayStr(monday0())).first())) {
  const staff = await db("users").whereNotIn("role", ["customer", "admin"]).whereNotNull("branch_id").where("status", "active");
  const monday = monday0();
  const shiftRows: Record<string, unknown>[] = [];
  for (const u of staff as any[]) for (let d = 0; d < 7; d++) if ((d + u.id) % 7 !== 6) shiftRows.push({ user_id: u.id, day: dayStr(addDays(monday, d)), start: u.work_start ?? "09:00", end: u.work_end ?? "18:00" });
  for (let i = 0; i < shiftRows.length; i += 300) await db("shifts").insert(shiftRows.slice(i, i + 300));
  }


  // Oxirgi 30 kun buyurtmalari tarkibi (kategoriya bo'yicha savdo, so'nggi buyurtmalar uchun)
  const dishes = await db("dishes").select("id", "name", "price", "category_id");
  const costRows = await db("recipes").join("products", "products.id", "recipes.product_id").select("recipes.dish_id", "recipes.qty", "products.cost");
  const dcost = new Map<number, number>();
  for (const c of costRows as any[]) dcost.set(c.dish_id, (dcost.get(c.dish_id) ?? 0) + Number(c.qty) * Number(c.cost));
  const weighted = dishes.flatMap((d: any) => Array(d.category_id === 1 ? 6 : d.category_id === 6 ? 4 : d.category_id <= 3 ? 3 : 1).fill(d));
  // Faqat tarkibi hali yo'q buyurtmalar (yangi kunlar ham qo'shiladi)
  const orders = await db("orders").where("day", ">=", since30).whereNotExists(db("order_items").whereRaw("order_items.order_id = orders.id")).select("id", "guests");
  if (!orders.length) return;
  await db.transaction(async (trx) => {
    let items: Record<string, unknown>[] = [];
    for (const o of orders as any[]) {
      const rr = rng(o.id);
      const n = 1 + Math.floor(rr() * 3) + (o.guests > 3 ? 1 : 0);
      let total = 0, cost = 0;
      for (let i = 0; i < n; i++) {
        const d = weighted[Math.floor(rr() * weighted.length)];
        const qty = 1 + Math.floor(rr() * Math.max(1, o.guests / 2));
        const c = Math.round(dcost.get(d.id) ?? Number(d.price) * 0.4);
        items.push({ order_id: o.id, dish_id: d.id, name: d.name, category_id: d.category_id, qty, price: Number(d.price), cost: c });
        total += qty * Number(d.price); cost += qty * c;
      }
      await trx("orders").where({ id: o.id }).update({ total, cost });
      if (items.length >= 400) { await trx("order_items").insert(items); items = []; }
    }
    if (items.length) await trx("order_items").insert(items);
  });
}

const monday0 = () => { const n = new Date(); return addDays(n, -((n.getDay() + 6) % 7)); };

async function seedTables() {

  const now = new Date();
  const today = dayStr(now);
  const branches = await db("branches").select("id").orderBy("id");
  const products = await db("products").orderBy("id");
  const r = rng(99);
  // Dizayndagi 1-filial zal holati
  const layout: [string, string | null, string | null][] = [["free", null, null], ["busy", "01:20", null], ["busy", "00:45", null], ["reserved", null, "19:00"], ["busy", "00:30", null], ["free", null, null],
    ["busy", "00:55", null], ["free", null, null], ["busy", "00:40", null], ["free", null, null], ["reserved", null, "20:00"], ["busy", "01:10", null]];
  for (const [bi, b] of branches.entries()) {
    for (let n = 1; n <= 12; n++) {
      const [st, ago, res] = bi === 0 ? layout[n - 1] : [n % 3 === 0 ? "busy" : "free", n % 3 === 0 ? "00:35" : null, null];
      const since = ago ? dateTimeStr(new Date(now.getTime() - (Number(ago.slice(0, 2)) * 60 + Number(ago.slice(3))) * 60000)) : null;
      const [row] = await db("restaurant_tables").insert({ branch_id: b.id, number: n, hall: "Asosiy zal", seats: n % 4 === 0 ? 6 : 4, status: st, since, reserved_for: res }).returning("id");
      if (res) await db("reservations").insert({ branch_id: b.id, table_id: typeof row === "object" ? row.id : row, name: n === 4 ? "Jamshid Aliyev" : "Laylo Karimova", phone: "+998 90 111 22 33", guests: 4, at: `${today} ${res}` });
    }
    for (let n = 13; n <= 18; n++) await db("restaurant_tables").insert({ branch_id: b.id, number: n, hall: "Teras", seats: 4, status: "free" });
    // Ombor qoldig'i
    for (const p of products as any[]) {
      const unitBig = p.unit === "dona" ? 300 : 40;
      let qty = Math.round((0.6 + r() * 1.6) * unitBig * 10) / 10;
      let min = Math.round(unitBig * 0.4 * 10) / 10;
      if (bi === 0 && p.name === "Mol go‘shti") [qty, min] = [4.5, 10];
      if (bi === 0 && p.name === "Piyoz") [qty, min] = [8, 20];
      if (bi === 0 && p.name === "O‘simlik yog‘i") [qty, min] = [5, 10];
      await db("stock").insert({ branch_id: b.id, product_id: p.id, qty, min_qty: min });
      await db("stock_moves").insert({ branch_id: b.id, product_id: p.id, type: "in", qty: Math.round(qty * 1.5 * 10) / 10, cost: Math.round(Number(p.cost) * qty * 1.5), note: "Boshlang‘ich kirim", created_at: dateTimeStr(addDays(now, -3)) });
    }
  }
}
