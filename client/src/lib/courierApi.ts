import { request } from "./api";

export interface CDel { id: number; orderId: number; status: "new" | "accepted" | "on_way" | "delivered" | "cancelled"; time: string; at: string; deliveredAt: string | null; customer: string; phone: string; address: string; distance: number; pay: "card" | "cash"; total: number; fee: number; rating: number | null; comment: string | null; image: string | null; items: string }
export interface CDash {
  branch: { id: number; name: string }; cards: { total: number; delivered: number; active: number; cancelled: number; income: number; rating: number };
  mine: CDel[]; fresh: CDel[]; stats: { count: number; delivered: number; km: number; avg: number; income: number };
}
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const courierApi = {
  dashboard: () => request<CDash>("/courier/dashboard"),
  accept: (id: number) => request<{ ok: true }>(`/courier/${id}/accept`, send("POST")),
  status: (id: number, status: "on_way" | "delivered" | "cancelled") => request<{ ok: true }>(`/courier/${id}`, send("PATCH", { status })),
  history: (page: number) => request<{ total: number; page: number; limit: number; rows: CDel[] }>(`/courier/history?page=${page}`),
  earnings: () => request<{ days: { day: string; count: number; income: number; km: number }[]; total: number; count: number; km: number; fee: number }>("/courier/earnings"),
  reviews: () => request<{ rows: CDel[]; dist: { rating: number; count: number }[] }>("/courier/reviews"),
  messages: () => request<{ rows: { id: number; author: string; role: string; text: string; at: string }[] }>("/courier/messages"),
  message: (text: string) => request<{ ok: true }>("/courier/messages", send("POST", { text })),
};
