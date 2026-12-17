export type Role =
  | "admin" | "manager" | "cashier" | "waiter"
  | "kitchen" | "storekeeper" | "courier" | "customer";

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token && !path.startsWith("/auth/login")) {
    // Seans tugagan (vaqt, admin yakunlagan yoki hisob bloklangan) -> kirish sahifasiga
    clearToken();
    const base = import.meta.env.BASE_URL;
    if (!location.pathname.startsWith(`${base}login`)) location.href = `${base}login?expired=1`;
  }
  if (!res.ok) throw new ApiError(res.status, data.error ?? "UNKNOWN");
  return data as T;
}

/** "Meni eslab qolish" belgilansa token localStorage'da, aks holda sessionStorage'da saqlanadi. */
export function getToken() {
  return localStorage.getItem("token") ?? sessionStorage.getItem("token");
}
export function saveToken(token: string, remember: boolean) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem("token", token);
}
export function clearToken() {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
}

export const api = {
  guest: () => request<{ token: string; user: User }>("/auth/guest", { method: "POST" }),
  login: (login: string, password: string, remember: boolean) =>
    request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password, remember }),
    }),
  me: () => request<{ user: User }>("/auth/me"),
  logout: () => request<{ ok: true }>("/auth/logout", { method: "POST" }),
};

// ===== Administrator API =====
export interface Branch {
  id: number;
  name: string;
  city: string;
  district: string | null;
  address: string;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  image: string | null;
  isMain: boolean;
  isActive: boolean;
  staff: number;
  revenueToday: number;
}

export interface Dashboard {
  branches: { id: number; name: string; city: string }[];
  stats: {
    branches: number;
    staff: number;
    ordersToday: { value: number; change: number };
    revenueToday: { value: number; change: number };
    revenueMonth: { value: number; change: number };
  };
  revenue: Record<"daily" | "weekly" | "monthly" | "yearly", { key: string; value: number }[]>;
  statusToday: { key: string; count: number }[];
  branchRevenue: { id: number; name: string; value: number; share: number }[];
  activity: { id: number; type: string; params: Record<string, string>; at: string }[];
  system: { server: boolean; database: boolean; lastBackupAt: string | null; integrations: number };
  modules: { key: string; enabled: boolean }[];
  support: { phone: string };
  version: string;
  unreadNotifications: number;
}

export interface Notification {
  id: number;
  type: string;
  params: Record<string, string>;
  read: boolean;
  at: string;
}

export type BranchInput = {
  name: string; city: string; district?: string | null; address: string; phone?: string | null;
  lat?: number | null; lng?: number | null; is_main?: boolean; is_active?: boolean; imageData?: string | null;
};

export const adminApi = {
  dashboard: (branch: string) => request<Dashboard>(`/admin/dashboard?branch=${branch}`),
  notifications: () => request<{ items: Notification[] }>("/admin/notifications"),
  readNotifications: () => request<{ ok: true }>("/admin/notifications/read", { method: "POST" }),
  branches: (q = "", status = "all") =>
    request<{ items: Branch[] }>(`/admin/branches?q=${encodeURIComponent(q)}&status=${status}`),
  createBranch: (b: BranchInput) => request<{ id: number }>("/admin/branches", { method: "POST", body: JSON.stringify(b) }),
  updateBranch: (id: number, b: Partial<BranchInput>) =>
    request<{ ok: true }>(`/admin/branches/${id}`, { method: "PUT", body: JSON.stringify(b) }),
  deleteBranch: (id: number) => request<{ ok: true }>(`/admin/branches/${id}`, { method: "DELETE" }),
};

