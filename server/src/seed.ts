import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { addDays, dateTimeStr, dayStr, parseDay } from "./time.js";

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

  // Har rol uchun demo foydalanuvchi (kirish sahifasidagi rol kartochkalari)
  const demo: [string, string, string, number | null][] = [
    ["admin", "Akmal Aliyev", "admin", branchIds[0]],
    ["menejer", "Otabek Hasanov", "manager", branchIds[0]],
    ["kassir", "Dilnoza Karimova", "cashier", branchIds[0]],
    ["ofitsiant", "Zarina Yusupova", "waiter", branchIds[0]],
    ["oshxona", "Rustam Qodirov", "kitchen", branchIds[0]],
    ["omborchi", "Sardor Tursunov", "storekeeper", branchIds[0]],
    ["kuryer", "Jasur Ergashev", "courier", branchIds[0]],
    ["mijoz", "Malika Nazarova", "customer", null],
  ];
  await db("users").insert(
    demo.map(([username, full_name, role, branch_id]) => ({
      username, email: `${username}@dasturxon.uz`, full_name, role, branch_id, password_hash: hash,
    })),
  );

  // Qo'shimcha xodimlar: jami 56 xodim (mijozdan tashqari)
  const r = rng(7);
  const staffRoles = ["waiter", "waiter", "kitchen", "kitchen", "courier", "cashier", "storekeeper", "manager"];
  const extra = [];
  for (let i = 0; i < 49; i++) {
    const role = staffRoles[i % staffRoles.length];
    // Filiallar bo'yicha: 1-filial 24, 2-filial 18, 3-filial 14 xodim (demo bilan birga)
    const branch = branchIds[i < 17 ? 0 : i < 35 ? 1 : 2];
    const name = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
    extra.push({
      username: `xodim${i + 1}`, email: null, full_name: name, role, branch_id: branch, password_hash: hash,
    });
  }
  await db("users").insert(extra);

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
      rows.push({ branch_id: branches[bi].id, type, status, total, day: dStr, created_at: dateTimeStr(ts) });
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
