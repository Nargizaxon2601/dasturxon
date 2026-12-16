import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { addDays, dateTimeStr, dayStr, parseDay } from "./time.js";
import { FLAGS, SYSTEM_ROLES } from "./rbac.js";

/** Takrorlanadigan "tasodifiy" sonlar: har safar bir xil demo ma'lumot chiqadi. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const BRANCHES = [
  { name: "Lazzat restorani", city: "Toshkent", district: "Shayxontohur tumani", address: "A. Navoiy ko‘ch., 14",
    phone: "+998 71 244 14 14", lat: 41.3266, lng: 69.2486, image: "/uploads/branches/b1.jpg", is_main: true, weight: 0.54 },
  { name: "Samarqand taomlari", city: "Samarqand", district: null, address: "Registon ko‘ch., 22",
    phone: "+998 66 233 22 22", lat: 39.6548, lng: 66.9757, image: "/uploads/branches/b2.jpg", is_main: false, weight: 0.28 },
  { name: "Marvel taomlari", city: "Farg‘ona", district: null, address: "Istiqlol ko‘ch., 7",
    phone: "+998 73 244 07 07", lat: 40.3864, lng: 71.7864, image: "/uploads/branches/b3.jpg", is_main: false, weight: 0.18 },
];

const FIRST = ["Aziz", "Dilnoza", "Jasur", "Malika", "Sardor", "Nodira", "Bekzod", "Zarina", "Otabek", "Gulnora",
  "Sherzod", "Madina", "Rustam", "Shahnoza", "Ulug‘bek", "Feruza", "Javohir", "Kamola", "Doston", "Sevara"];
const LAST = ["Karimov", "Rahimova", "Tursunov", "Yusupova", "Aliyev", "Hasanova", "Qodirov", "Nazarova",
  "Ergashev", "Mirzayeva", "Saidov", "Ismoilova"];

export async function seed() {
  await seedBase();
  await fillOrders();
}

async function seedBase() {
  const has = await db("users").first();
  if (has) return;

  const hash = await bcrypt.hash("demo123", 10);
  const branchIds: number[] = [];
  for (const b of BRANCHES) {
    const { weight: _w, ...data } = b;
    const [row] = await db("branches").insert(data).returning("id");
    branchIds.push(typeof row === "object" ? row.id : row);
  }

  // ----- Rollar va ruxsatlar -----
  const stamp = dateTimeStr(new Date());
  const roleId: Record<string, number> = {};
  const allRoles = [
    ...SYSTEM_ROLES.map((r) => ({ ...r, is_system: true })),
    { code: "call_center", name: "Call-markaz", description: "Telefon orqali buyurtmalarni qabul qilish", icon: "headset",
      perms: { orders: ["view", "create", "edit"], catalog: ["view"], crm: ["view", "create", "edit"] } as Record<string, string[]>,
      flags: [] as string[], is_system: false },
  ];
  for (const r of allRoles) {
    const flags = Object.fromEntries(FLAGS.map((f) => [f, (r.flags as string[]).includes(f)]));
    const [row] = await db("roles").insert({
      code: r.code, name: r.name, description: r.description, icon: r.icon, is_system: r.is_system,
      ...flags, created_at: stamp, updated_at: stamp,
    }).returning("id");
    const id = typeof row === "object" ? row.id : row;
    roleId[r.code] = id;
    const perms = Object.entries(r.perms).flatMap(([module, acts]) => (acts as string[]).map((action) => ({ role_id: id, module, action })));
    if (perms.length) await db("role_permissions").insert(perms);
  }

  // ----- Xodimlar -----
  const [b1, b2, b3] = branchIds;
  type U = { username: string; full_name: string; role: string; branch_id: number | null; phone: string; status?: string; hired_at?: string; work?: [string, string]; rating?: number };
  // Kirish sahifasidagi demo loginlar (parol: demo123)
  const demo: U[] = [
    { username: "admin", full_name: "Akmal Aliyev", role: "admin", branch_id: b1, phone: "+998 90 100 00 01", hired_at: "2023-01-10", work: ["09:00", "18:00"] },
    { username: "menejer", full_name: "Olim Hasanov", role: "manager", branch_id: b1, phone: "+998 90 123 45 67", hired_at: "2023-03-01", work: ["09:00", "18:00"], rating: 4.8 },
    { username: "ofitsiant", full_name: "Zarina Aliyeva", role: "waiter", branch_id: b1, phone: "+998 93 456 78 90", hired_at: "2024-03-15", work: ["08:00", "17:00"], rating: 4.9 },
    { username: "oshxona", full_name: "Islom Yo‘ldoshev", role: "kitchen", branch_id: b2, phone: "+998 91 234 56 78", hired_at: "2023-06-20", work: ["07:00", "16:00"], rating: 4.7 },
    { username: "kassir", full_name: "Dilshod Karimov", role: "cashier", branch_id: b1, phone: "+998 90 567 89 01", hired_at: "2023-09-05", work: ["09:00", "21:00"], rating: 4.6 },
    { username: "omborchi", full_name: "Malika Nabiyeva", role: "storekeeper", branch_id: b3, phone: "+998 93 678 90 12", hired_at: "2024-01-12", work: ["08:00", "17:00"], rating: 4.8 },
    { username: "bahodir", full_name: "Bahodir Turg‘unov", role: "courier", branch_id: b1, phone: "+998 99 345 67 89", status: "blocked", hired_at: "2024-05-02", work: ["10:00", "22:00"], rating: 4.3 },
    { username: "shahzod", full_name: "Shahzod Ergashev", role: "admin", branch_id: null, phone: "+998 97 111 22 33", hired_at: "2023-02-14", work: ["09:00", "18:00"] },
    { username: "nodira", full_name: "Nodira Qodirova", role: "call_center", branch_id: null, phone: "+998 93 222 33 44", status: "inactive", hired_at: "2024-02-01", work: ["09:00", "18:00"], rating: 4.5 },
  ];
  // "kuryer" demo logini faol kuryerga tegishli (Bahodir — bloklangan namuna)
  demo.push({ username: "kuryer", full_name: "Jasur Ergashev", role: "courier", branch_id: b1, phone: "+998 99 400 11 22", hired_at: "2024-04-01", work: ["10:00", "22:00"], rating: 4.6 });

  const r = rng(7);
  const staffRoles = ["waiter", "waiter", "kitchen", "kitchen", "courier", "cashier", "waiter", "kitchen"];
  const extra: U[] = [];
  const counts = [24, 18, 14];
  const have = [0, 0, 0];
  for (const d of demo) if (d.branch_id) have[branchIds.indexOf(d.branch_id)]++;
  let n = 0;
  branchIds.forEach((bid, bi) => {
    for (let k = have[bi]; k < counts[bi] - (bi === 0 ? 0 : 0); k++) {
      const role = staffRoles[n % staffRoles.length];
      const name = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
      const phone = `+998 9${Math.floor(r() * 10)} ${100 + Math.floor(r() * 900)} ${10 + Math.floor(r() * 90)} ${10 + Math.floor(r() * 90)}`;
      const month = 1 + Math.floor(r() * 12);
      extra.push({
        username: `xodim${++n}`, full_name: name, role, branch_id: bid, phone,
        status: n === 7 ? "blocked" : n === 15 ? "inactive" : "active",
        hired_at: `202${3 + Math.floor(r() * 3)}-${String(month).padStart(2, "0")}-${String(1 + Math.floor(r() * 27)).padStart(2, "0")}`,
        work: role === "kitchen" ? ["07:00", "16:00"] : ["10:00", "22:00"], rating: Math.round((4 + r()) * 10) / 10,
      });
    }
  });
  // Jami 56 xodim bo'lishi uchun ortiqchasini olib tashlaymiz
  const staffAll = [...demo, ...extra].slice(0, 56);
  await db("users").insert(staffAll.map((u) => ({
    username: u.username, email: `${u.username}@dasturxon.uz`, full_name: u.full_name, phone: u.phone, role: u.role,
    branch_id: u.branch_id, password_hash: hash, status: u.status ?? "active", hired_at: u.hired_at ?? null,
    work_start: u.work?.[0] ?? null, work_end: u.work?.[1] ?? null, rating: u.rating ?? null,
  })));

  // Mijozlar (ilova foydalanuvchilari)
  const customers = [{ username: "mijoz", full_name: "Malika Nazarova", phone: "+998 90 555 44 33" }];
  for (let i = 1; i < 1200; i++) {
    customers.push({ username: `mijoz${i}`, full_name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`, phone: `+998 9${i % 10} ${String(1000000 + i * 37).slice(-7).replace(/(\d{3})(\d{2})(\d{2})/, "$1 $2 $3")}` });
  }
  for (let i = 0; i < customers.length; i += 300) {
    await db("users").insert(customers.slice(i, i + 300).map((c) => ({
      username: c.username, email: null, full_name: c.full_name, phone: c.phone, role: "customer", branch_id: null, password_hash: hash,
    })));
  }

  await db("integrations").insert([
    { code: "click", name: "Click" },
    { code: "payme", name: "Payme" },
    { code: "telegram", name: "Telegram bot" },
    { code: "sms", name: "SMS xabarnoma" },
  ]);

  const now = new Date();
  const at = (h: number, m: number) => {
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    return dateTimeStr(d);
  };
  const backup = addDays(now, -1);
  backup.setHours(3, 0, 0, 0);
  await db("settings").insert([
    { key: "last_backup_at", value: dateTimeStr(backup) },
    { key: "app_version", value: "1.0.0" },
    { key: "support_phone", value: "+998 71 200 00 00" },
  ]);

  await db("activity_log").insert([
    { user_id: 1, type: "login", params: JSON.stringify({ name: "Akmal Aliyev", role: "admin" }), created_at: at(10, 5) },
    { user_id: 1, type: "promo_created", params: JSON.stringify({ title: "Hafta taomi -10%" }), created_at: at(12, 28) },
    { user_id: 1, type: "password_changed", params: JSON.stringify({ role: "manager", name: "O. Hasanov" }), created_at: at(13, 41) },
    { user_id: 2, type: "menu_updated", params: JSON.stringify({ branch: "Lazzat restorani" }), created_at: at(14, 57) },
    { user_id: 1, type: "user_created", params: JSON.stringify({ role: "waiter", name: "Zarina" }), created_at: at(15, 24) },
  ]);

  await db("notifications").insert([
    { user_id: 1, type: "low_stock", params: JSON.stringify({ product: "Mol go‘shti", branch: "Lazzat restorani" }), created_at: at(11, 10) },
    { user_id: 1, type: "late_order", params: JSON.stringify({ order: 1432, branch: "Samarqand taomlari" }), created_at: at(13, 2) },
    { user_id: 1, type: "backup_done", params: "{}", created_at: dateTimeStr(backup) },
  ]);
}

/**
 * Demo buyurtmalar: o'tgan yilning 1-yanvaridan bugungacha har kun uchun.
 * Server har ishga tushganda yetishmayotgan kunlarni qo'shadi, shuning uchun "bugun" doim to'la bo'ladi.
 */
