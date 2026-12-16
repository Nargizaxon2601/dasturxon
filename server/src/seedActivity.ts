import { randomUUID } from "node:crypto";
import { db } from "./db.js";
import { metaOf } from "./audit.js";
import { addDays, dateTimeStr } from "./time.js";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const DISHES = ["Osh", "Shashlik", "Lag‘mon", "Manti", "Somsa", "Sho‘rva", "Norin", "Qozon kabob", "Chuchvara", "Achchiq-chuchuk"];
const DEVICES: Record<string, [string, string]> = {
  admin: ["Chrome · Windows", "192.168.1.10"],
  ofitsiant: ["Chrome · macOS", "192.168.1.15"],
  kassir: ["Chrome · Android", "10.0.0.25"],
  omborchi: ["Safari · iOS", "10.0.0.30"],
  bahodir: ["Edge · Windows", "192.168.1.20"],
  menejer: ["Chrome · Windows", "192.168.1.50"],
  oshxona: ["Chrome · Linux", "192.168.1.45"],
  kuryer: ["Chrome · Android", "10.0.0.41"],
  shahzod: ["Firefox · Windows", "192.168.1.11"],
};

/**
 * Xavfsizlik va jurnal sahifalari uchun boshlang'ich ma'lumot:
 * parol sanalari, bloklangan hisob, faol seanslar va ~1 yillik amallar jurnali.
 */
