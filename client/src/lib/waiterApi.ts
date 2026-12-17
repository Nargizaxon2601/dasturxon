import { request } from "./api";
import type { Receipt } from "./cashierApi";

export interface WTable { id: number; number: number; seats: number; hall: string; status: "free" | "busy" | "reserved"; minutes: number; reservedFor: string | null }
export interface WOrder { id: number; table: number; guests: number; status: string; createdAt: string; minutes: number; total: number; bill: boolean; items: { id: number; dishId: number; name: string; qty: number; price: number }[] }
export interface WDash {
  branch: { id: number; name: string }; cards: { tables: number; active: number; served: number; sales: number; rating: number; calls: number };
  tables: WTable[]; active: { id: number; table: number; total: number; time: string; status: string; bill: boolean }[];
  calls: { id: number; table: number; kind: "call" | "bill"; minutes: number }[]; stats: { served: number; total: number; avg: number; rating: number };
  reservations: { id: number; name: string; phone: string | null; guests: number; at: string; status: string; table: number | null }[];
}
export interface WMenu { categories: { id: number; name: string }[]; dishes: { id: number; name: string; price: number; image: string | null; categoryId: number; prep: number }[] }
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const waiterApi = {
  dashboard: () => request<WDash>("/waiter/dashboard"),
  table: (no: number) => request<{ order: WOrder | null }>(`/waiter/tables/${no}`),
  menu: () => request<WMenu>("/waiter/menu"),
  create: (table: number, guests: number, items: { dishId: number; qty: number }[]) => request<{ ok: true; id: number }>("/waiter/orders", send("POST", { type: "dine_in", table, guests, items })),
  setItems: (id: number, items: { dishId: number; qty: number }[]) => request<{ ok: true }>(`/waiter/orders/${id}/items`, send("PUT", { items })),
  bill: (id: number) => request<{ ok: true; receipt: Receipt }>(`/waiter/orders/${id}/bill`, send("POST")),
  receipt: (id: number) => request<Receipt>(`/waiter/orders/${id}/receipt`),
  served: (id: number) => request<{ ok: true }>(`/waiter/orders/${id}/served`, send("PATCH")),
  answer: (id: number) => request<{ ok: true }>(`/waiter/calls/${id}`, send("PATCH")),
  move: (from: number, to: number, merge?: boolean) => request<{ ok: true }>("/waiter/tables/move", send("POST", { from, to, merge })),
  setTable: (no: number, status: string, reservedFor?: string) => request<{ ok: true }>(`/waiter/tables/${no}`, send("PATCH", { status, reservedFor })),
  history: (page: number) => request<{ total: number; page: number; limit: number; rows: { id: number; at: string; table: number | null; guests: number | null; total: number; status: string; paid: boolean }[] }>(`/waiter/history?page=${page}`),
  messages: () => request<{ rows: { id: number; author: string; role: string; text: string; at: string }[] }>("/waiter/messages"),
  message: (text: string) => request<{ ok: true }>("/waiter/messages", send("POST", { text })),
  reserve: (b: { name: string; phone?: string; guests: number; at: string; table: number }) => request<{ ok: true }>("/waiter/reservations", send("POST", b)),
};