export type UserStatus = "active" | "blocked" | "inactive";
export interface StaffUser {
  id: number; username: string; fullName: string; phone: string | null; email: string | null;
  role: string; roleName: string; roleIcon: string; branchId: number | null; branchName: string | null;
  status: UserStatus; hiredAt: string | null; workStart: string | null; workEnd: string | null; rating: number | null;
}
export interface UsersList {
  items: StaffUser[]; total: number; page: number; limit: number;
  stats: { total: number; active: number; blocked: number; inactive: number; roles: number; permissions: number };
}
export interface StaffInput {
  fullName?: string; username?: string; phone?: string | null; email?: string | null; role?: string;
  branchId?: number | null; status?: UserStatus; hiredAt?: string | null; workStart?: string | null; workEnd?: string | null; password?: string;
}
export interface RoleInfo {
  id: number; code: string; name: string; description: string; icon: string; isSystem: boolean; isActive: boolean; locked: boolean;
  users: number; flags: Record<string, boolean>; permissions: string[]; createdAt: string; updatedAt: string;
}
export interface RolesData {
  modules: string[]; actions: string[]; flags: string[]; roles: RoleInfo[];
  stats: { roles: number; users: number; permissions: number; active: number; system: number; custom: number };
}
export interface LogItem { id: number; type: string; params: Record<string, string>; at: string; actor: string | null }

export const usersApi = {
  list: (p: { q?: string; role?: string; branch?: string; page?: number; limit?: number }) =>
    request<UsersList>(`/admin/users?${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v ?? "")]))}`),
  get: (id: number) => request<{ user: StaffUser; permissions: { module: string; action: string }[]; stats30: { orders: number; sales: number; rating: number | null } }>(`/admin/users/${id}`),
  activity: () => request<{ items: LogItem[] }>("/admin/users/activity"),
  create: (b: StaffInput) => request<{ id: number }>("/admin/users", { method: "POST", body: JSON.stringify(b) }),
  update: (id: number, b: StaffInput) => request<{ ok: true }>(`/admin/users/${id}`, { method: "PUT", body: JSON.stringify(b) }),
  remove: (id: number) => request<{ ok: true }>(`/admin/users/${id}`, { method: "DELETE" }),
};

export const rolesApi = {
  list: () => request<RolesData>("/admin/roles"),
  users: (id: number) => request<{ items: { id: number; fullName: string; phone: string | null; status: UserStatus; branch: string | null }[] }>(`/admin/roles/${id}/users`),
  activity: (id: number) => request<{ items: LogItem[] }>(`/admin/roles/${id}/activity`),
  create: (b: { name: string; description?: string; copyFrom?: number | null }) => request<{ id: number }>("/admin/roles", { method: "POST", body: JSON.stringify(b) }),
  update: (id: number, b: { name?: string; description?: string; isActive?: boolean; permissions?: string[]; flags?: Record<string, boolean> }) =>
    request<{ ok: true }>(`/admin/roles/${id}`, { method: "PUT", body: JSON.stringify(b) }),
  reset: (id: number) => request<{ ok: true }>(`/admin/roles/${id}/reset`, { method: "POST" }),
  remove: (id: number) => request<{ ok: true }>(`/admin/roles/${id}`, { method: "DELETE" }),
};

// ===== Xavfsizlik =====
export interface SecuritySettings {
  minLength: number; complexity: boolean; expiryDays: number; historyCount: number;
  recovery: { email: boolean; sms: boolean; qr: boolean };
  twoFactor: boolean; monitoring: boolean; blockSuspicious: boolean; maxAttempts: number;
  ipRestriction: boolean; allowedIps: string[]; autoLogoutMinutes: number;
}
export interface SecurityData {
  stats: { status: "ok" | "warning"; activeSessions: number; todayLogins: number; blocked: number; lastBackupAt: string | null };
  settings: SecuritySettings;
  sessions: { id: string; user: string; ip: string | null; device: string | null; createdAt: string; lastSeenAt: string; active: boolean; current: boolean }[];
  logins: { id: number; user: string; ip: string | null; at: string; ok: boolean }[];
  blocked: { id: number; name: string; reason: string; at: string | null }[];
  tips: { key: string; ok: boolean }[];
  checkedAt: string;
}
export const securityApi = {
  get: () => request<SecurityData>("/admin/security"),
  save: (s: Partial<SecuritySettings>) => request<{ settings: SecuritySettings }>("/admin/security", { method: "PUT", body: JSON.stringify(s) }),
  revoke: (id: string) => request<{ ok: true }>(`/admin/security/sessions/${id}`, { method: "DELETE" }),
  revokeAll: () => request<{ ok: true; count: number }>("/admin/security/sessions/revoke-all", { method: "POST" }),
  unblock: (userId: number) => request<{ ok: true }>(`/admin/security/unblock/${userId}`, { method: "POST" }),
};

