import { request } from "./api";

export interface CDish { id: number; name: string; price: number; image: string | null; categoryId: number; prep: number; description: string | null; tag?: "new" | "hit" | null }
export interface CHome { user: { name: string; phone: string | null }; bonus: number; address: string | null; categories: { id: number; name: string; icon: string }[]; popular: CDish[]; favorites: number[]; dishes: CDish[]; hero: { dish: string; price: number } }
export interface COrder { id: number; at: string; type: string; status: string; total: number; bonusUsed: number; bonusEarned: number; paid: boolean; delivery: { status: string; address: string } | null; items: { dishId: number; name: string; qty: number; price: number }[] }
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const customerApi = {
  home: () => request<CHome>("/customer/home"),
  fav: (id: number) => request<{ ok: true; favorite: boolean }>(`/customer/favorites/${id}`, send("POST")),
  otp: (phone: string) => request<{ ok: true; demoCode?: string }>("/customer/otp", send("POST", { phone })),
  order: (b: { phone?: string; code?: string; name?: string; type: "delivery" | "takeaway"; address?: string; pay: string; useBonus?: boolean; note?: string; items: { dishId: number; qty: number }[] }) => request<{ ok: true; id?: number }>("/customer/orders", send("POST", b)),
  orders: () => request<{ rows: COrder[] }>("/customer/orders"),
  addresses: () => request<{ rows: { id: number; label: string; address: string; is_default: number | boolean }[] }>("/customer/addresses"),
  addAddress: (b: { label: string; address: string; isDefault?: boolean }) => request<{ ok: true }>("/customer/addresses", send("POST", b)),
  delAddress: (id: number) => request<{ ok: true }>(`/customer/addresses/${id}`, send("DELETE")),
  bonus: () => request<{ balance: number; rate: number; rows: { id: number; at: string; total: number; earned: number; used: number }[] }>("/customer/bonus"),
  feedback: () => request<{ rows: { id: number; rating: number; text: string; created_at: string }[] }>("/customer/feedback"),
  sendFeedback: (b: { rating: number; text: string }) => request<{ ok: true }>("/customer/feedback", send("POST", b)),
};

/** Savat: brauzerda saqlanadi */
export type Cart = Record<number, number>;
const KEY = "customer.cart";
const subs = new Set<() => void>();
export const cartStore = {
  get(): Cart { try { const v = localStorage.getItem(KEY); return v ? JSON.parse(v) : {}; } catch { return {}; } },
  set(c: Cart) { localStorage.setItem(KEY, JSON.stringify(c)); subs.forEach((f) => f()); },
  sub(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