async function fillOrders() {
  const branches = await db("branches").select("id", "name").orderBy("id");
  if (!branches.length) return;
  // Buyurtmani qabul qiladigan xodimlar (ofitsiant, kassir) filial bo'yicha
  const takers = await db("users").whereIn("role", ["waiter", "cashier"]).select("id", "branch_id");
  const takersBy = new Map<number, number[]>();
  for (const u of takers as any[]) takersBy.set(u.branch_id, [...(takersBy.get(u.branch_id) ?? []), u.id]);
  const weights = branches.map((b) => BRANCHES.find((x) => x.name === b.name)?.weight ?? 1 / branches.length);

  const last = await db("orders").max<{ m: string | null }[]>({ m: "day" });
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let day = last[0]?.m ? addDays(parseDay(last[0].m), 1) : new Date(today.getFullYear() - 1, 0, 1);
  if (day > today) return;

  const rows: Record<string, unknown>[] = [];
  const todayStr = dayStr(today);
  while (day <= today) {
    const dStr = dayStr(day);
    const r = rng(Number(dStr.replace(/-/g, "")));
    // O'sish trendi + hafta oxiri ko'proq + tasodifiy tebranish
    const daysFromStart = (day.getTime() - new Date(today.getFullYear() - 1, 0, 1).getTime()) / 864e5;
    const weekend = day.getDay() === 0 || day.getDay() === 6 ? 1.18 : 1;
    let count = Math.round((150 + daysFromStart * 0.09) * weekend * (0.85 + r() * 0.3));
    const isToday = dStr === todayStr;
    if (isToday) count = 238;

    for (let i = 0; i < count; i++) {
      const x = r();
      let acc = 0;
      let bi = 0;
      for (; bi < weights.length - 1; bi++) {
        acc += weights[bi];
        if (x < acc) break;
      }
      const t = r();
      const type = t < 0.5 ? "dine_in" : t < 0.65 ? "takeaway" : "delivery";
      let status: string;
      const s = r();
      if (isToday) {
        status = s < 0.655 ? "completed" : s < 0.773 ? "preparing" : s < 0.823 ? "new" : s < 0.924 ? "delivering" : "cancelled";
      } else {
        status = s < 0.93 ? "completed" : "cancelled";
      }
      const total = Math.round((30000 + r() * 46000) / 1000) * 1000;
      const ts = new Date(day);
      ts.setHours(10 + Math.floor(r() * 13), Math.floor(r() * 60), Math.floor(r() * 60));
      const pool = takersBy.get(branches[bi].id) ?? [];
      const staff_id = pool.length ? pool[Math.floor(r() * pool.length)] : null;
      rows.push({ branch_id: branches[bi].id, type, status, total, staff_id, day: dStr, created_at: dateTimeStr(ts) });
    }
    day = addDays(day, 1);
  }

  await db.transaction(async (trx) => {
    for (let i = 0; i < rows.length; i += 500) {
      await trx("orders").insert(rows.slice(i, i + 500));
    }
  });
  console.log(`Demo buyurtmalar qo'shildi: ${rows.length} ta`);
}
