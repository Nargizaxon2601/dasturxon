import { request } from "./api";

const q = (p: Record<string, string | number | undefined | null>) =>
  new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => [k, String(v)])).toString();
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export type PayMethod = "cash" | "click" | "payme" | "card";
export interface PosDish { id: number; code: string; name: string; subtitle: string | null; price: number; image: string | null; categoryId: number; available: boolean; badge: "popular" | "new" | null }
export interface PosData {
  branch: { id: number; name: string }; nextNo: number; shift: { id: number; openedAt: string; openingCash: number } | null;
  cards: { sales: number; orders: number; avg: number; discounts: number; bonus: number };
  categories: { id: number; name: string; icon: string; color: string }[]; promos: { id: number; title: string; discount: number; categoryId: number | null }[];
  tables: { id: number; number: number; hall: string; seats: number; status: string }[]; dishes: PosDish[];
}
export interface Receipt {
  id: number; type: string; status: string; table: number | null; guests: number | null; createdAt: string; paidAt: string | null; method: PayMethod | null; cashier: string | null;
  customer: { id: number; name: string; phone: string | null } | null; note: string | null; items: { name: string; qty: number; price: number }[];
  subtotal: number; discount: number; bonusUsed: number; bonusEarned: number; total: number; refunded: number; refunds: { amount: number; reason: string; at: string }[];
  branch: { name: string; address: string | null; phone: string | null };
}
export interface CRow { id: number; time: string; day: string; type: string; table: number | null; total: number; discount: number; bonusUsed: number; method: PayMethod | null; paid: boolean; status: string; refunded: number; cashier: string | null; customer: string | null }
export interface DayReport {
  day: string; methods: { method: PayMethod; orders: number; amount: number; refunds: number }[]; orders: number; gross: number; discounts: number; bonusUsed: number; bonusEarned: number;
  refunds: number; refundCount: number; unpaid: { orders: number; amount: number }; cancelled: number;
}
export interface BonusCustomer { id: number; name: string; phone: string | null; orders: number; spent: number; bonus: number; earned: number; used: number; last: string | null; level: "gold" | "silver" | "bronze" }

export const cashierApi = {
  dashboard: () => request<PosData>("/cashier/dashboard"),
  createOrder: (b: { type: string; table: number | null; guests: number; note?: string; items: { dishId: number; qty: number }[]; customerId?: number | null; discount: number; bonusUse: number; method?: PayMethod | null; received?: number }) =>
    request<{ ok: true; id: number; receipt: Receipt }>("/cashier/orders", send("POST", b)),
  orders: (p: { day?: string; status?: string; method?: string; q?: string; page?: number }) => request<{ total: number; page: number; limit: number; rows: CRow[] }>(`/cashier/orders?${q(p)}`),
  receipt: (id: number) => request<Receipt>(`/cashier/orders/${id}`),
  pay: (id: number, method: PayMethod) => request<{ ok: true; receipt: Receipt }>(`/cashier/orders/${id}/pay`, send("POST", { method })),
  refund: (id: number, amount: number, reason: string) => request<{ ok: true; receipt: Receipt }>(`/cashier/orders/${id}/refund`, send("POST", { amount, reason })),
  refunds: () => request<{ rows: { id: number; orderId: number; amount: number; reason: string; method: PayMethod | null; user: string | null; at: string }[]; today: number; month: number }>("/cashier/refunds"),
  payments: (day?: string) => request<{ report: DayReport; hourly: { hour: string; method: PayMethod; amount: number }[]; rows: CRow[] }>(`/cashier/payments?${q({ day })}`),
  report: (day?: string) => request<DayReport & { shift: { openedAt: string; closedAt: string | null; openingCash: number; closingCash: number | null } | null; cashInDrawer: number; top: { name: string; qty: number; amount: number }[] }>(`/cashier/report?${q({ day })}`),
  customers: (p: { q?: string; page?: number; limit?: number }) => request<{ total: number; page: number; limit: number; rows: BonusCustomer[] }>(`/cashier/customers?${q(p)}`),
  shift: () => request<{ current: { id: number; openedAt: string; openingCash: number; cashSales: number; cashRefunds: number; expected: number; orders: number; sales: number } | null; history: { id: number; user: string; openedAt: string; closedAt: string; openingCash: number; expected: number; closingCash: number; diff: number; note: string | null }[] }>("/cashier/shift"),
  openShift: (cash: number) => request<{ ok: true }>("/cashier/shift/open", send("POST", { cash })),
  closeShift: (cash: number, note?: string) => request<{ ok: true; expected: number; diff: number }>("/cashier/shift/close", send("POST", { cash, note })),
};