// ===== Tizim sozlamalari =====
export type Lang3 = "uz" | "ru" | "en";
export interface Printer { id: string; name: string; kind: "receipt" | "kitchen" | "bar"; connection: "usb" | "network" | "bluetooth"; address: string; branchId: number | null; active: boolean }
export interface GeneralSettings {
  systemName: string; restaurantName: string; logo: string | null; language: Lang3; languages: Lang3[]; timezone: string;
  dateFormat: "DD.MM.YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY"; timeFormat: "24h" | "12h"; currency: "UZS" | "USD" | "RUB"; currencySymbol: string;
  pricePrecision: number; vatEnabled: boolean; vatRate: number; openTime: string; closeTime: string; workDays: number[]; workOnHolidays: boolean;
  dineIn: boolean; delivery: boolean; takeaway: boolean; preorder: boolean; orderNumberFormat: "#0001" | "#A-0001" | "#YYMMDD-001"; minOrderAmount: number;
  soundNotifications: boolean; lateOrderReminder: boolean; customerNotify: boolean; autoBackup: boolean; backupFrequency: "hourly" | "daily" | "weekly" | "monthly";
  lateMinutes: number; notifyNewOrder: boolean; notifyLowStock: boolean;
  payments: { cash: boolean; card: boolean; click: boolean; payme: boolean; uzum: boolean; split: boolean; tips: boolean; requireShift: boolean; serviceFee: number };
  receipt: { showLogo: boolean; showAddress: boolean; showWaiter: boolean; showTable: boolean; showBarcode: boolean; footer: string; paperWidth: 58 | 80; copies: number };
  printers: Printer[];
}
export interface SystemInfo {
  version: string; node: string; db: string; dbSize: number | null; startedAt: string; uptimeSec: number; timezone: string; memoryMb: number;
  tables: Record<string, number>;
}
export const settingsApi = {
  get: () => request<{ general: GeneralSettings; mainBranch: { city: string; district: string | null; address: string; phone: string | null } | null }>("/admin/settings"),
  save: (g: GeneralSettings) => request<{ general: GeneralSettings }>("/admin/settings", { method: "PUT", body: JSON.stringify(g) }),
  reset: () => request<{ general: GeneralSettings }>("/admin/settings/reset", { method: "POST" }),
  uploadLogo: (imageData: string) => request<{ logo: string }>("/admin/settings/logo", { method: "POST", body: JSON.stringify({ imageData }) }),
  deleteLogo: () => request<{ logo: null }>("/admin/settings/logo", { method: "DELETE" }),
  system: () => request<SystemInfo>("/admin/settings/system"),
};

