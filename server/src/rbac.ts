import { Request, Response, NextFunction } from "express";
import { db, UserRow } from "./db.js";

/** Ruxsatlar matritsasi: modul × amal */
export const MODULES = [
  "dashboard", "branches", "orders", "tables", "catalog", "stock", "staff", "crm",
  "statistics", "reports", "integrations", "roles", "settings", "security", "logs", "backup", "license",
] as const;
export const ACTIONS = ["view", "create", "edit", "delete", "configure"] as const;
export type Module = (typeof MODULES)[number];
export type Action = (typeof ACTIONS)[number];

export const FLAGS = ["own_branch_only", "view_finance", "export_reports", "access_settings", "manage_roles"] as const;
export type Flag = (typeof FLAGS)[number];

type Perms = Partial<Record<Module, Action[]>>;
const ALL: Perms = Object.fromEntries(MODULES.map((m) => [m, [...ACTIONS]]));
const V: Action[] = ["view"];
const VCE: Action[] = ["view", "create", "edit"];

/** Tizim rollarining standart ruxsatlari ("Ruxsatlarni tiklash" shu holatga qaytaradi) */
export const SYSTEM_ROLES: {
  code: string; name: string; description: string; icon: string; perms: Perms; flags: Flag[];
}[] = [
  { code: "admin", name: "Administrator", description: "Tizimni to‘liq boshqarish", icon: "crown", perms: ALL, flags: [...FLAGS] },
  {
    code: "manager", name: "Menejer", description: "Restoran faoliyatini nazorat qilish, hisobotlar va xodimlar ishini boshqarish.", icon: "chart",
    perms: { dashboard: V, orders: VCE, tables: ["view", "create", "edit", "delete"], catalog: VCE, stock: ["view", "edit"], staff: VCE, crm: VCE, statistics: V, reports: V },
    flags: ["own_branch_only", "view_finance", "export_reports"],
  },
  { code: "cashier", name: "Kassir", description: "To‘lovlar va kassa operatsiyalari", icon: "calculator",
    perms: { dashboard: V, orders: VCE, tables: V, catalog: V, crm: ["view", "create"] }, flags: ["own_branch_only"] },
  { code: "waiter", name: "Ofitsiant", description: "Stollar va buyurtmalar bilan ishlash", icon: "bell",
    perms: { orders: ["view", "create"], tables: ["view", "edit"], catalog: V }, flags: ["own_branch_only"] },
  { code: "kitchen", name: "Oshpaz (Oshxona)", description: "Taomlarni tayyorlash va nazorat", icon: "chef",
    perms: { orders: ["view", "edit"], catalog: V, stock: V }, flags: ["own_branch_only"] },
  { code: "storekeeper", name: "Omborchi", description: "Mahsulotlar va zaxirani boshqarish", icon: "box",
    perms: { stock: ["view", "create", "edit", "delete"], catalog: V, reports: V }, flags: ["own_branch_only"] },
  { code: "courier", name: "Kuryer", description: "Buyurtmalarni yetkazib berish", icon: "bike",
    perms: { orders: ["view", "edit"] }, flags: ["own_branch_only"] },
  { code: "customer", name: "Mijoz (Ilova)", description: "Menyu ko‘rish va buyurtma berish", icon: "users",
    perms: { catalog: V, orders: ["view", "create"] }, flags: [] },
];

export async function permissionsOf(roleCode: string) {
  const role = await db("roles").where({ code: roleCode, is_active: true }).first();
  if (!role) return { role: null, set: new Set<string>() };
  const rows = await db("role_permissions").where({ role_id: role.id });
  return { role, set: new Set(rows.map((r: any) => `${r.module}.${r.action}`)) };
}

/** Backend'da haqiqiy tekshiruv: foydalanuvchi rolida shu ruxsat bo'lmasa 403 */
export function can(module: Module, action: Action) {
  return async (_req: Request, res: Response, next: NextFunction) => {
    const user = await db<UserRow>("users").where({ id: res.locals.userId }).first();
    if (!user || user.status !== "active") return res.status(401).json({ error: "UNAUTHORIZED" });
    const { role, set } = await permissionsOf(user.role);
    if (!role || !set.has(`${module}.${action}`)) return res.status(403).json({ error: "FORBIDDEN", need: `${module}.${action}` });
    res.locals.user = user;
    res.locals.role = role;
    next();
  };
}

/** Rol tezkor sozlamasi (masalan, manage_roles) talab qilinadi */
export function needFlag(flag: Flag) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!res.locals.role?.[flag]) return res.status(403).json({ error: "FORBIDDEN", need: flag });
    next();
  };
}