export async function seedSecurityAndActivity() {
  const now = new Date();
  const r = rng(2025);
  const staff = await db("users").whereNot("role", "customer").select("id", "username", "full_name", "role", "status");
  const by = (u: string) => staff.find((s: any) => s.username === u) as any;

  // Parol oxirgi almashtirilgan sana (0–80 kun oldin)
  for (const u of staff as any[]) {
    await db("users").where({ id: u.id }).update({ password_changed_at: dateTimeStr(addDays(now, -Math.floor(r() * 80))) });
  }
  // Bahodir: ko'p marta noto'g'ri parol -> avtomatik bloklangan
  const lockAt = new Date(now);
  lockAt.setHours(Math.min(13, now.getHours()), 10, 0, 0);
  await db("users").where({ id: by("bahodir").id }).update({ failed_attempts: 5, lock_reason: "too_many_attempts", locked_at: dateTimeStr(lockAt) });
  await db("users").where("status", "blocked").whereNull("lock_reason").whereNot("role", "customer")
    .update({ lock_reason: "admin", locked_at: dateTimeStr(addDays(now, -6)) });

  // Faol seanslar (namuna)
  const sess = [["admin", 0, true], ["ofitsiant", 70, true], ["kassir", 130, true], ["omborchi", 170, true], ["bahodir", 1100, false]] as const;
  for (const [u, minAgo, active] of sess) {
    const at = new Date(now.getTime() - minAgo * 60000);
    await db("sessions").insert({
      id: randomUUID(), user_id: by(u).id, ip: DEVICES[u][1], device: DEVICES[u][0], remember: false,
      created_at: dateTimeStr(at), last_seen_at: dateTimeStr(at), expires_at: dateTimeStr(addDays(now, active ? 1 : -1)),
      revoked_at: active ? null : dateTimeStr(new Date(at.getTime() + 3 * 3600000)), revoke_reason: active ? null : "logout",
    });
  }

  // Amallar jurnali: oxirgi 365 kun, kuniga ~68 ta yozuv
  const actors = ["admin", "menejer", "ofitsiant", "kassir", "oshxona", "omborchi", "kuryer", "shahzod"].map(by).filter(Boolean);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const rows: Record<string, unknown>[] = [];
  const push = (u: any | null, type: string, params: object, at: Date, extra: object = {}) => {
    const m = metaOf(type);
    const dev = u ? DEVICES[u.username] ?? ["Chrome · Windows", "192.168.1.60"] : null;
    rows.push({
      user_id: u?.id ?? null, type, params: JSON.stringify(params), module: m.module, action: m.action, level: m.level ?? "info",
      ip: dev?.[1] ?? null, device: dev?.[0] ?? null, details: null, created_at: dateTimeStr(at), ...extra,
    });
  };
  let orderNo = 1000;
  for (let d = 364; d >= 0; d--) {
    const day = addDays(now, -d);
    const lastMin = d === 0 ? Math.max(1, now.getHours() * 60 + now.getMinutes() - 1) : 23 * 60;
    const count = d === 0 ? Math.round(lastMin / 15) : 55 + Math.floor(r() * 27);
    // Avtomatik zaxira 02:00
    const bk = new Date(day);
    bk.setHours(2, 0, 0, 0);
    if (bk < now) push(null, "backup_created", { size: `${(400 + (365 - d) * 0.08).toFixed(1)} MB`, auto: "1" }, bk);
    for (let i = 0; i < count; i++) {
      const at = new Date(day);
      const min = Math.floor((d === 0 ? (8 * 60 + r() * Math.max(1, lastMin - 8 * 60)) : 8 * 60 + r() * (lastMin - 8 * 60)));
      at.setHours(0, Math.min(min, lastMin), Math.floor(r() * 60), 0);
      const u = pick(actors);
      const x = r();
      if (x < 0.26) push(u, "login", { name: u.full_name, role: u.role }, at);
      else if (x < 0.30) push(u, "logout", { name: u.full_name, minutes: String(60 + Math.floor(r() * 480)) }, at);
      else if (x < 0.46) push(u, "order_created", { order: String(++orderNo), amount: String(Math.round((30 + r() * 400)) * 1000) }, at);
      else if (x < 0.56) push(u, "payment_received", { amount: String(Math.round(30 + r() * 300) * 1000), method: pick(["cash", "card", "click", "payme"]) }, at);
      else if (x < 0.66) {
        const old = Math.round(20 + r() * 40) * 1000;
        push(u, "dish_updated", { dish: pick(DISHES), field: "price", from: String(old), to: String(old + 3000) }, at);
      } else if (x < 0.73) push(u, "recipe_updated", { dish: pick(DISHES) }, at);
      else if (x < 0.78) push(u, "menu_updated", { branch: pick(["Lazzat restorani", "Samarqand taomlari", "Marvel taomlari"]) }, at);
      else if (x < 0.80) push(u, "user_updated", { name: pick(staff as any[]).full_name }, at);
      else if (x < 0.825) push(u, "order_deleted", { order: String(orderNo - Math.floor(r() * 20)) }, at);
      else if (x < 0.83) push(u, "dish_deleted", { dish: pick(DISHES) }, at);
      else if (x < 0.847) push(by("admin"), "settings_updated", { section: pick(["general", "receipt", "orders"]) }, at);
      else if (x < 0.85) push(by("admin"), "role_updated", { role: pick(["Kassir", "Ofitsiant", "Menejer"]) }, at);
      else if (x < 0.852) push(u, "login_failed", { name: u.full_name, attempt: "1" }, at);
      else if (x < 0.853) push(u, "new_device_login", { name: u.full_name, device: "Chrome · Android" }, at);
      else push(u, "order_created", { order: String(++orderNo), amount: String(Math.round(30 + r() * 400) * 1000) }, at);
    }
  }
  // Bugungi xavfsizlik hodisalari (Bahodir bloklanishi)
  const b = by("bahodir");
  for (let k = 1; k <= 5; k++) {
    const at = new Date(lockAt.getTime() - (6 - k) * 60000);
    push(b, "login_failed", { name: b.full_name, attempt: String(k) }, at);
  }
  push(b, "account_locked", { name: b.full_name, attempts: "5" }, lockAt);

  rows.sort((a, z) => String(a.created_at).localeCompare(String(z.created_at)));
  await db.transaction(async (trx) => {
    for (let i = 0; i < rows.length; i += 400) await trx("activity_log").insert(rows.slice(i, i + 400));
  });
  console.log(`Demo jurnal yozuvlari: ${rows.length} ta`);
}
