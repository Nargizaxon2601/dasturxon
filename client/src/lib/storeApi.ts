import { request } from "./api";

export interface SItem { id: number; code: string; name: string; unit: string; cost: number; category: string; qty: number; min: number; value: number; perDay: number; daysLeft: number | null }
export interface SMove { id: number; type: "in" | "out" | "writeoff" | "sale"; productId: number; name: string; unit: string; qty: number; cost: number; note: string | null; user: string | null; at: string }
export interface SPO { id: number; supplierId: number; supplier: string; status: "pending" | "approved" | "in_progress" | "received" | "cancelled"; items: { productId: number; name: string; qty: number; price: number }[]; count: number; total: number; expected: string; createdAt: string; receivedAt: string | null }
export interface SSupplier { id: number; name: string; contact: string | null; phone: string | null; category: string | null; rating: number; active: boolean; orders: number; total: number }
export interface SDash {
  branch: { id: number; name: string }; cards: { products: number; value: number; inToday: number; outToday: number; orders: number; low: number };
  items: SItem[]; categories: { name: string; value: number; share: number }[]; moves: SMove[]; orders: SPO[]; alerts: (SItem & { kind: "low" | "soon" })[];
}
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const storeApi = {
  dashboard: () => request<SDash>("/store/dashboard"),
  moves: (type: string, page: number) => request<{ total: number; page: number; limit: number; rows: SMove[] }>(`/store/moves?type=${type}&page=${page}`),
  move: (b: { productId: number; type: "in" | "out" | "writeoff"; qty: number; cost?: number; note?: string }) => request<{ ok: true }>("/store/move", send("POST", b)),
  setMin: (id: number, min: number) => request<{ ok: true }>(`/store/stock/${id}`, send("PATCH", { min })),
  inventories: () => request<{ rows: { id: number; user: string | null; at: string; diff: number; items: { name: string; unit: string; before: number; actual: number; diff: number }[] }[] }>("/store/inventories"),
  inventory: (items: { productId: number; actual: number }[]) => request<{ ok: true; lines: number; diff: number }>("/store/inventories", send("POST", { items })),
  suppliers: () => request<{ rows: SSupplier[] }>("/store/suppliers"),
  addSupplier: (b: { name: string; contact?: string; phone?: string; category?: string }) => request<{ ok: true }>("/store/suppliers", send("POST", b)),
  orders: () => request<{ rows: SPO[] }>("/store/orders"),
  addOrder: (b: { supplierId: number; expected: string; items: { productId: number; qty: number; price: number }[] }) => request<{ ok: true }>("/store/orders", send("POST", b)),
  setOrder: (id: number, status: string) => request<{ ok: true }>(`/store/orders/${id}`, send("PATCH", { status })),
  report: () => request<{ days: { day: string; in: number; out: number }[]; totalIn: number; totalOut: number; writeoff: number; top: { name: string; unit: string; qty: number; value: number }[] }>("/store/report"),
};
