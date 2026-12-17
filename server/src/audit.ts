import type { Request } from "express";
import { db } from "./db.js";
import { dateTimeStr } from "./time.js";

export type Level = "info" | "warning" | "critical";

/** Hodisa turi -> modul, amal va muhimlik darajasi */
export const META: Record<string, { module: string; action: string; level?: Level }> = {
  login: { module: "auth", action: "login" },
  logout: { module: "auth", action: "logout" },
  login_failed: { module: "auth", action: "login", level: "warning" },
  account_locked: { module: "auth", action: "block", level: "critical" },
  branch_created: { module: "branches", action: "create" },
  branch_updated: { module: "branches", action: "edit" },
  branch_deleted: { module: "branches", action: "delete", level: "warning" },
  user_created: { module: "staff", action: "create" },
  user_updated: { module: "staff", action: "edit" },
  user_deleted: { module: "staff", action: "delete", level: "warning" },
  password_changed: { module: "staff", action: "edit", level: "warning" },
  role_created: { module: "roles", action: "create" },
  role_updated: { module: "roles", action: "edit", level: "warning" },
  role_reset: { module: "roles", action: "edit", level: "warning" },
  role_deleted: { module: "roles", action: "delete", level: "warning" },
  settings_updated: { module: "settings", action: "configure" },
  settings_reset: { module: "settings", action: "configure", level: "warning" },
  security_updated: { module: "security", action: "configure", level: "warning" },
  session_revoked: { module: "security", action: "delete", level: "warning" },
  sessions_revoked_all: { module: "security", action: "delete", level: "critical" },
  account_unlocked: { module: "security", action: "edit", level: "warning" },
  backup_created: { module: "backup", action: "create" },
  backup_restored: { module: "backup", action: "configure", level: "critical" },
  backup_deleted: { module: "backup", action: "delete", level: "warning" },
  backup_settings: { module: "backup", action: "configure" },
  logs_cleared: { module: "logs", action: "delete", level: "critical" },
  menu_updated: { module: "catalog", action: "edit" },
  dish_created: { module: "catalog", action: "create" },
  dish_updated: { module: "catalog", action: "edit" },
  dish_deleted: { module: "catalog", action: "delete", level: "warning" },
  category_created: { module: "catalog", action: "create" },
  category_updated: { module: "catalog", action: "edit" },
  category_deleted: { module: "catalog", action: "delete", level: "warning" },
  recipe_updated: { module: "catalog", action: "edit" },
  integration_updated: { module: "integrations", action: "configure", level: "warning" },
  api_key_regenerated: { module: "integrations", action: "configure", level: "critical" },
  license_activated: { module: "license", action: "configure", level: "warning" },
  plan_changed: { module: "license", action: "configure", level: "warning" },
  order_created: { module: "orders", action: "create" },
  order_status: { module: "orders", action: "edit" },
  reservation_created: { module: "tables", action: "create" },
  stock_in: { module: "stock", action: "create" },
  stock_writeoff: { module: "stock", action: "edit", level: "warning" },
  report_exported: { module: "reports", action: "export" },
  order_refunded: { module: "orders", action: "edit", level: "warning" },
  shift_opened: { module: "orders", action: "create" },
  shift_closed: { module: "orders", action: "edit" },
  order_deleted: { module: "orders", action: "delete", level: "warning" },
  payment_received: { module: "orders", action: "create" },
  new_device_login: { module: "auth", action: "login", level: "warning" },
  promo_created: { module: "catalog", action: "create" },
};

export const metaOf = (type: string) => META[type] ?? { module: "system", action: "other" as string, level: undefined as Level | undefined };

/** User-Agent dan qisqa qurilma nomi: "Chrome · Windows" */
export function deviceOf(ua = "") {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : ua ? "Boshqa" : "—";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

export const ipOf = (req: Request) => (req.ip ?? "").replace(/^::ffff:/, "") || "—";

/** Audit jurnaliga yozuv: kim, qachon, qayerdan (IP, qurilma), qaysi modulda nima qildi */
export async function audit(req: Request, userId: number | null, type: string, params: object = {}, details?: object) {
  const m = metaOf(type);
  await db("activity_log").insert({
    user_id: userId,
    type,
    params: JSON.stringify(params),
    module: m.module,
    action: m.action,
    level: m.level ?? "info",
    ip: ipOf(req),
    device: deviceOf(req.get("user-agent") ?? ""),
    details: details ? JSON.stringify(details) : null,
    created_at: dateTimeStr(new Date()),
  });
}
