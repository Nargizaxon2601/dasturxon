import { Router, Request, Response, NextFunction } from "express";
import { db, Role, UserRow } from "./db.js";
import { requireAuth } from "./auth.js";
import { can } from "./rbac.js";
import { addDays, dayStr, parseDay } from "./time.js";

export function requireRole(...roles: Role[]) {
  return async (_req: Request, res: Response, next: NextFunction) => {
    const user = await db<UserRow>("users").where({ id: res.locals.userId }).first();
    if (!user || !roles.includes(user.role)) return res.status(403).json({ error: "FORBIDDEN" });
    res.locals.user = user;
    next();
  };
}

export const adminRouter = Router();
adminRouter.use(requireAuth);

const pct = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 1000) / 10 : 0);
const num = (v: unknown) => Number(v ?? 0);

/** Tanlangan filial bo'yicha filtr (branch=all yoki id) */
function scoped(branchId: number | null) {
  const q = db("orders");
  return branchId ? q.where("branch_id", branchId) : q;
}

async function revenueBetween(branchId: number | null, from: string, to: string) {
  const r = await scoped(branchId)
    .whereBetween("day", [from, to])
    .whereNot("status", "cancelled")
    .sum<{ s: number }[]>({ s: "total" });
  return num(r[0]?.s);
}

const MODULES = ["orders", "menu", "stock", "staff", "crm", "delivery", "statistics", "reports"];

