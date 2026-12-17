import { request } from "./api";

export interface KOrder { id: number; status: "new" | "preparing" | "ready"; type: string; table: number | null; time: string; note: string | null; prep: number; elapsed: number; left: number; progress: number; late: boolean; items: { name: string; qty: number; image: string | null; dishId: number }[] }
export interface KDash {
  branch: { id: number; name: string }; cards: { total: number; preparing: number; ready: number; late: number; avg: number; efficiency: number };
  queue: KOrder[]; cooking: { name: string; image: string | null; qty: number; left: number }[]; stats: { avg: number; onTime: number; dishes: number; orders: number; late: number };
  low: { id: number; name: string; unit: string; qty: number; min: number }[]; messages: { id: number; author: string; role: string; text: string; at: string }[];
}
export interface KDish { id: number; code: string; name: string; image: string | null; category: string; prep: number; available: boolean; today: number; week: number; actual: number }
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const kitchenApi = {
  dashboard: () => request<KDash>("/kitchen/dashboard"),
  setStatus: (id: number, status: string) => request<{ ok: true }>(`/kitchen/orders/${id}`, send("PATCH", { status })),
  dishes: () => request<{ rows: KDish[] }>("/kitchen/dishes"),
  stop: (id: number, stopped: boolean) => request<{ ok: true }>(`/kitchen/dishes/${id}/stop`, send("PATCH", { stopped })),
  report: () => request<{ avg: number; onTime: number; dishes: number; orders: number; cancelled: number; hours: { hour: string; orders: number }[]; categories: { name: string; qty: number }[]; week: { day: string; dishes: number }[] }>("/kitchen/report"),
  message: (text: string) => request<{ ok: true }>("/kitchen/messages", send("POST", { text })),
};
