import { ApiError, getToken, request } from "./api";

const q = (p: Record<string, string | number | undefined | null>) =>
  new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => [k, String(v)])).toString();

export type Change = { value: number; change: number };
export type OrderStatus = "new" | "preparing" | "ready" | "delivering" | "completed" | "cancelled";
export type OrderType = "dine_in" | "takeaway" | "delivery";
export interface TableInfo { id: number; number: number; hall: string; seats: number; status: "free" | "busy" | "reserved"; minutes: number; reservedFor: string | null }

export interface ManagerDashboard {
  day: string;
  branch: { id: number; name: string };
  cards: Record<"sales" | "orders" | "guests" | "avg" | "profit" | "margin", Change>;
  series: { hour: string; sales: number; orders: number; guests: number; profit: number }[];
  categories: { name: string; value: number; share: number }[];
  recent: { id: number; time: string; table: number | null; type: OrderType; total: number; status: OrderStatus; items: string }[];
  tables: TableInfo[];
  staff: { id: number; name: string; position: string; orders: number; sales: number }[];
  month: Record<"sales" | "profit" | "margin" | "guests", Change>;
  stock: { id: number; name: string; unit: string; qty: number; min: number }[];
  tasks: { id: number; title: string; done: boolean; priority: string }[];
  badges: { orders: number; notifications: number };
}
export interface Summary {
  from: string; to: string; cards: ManagerDashboard["cards"];
  daily: { day: string; orders: number; sales: number; profit: number }[];
  types: { type: OrderType; orders: number; sales: number }[];
  categories: { name: string; value: number }[];
  dishes: { name: string; qty: number; sales: number; profit: number }[];
  hours: { hour: string; orders: number }[];
}
export interface OrderRow { id: number; time: string; type: OrderType; table: number | null; guests: number | null; total: number; status: OrderStatus; staff: string | null; items: { name: string; qty: number; price: number }[] }
export interface OrdersData { day: string; total: number; page: number; limit: number; counts: Partial<Record<OrderStatus, number>>; rows: OrderRow[] }
export interface Reservation { id: number; name: string; phone: string | null; guests: number; at: string; status: "booked" | "seated" | "cancelled"; table: number | null; tableId: number | null }
export interface StockItem { id: number; name: string; unit: string; cost: number; qty: number; min: number; value: number; perDay: number }
export interface StockData { items: StockItem[]; moves: { id: number; type: "in" | "out" | "writeoff"; name: string; unit: string; qty: number; cost: number; note: string | null; user: string | null; at: string }[]; stats: { products: number; low: number; value: number; out: number } }
export interface StaffRow { id: number; name: string; phone: string | null; role: string; position: string; status: string; rating: number | null; shift: string | null; today: { orders: number; sales: number }; month: { orders: number; sales: number }; lastLogin: string | null }
export interface CustomersData { total: number; page: number; limit: number; stats: { customers: number; active: number; avg: number; ltv: number }; rows: { id: number; name: string; phone: string | null; orders: number; sales: number; last: string; segment: "vip" | "regular" | "new" }[] }
export interface FinanceData { months: { month: string; orders: number; sales: number; cost: number; gross: number; opex: number; net: number }[]; current: { sales: number; cost: number; gross: number; opex: number; net: number }; expenses: { key: string; value: number }[] }
export interface ShiftsData { days: string[]; rows: { id: number; name: string; role: string; position: string; shifts: Record<string, string> }[] }
export interface Task { id: number; title: string; due: string; done: boolean; priority: "low" | "normal" | "high"; assignee: string | null; assigneeId: number | null }
export interface MNotification { kind: string; level: "info" | "warning" | "critical"; params: Record<string, string | number>; at: string }

const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const managerApi = {
  dashboard: (day?: string) => request<ManagerDashboard>(`/manager/dashboard?${q({ day })}`),
  summary: (from?: string, to?: string) => request<Summary>(`/manager/summary?${q({ from, to })}`),
  orders: (p: { day?: string; status?: string; type?: string; q?: string; page?: number }) => request<OrdersData>(`/manager/orders?${q(p)}`),
  setOrderStatus: (id: number, status: OrderStatus) => request<{ ok: true }>(`/manager/orders/${id}/status`, send("PATCH", { status })),
  createOrder: (b: { type: OrderType; table: number | null; guests: number; note?: string; items: { dishId: number; qty: number }[] }) => request<{ ok: true; id: number }>("/manager/orders", send("POST", b)),
  tables: (day?: string) => request<{ tables: TableInfo[]; reservations: Reservation[] }>(`/manager/tables?${q({ day })}`),
  addTable: (b: { number: number; hall: string; seats: number }) => request<{ ok: true }>("/manager/tables", send("POST", b)),
  updateTable: (id: number, b: Record<string, unknown>) => request<{ ok: true }>(`/manager/tables/${id}`, send("PATCH", b)),
  deleteTable: (id: number) => request<{ ok: true }>(`/manager/tables/${id}`, send("DELETE")),
  addReservation: (b: { name: string; phone?: string; guests: number; at: string; tableId: number | null }) => request<{ ok: true }>("/manager/reservations", send("POST", b)),
  setReservation: (id: number, status: Reservation["status"]) => request<{ ok: true }>(`/manager/reservations/${id}`, send("PATCH", { status })),
  stock: () => request<StockData>("/manager/stock"),
  stockMove: (b: { productId: number; type: "in" | "writeoff"; qty: number; cost?: number; note?: string }) => request<{ ok: true }>("/manager/stock/move", send("POST", b)),
  setMin: (productId: number, min: number) => request<{ ok: true }>(`/manager/stock/${productId}`, send("PATCH", { min })),
  staff: () => request<{ rows: StaffRow[] }>("/manager/staff"),
  customers: (p: { q?: string; page?: number; sort?: string }) => request<CustomersData>(`/manager/customers?${q(p)}`),
  finance: () => request<FinanceData>("/manager/finance"),
  shifts: (day?: string) => request<ShiftsData>(`/manager/shifts?${q({ day })}`),
  setShift: (b: { userId: number; day: string; start: string | null; end: string | null }) => request<{ ok: true }>("/manager/shifts", send("PUT", b)),
  tasks: () => request<{ rows: Task[]; staff: { id: number; name: string }[] }>("/manager/tasks"),
  addTask: (b: { title: string; due: string; priority: Task["priority"]; assigneeId: number | null }) => request<{ ok: true }>("/manager/tasks", send("POST", b)),
  updateTask: (id: number, b: Partial<{ done: boolean; title: string; due: string; priority: Task["priority"]; assigneeId: number | null }>) => request<{ ok: true }>(`/manager/tasks/${id}`, send("PATCH", b)),
  deleteTask: (id: number) => request<{ ok: true }>(`/manager/tasks/${id}`, send("DELETE")),
  notifications: () => request<{ rows: MNotification[] }>("/manager/notifications"),
  async report(kind: string, from: string, to: string) {
    if (import.meta.env.VITE_DEMO) throw new ApiError(400, "DEMO");
    const res = await fetch(`/api/manager/reports/${kind}?${q({ from, to })}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new ApiError(res.status, "EXPORT_FAILED");
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement("a"), { href: url, download: res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ?? `${kind}.csv` }).click();
    URL.revokeObjectURL(url);
  },
};