adminRouter.get("/dashboard", can("dashboard", "view"), async (req, res) => {
  const branchParam = String(req.query.branch ?? "all");
  const branchId = branchParam === "all" ? null : Number(branchParam) || null;

  const now = new Date();
  const today = dayStr(now);
  const yesterday = dayStr(addDays(now, -1));
  const monthStart = today.slice(0, 8) + "01";
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStart = dayStr(prevMonthDate);
  const prevMonthSameDay = dayStr(
    new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(),
      Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate())),
  );

  // --- statistika kartalari ---
  const branches = await db("branches").where("is_active", true).select("id", "name", "city").orderBy("id");
  const staffQ = db("users").whereNot("role", "customer");
  if (branchId) staffQ.andWhere("branch_id", branchId);
  const staff = num((await staffQ.count<{ c: number }[]>({ c: "*" }))[0].c);

  const countDay = async (d: string) =>
    num((await scoped(branchId).where("day", d).count<{ c: number }[]>({ c: "*" }))[0].c);
  const ordersToday = await countDay(today);
  const ordersYesterday = await countDay(yesterday);
  const revToday = await revenueBetween(branchId, today, today);
  const revYesterday = await revenueBetween(branchId, yesterday, yesterday);
  const revMonth = await revenueBetween(branchId, monthStart, today);
  const revPrevMonth = await revenueBetween(branchId, prevMonthStart, prevMonthSameDay);

  // --- tushum dinamikasi ---
  const yearAgo = dayStr(new Date(now.getFullYear() - 1, now.getMonth(), 1));
  const dailyRows = await scoped(branchId)
    .where("day", ">=", yearAgo)
    .whereNot("status", "cancelled")
    .select("day")
    .sum({ s: "total" })
    .groupBy("day")
    .orderBy("day");
  const byDay = new Map<string, number>(dailyRows.map((r: any) => [r.day, num(r.s)]));

  const daily = Array.from({ length: 7 }, (_, i) => {
    const d = dayStr(addDays(now, i - 6));
    return { key: d, value: byDay.get(d) ?? 0 };
  });

  // Haftalar dushanbadan boshlanadi; oxirgi 8 hafta
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  const weekly = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(monday, (i - 7) * 7);
    let v = 0;
    for (let k = 0; k < 7; k++) v += byDay.get(dayStr(addDays(start, k))) ?? 0;
    return { key: dayStr(start), value: v };
  });

  const monthly = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = dayStr(d).slice(0, 7);
    let v = 0;
    for (const [day, s] of byDay) if (day.startsWith(key)) v += s;
    return { key, value: v };
  });

  const yearlyRows = await scoped(branchId)
    .whereNot("status", "cancelled")
    .select(db.raw("substr(day, 1, 4) as y"))
    .sum({ s: "total" })
    .groupByRaw("substr(day, 1, 4)")
    .orderBy("y");
  const yearly = yearlyRows.map((r: any) => ({ key: String(r.y), value: num(r.s) }));

  // --- buyurtmalar holati (bugun) ---
  const statusRows = await scoped(branchId).where("day", today).select("status").count({ c: "*" }).groupBy("status");
  const st: Record<string, number> = {};
  for (const r of statusRows as any[]) st[r.status] = num(r.c);
  const statusToday = [
    { key: "ready", count: (st.ready ?? 0) + (st.completed ?? 0) },
    { key: "preparing", count: st.preparing ?? 0 },
    { key: "new", count: st.new ?? 0 },
    { key: "delivering", count: st.delivering ?? 0 },
    { key: "cancelled", count: st.cancelled ?? 0 },
  ];

  // --- filiallar bo'yicha tushum (bugun) ---
  const brRows = await db("orders")
    .where("day", today)
    .whereNot("status", "cancelled")
    .select("branch_id")
    .sum({ s: "total" })
    .groupBy("branch_id");
  const brMap = new Map<number, number>(brRows.map((r: any) => [Number(r.branch_id), num(r.s)]));
  const brTotal = [...brMap.values()].reduce((a, b) => a + b, 0);
  const branchRevenue = branches
    .map((b) => ({ id: b.id, name: b.name, value: brMap.get(b.id) ?? 0 }))
    .map((b) => ({ ...b, share: brTotal ? Math.round((b.value / brTotal) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  // --- so'nggi faollik ---
  const activity = (await db("activity_log").orderBy("created_at", "desc").limit(5)).map((a: any) => ({
    id: a.id, type: a.type, params: JSON.parse(a.params), at: a.created_at,
  }));

  // --- tizim holati ---
  let dbOnline = true;
  try {
    await db.raw("select 1");
  } catch {
    dbOnline = false;
  }
  const settings = Object.fromEntries((await db("settings").select()).map((s: any) => [s.key, s.value]));
  const integrations = num(
    (await db("integrations").where("is_active", true).count<{ c: number }[]>({ c: "*" }))[0].c,
  );

  const unread = num(
    (await db("notifications").where({ user_id: res.locals.user.id, is_read: false }).count<{ c: number }[]>({ c: "*" }))[0].c,
  );

  res.json({
    branches,
    stats: {
      branches: branches.length,
      staff,
      ordersToday: { value: ordersToday, change: pct(ordersToday, ordersYesterday) },
      revenueToday: { value: revToday, change: pct(revToday, revYesterday) },
      revenueMonth: { value: revMonth, change: pct(revMonth, revPrevMonth) },
    },
    revenue: { daily, weekly, monthly, yearly },
    statusToday,
    branchRevenue,
    activity,
    system: {
      server: true,
      database: dbOnline,
      lastBackupAt: settings.last_backup_at ?? null,
      integrations,
    },
    modules: MODULES.map((key) => ({ key, enabled: true })),
    support: { phone: settings.support_phone ?? "" },
    version: settings.app_version ?? "1.0.0",
    unreadNotifications: unread,
  });
});

adminRouter.get("/notifications", can("dashboard", "view"), async (_req, res) => {
  const rows = await db("notifications").where({ user_id: res.locals.user.id }).orderBy("created_at", "desc").limit(20);
  res.json({
    items: rows.map((n: any) => ({ id: n.id, type: n.type, params: JSON.parse(n.params), read: !!n.is_read, at: n.created_at })),
  });
});

adminRouter.post("/notifications/read", can("dashboard", "view"), async (_req, res) => {
  await db("notifications").where({ user_id: res.locals.user.id }).update({ is_read: true });
  res.json({ ok: true });
});