// ===== Tizim jurnali =====
export interface LogRow {
  id: number; at: string; type: string; module: string; action: string; level: "info" | "warning" | "critical"; ip: string | null; device: string | null;
  params: Record<string, string>; details: { before?: unknown; after?: unknown } | null; user: { id: number; name: string; role: string } | null;
}
export interface LogsData {
  items: LogRow[]; total: number; page: number; limit: number;
  stats: { all: number; logins: number; changes: number; deletes: number; settings: number; security: number; other: number };
  alerts: LogRow[]; users: { id: number; name: string }[];
}
const qs = (p: Record<string, string | number | undefined>) => new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
export const logsApi = {
  list: (p: Record<string, string | number | undefined>) => request<LogsData>(`/admin/logs?${qs(p)}`),
  clear: (olderThanDays: number) => request<{ ok: true; count: number }>("/admin/logs/clear", { method: "POST", body: JSON.stringify({ olderThanDays }) }),
  /** CSV faylni token bilan yuklab olish */
  async download(p: Record<string, string | number | undefined>) {
    const res = await fetch(`/api/admin/logs/export?${qs(p)}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new ApiError(res.status, "EXPORT_FAILED");
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: (res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1]) ?? "log.csv" });
    a.click();
    URL.revokeObjectURL(url);
  },
};

// ===== Zaxira nusxa =====
export type BackupPart = "db" | "files" | "settings" | "logs";
export interface BackupItem { id: number; type: "auto" | "manual"; status: "ok" | "failed" | "running"; size: number; file: string | null; storage: string; parts: BackupPart[]; startedAt: string; finishedAt: string | null; error: string | null; user: string | null }
export interface BackupConfig { enabled: boolean; frequency: "hourly" | "daily" | "weekly" | "monthly"; time: string; retentionDays: number; parts: BackupPart[]; cloud: boolean }
export interface BackupData {
  stats: { last: { id: number; created_at: string; size: number } | null; auto: boolean; frequency: string; count: number; totalSize: number };
  items: BackupItem[]; config: BackupConfig; disk: { total: number; free: number } | null;
  contents: Record<"dishes" | "orders" | "customers" | "staff" | "products" | "logs", number | null>;
}
async function downloadFile(url: string) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new ApiError(res.status, "DOWNLOAD_FAILED");
  const href = URL.createObjectURL(await res.blob());
  const name = res.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? "backup.json.gz";
  Object.assign(document.createElement("a"), { href, download: name }).click();
  URL.revokeObjectURL(href);
}
export const backupApi = {
  get: () => request<BackupData>("/admin/backup"),
  create: () => request<{ ok: true; size: number }>("/admin/backup", { method: "POST" }),
  saveConfig: (c: BackupConfig) => request<{ ok: true }>("/admin/backup/config", { method: "PUT", body: JSON.stringify(c) }),
  restore: (id: number) => request<{ ok: true }>(`/admin/backup/${id}/restore`, { method: "POST" }),
  remove: (id: number) => request<{ ok: true }>(`/admin/backup/${id}`, { method: "DELETE" }),
  download: (id: number) => downloadFile(`/api/admin/backup/${id}/download`),
  async restoreUpload(file: File) {
    const res = await fetch("/api/admin/backup/restore-upload", { method: "POST", headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/octet-stream" }, body: file });
    if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => ({}))).error ?? "RESTORE_FAILED");
  },
};

// ===== Menyu va kataloglar =====
export interface Dish {
  id: number; code: string; name: string; subtitle: string | null; categoryId: number; category: string; categoryIcon: string; categoryColor: string;
  price: number; cost: number; margin: number; image: string | null; unit: string; prepMinutes: number | null; calories: number | null; description: string | null;
  isActive: boolean; available: boolean; delivery: boolean; dineIn: boolean; mobile: boolean; tempDisabled: boolean; seasonal: boolean;
}
export interface Category { id: number; name: string; icon: string; color: string; sort: number; isActive: boolean; dishes: number }
export interface CatalogData { stats: { dishes: number; categories: number; recipes: number; combos: number; promos: number; active: number }; dishes: Dish[]; categories: Category[] }
export interface RecipeLine { productId: number; name: string; unit: string; qty: number; cost: number }
export interface DishDetail { dish: Dish; recipe: RecipeLine[]; modifiers: number[]; branches: number[] }
export interface CatalogRefs {
  products: { id: number; name: string; unit: string; cost: number }[];
  modifiers: { id: number; name: string; group: string; price: number; isActive: boolean }[];
  combos: { id: number; name: string; price: number; items: { dishId: number; qty: number }[]; isActive: boolean }[];
  promos: { id: number; title: string; discount: number; categoryId: number | null; starts: string; ends: string; isActive: boolean }[];
  dishes: { id: number; name: string; price: number; cost: number }[];
}
export type DishInput = Omit<Dish, "id" | "category" | "categoryIcon" | "categoryColor" | "cost" | "margin" | "image"> & {
  recipe: { productId: number; qty: number }[]; modifiers: number[]; branches: number[]; imageData?: string | null;
};
export const catalogApi = {
  list: (p: Record<string, string | number | undefined>) => request<CatalogData>(`/admin/catalog?${qs(p)}`),
  dish: (id: number) => request<DishDetail>(`/admin/catalog/dishes/${id}`),
  refs: () => request<CatalogRefs>("/admin/catalog/refs"),
  saveDish: (id: number | null, d: DishInput) => request<{ ok: true; id: number }>(id ? `/admin/catalog/dishes/${id}` : "/admin/catalog/dishes", { method: id ? "PUT" : "POST", body: JSON.stringify(d) }),
  deleteDish: (id: number) => request<{ ok: true }>(`/admin/catalog/dishes/${id}`, { method: "DELETE" }),
  copyDish: (id: number) => request<{ ok: true; id: number }>(`/admin/catalog/dishes/${id}/copy`, { method: "POST" }),
  save: (kind: "categories" | "modifiers" | "combos" | "promos", id: number | null, body: unknown) =>
    request<{ ok: true }>(`/admin/catalog/${kind}${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  remove: (kind: "categories" | "modifiers" | "combos" | "promos", id: number) => request<{ ok: true }>(`/admin/catalog/${kind}/${id}`, { method: "DELETE" }),
};

// ===== Integratsiyalar =====
export interface IntegrationField { key: string; type: "text" | "secret" | "number" | "bool" | "select"; options?: string[]; required?: boolean }
export interface Integration { code: string; name: string; group: string; enabled: boolean; connected: boolean; demo: boolean; connectedAt: string | null; fields: IntegrationField[]; values: Record<string, string | number | boolean> }
export interface IntegrationsData {
  items: Integration[];
  stats: { connected: number; available: number; active: number; lastAt: string | null; payments: boolean; messaging: boolean; errors: number };
  api: { keyPrefix: string | null; createdAt: string | null; webhook: string };
}
export const integrationsApi = {
  list: () => request<IntegrationsData>("/admin/integrations"),
  save: (code: string, body: { enabled?: boolean; values?: Record<string, unknown> }) => request<{ ok: true }>(`/admin/integrations/${code}`, { method: "PUT", body: JSON.stringify(body) }),
  test: (code: string) => request<{ ok: boolean; demo?: boolean; info?: string; error?: string; fields?: string[] }>(`/admin/integrations/${code}/test`, { method: "POST" }),
  newKey: () => request<{ key: string }>("/admin/integrations/api-key", { method: "POST" }),
  webhook: (url: string) => request<{ ok: true }>("/admin/integrations/webhook/url", { method: "PUT", body: JSON.stringify({ url }) }),
};

// ===== Litsenziya =====
export type PlanId = "starter" | "standard" | "professional" | "enterprise";
export interface LicenseData {
  plans: { id: PlanId; monthly: number; yearly: number; branches: number | null; users: number | null }[];
  license: { key: string; plan: PlanId; starts: string; ends: string; daysLeft: number; active: boolean } | null;
  usage: { branches: number; users: number };
  payments: { id: number; invoice: string; day: string; plan: PlanId; months: number; amount: number; status: "paid" | "pending"; method: string | null }[];
}
export const licenseApi = {
  get: () => request<LicenseData>("/admin/license"),
  choose: (plan: PlanId, period: "monthly" | "yearly") => request<{ ok: true }>("/admin/license/plan", { method: "POST", body: JSON.stringify({ plan, period }) }),
  activate: (key: string) => request<{ ok: true; plan: PlanId; ends: string }>("/admin/license/activate", { method: "POST", body: JSON.stringify({ key }) }),
};
