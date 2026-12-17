/**
 * Demo rejim (GitHub Pages): backend o'rniga brauzerda oldindan yozib olingan ma'lumotlar.
 * O'qish so'rovlari demo-data.json dan beriladi, o'zgartirishlar saqlanmaydi.
 */
const BASE = import.meta.env.BASE_URL;
const KEYS = ["tab", "page", "status", "category", "branch", "role", "type"];
type Data = Record<string, unknown> & { __users: Record<string, { id: number; username: string; fullName: string; role: string }> };

const norm = (path: string) => {
  const [p, q = ""] = path.split("?");
  const sp = new URLSearchParams(q);
  const keep = [...sp.entries()].filter(([k, v]) => KEYS.includes(k) && v && !(k === "page" && v === "1") && !(k === "branch" && v === "all") && !(k === "status" && v === "all") && !(k === "tab" && v === "all") && !(k === "type" && v === "all"));
  keep.sort(([a], [b]) => a.localeCompare(b));
  return keep.length ? `${p}?${new URLSearchParams(keep)}` : p;
};

export async function installDemo() {
  const raw = await (await fetch(`${BASE}demo-data.json`)).text();
  const data = JSON.parse(raw.replaceAll('"/uploads/', `"${BASE}uploads/`)) as Data;
  const index = new Map<string, unknown>();
  for (const [k, v] of Object.entries(data)) if (k.startsWith("/")) { const n = norm(k); if (!index.has(n)) index.set(n, v); }
  const realFetch = window.fetch.bind(window);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const userOf = (token: string | null) => (token === "demo-guest" ? { ...data.__users.mijoz, fullName: localStorage.getItem("demo.guestName") ?? "Mehmon" } : Object.values(data.__users).find((u) => token === `demo-${u.username}`));

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const m = /\/api(\/[^#]*)$/.exec(url);
    if (!m) return realFetch(input, init);
    const path = m[1];
    const method = (init?.method ?? "GET").toUpperCase();
    const token = (new Headers(init?.headers).get("Authorization") ?? "").replace("Bearer ", "") || null;
    if (path === "/auth/login") {
      const b = JSON.parse(String(init?.body ?? "{}"));
      const u = data.__users[String(b.login).toLowerCase()];
      return u && b.password === "demo123" ? json({ token: `demo-${u.username}`, user: u }) : json({ error: "INVALID_CREDENTIALS" }, 401);
    }
    if (path === "/auth/guest") return json({ token: "demo-guest", user: { ...data.__users.mijoz, fullName: "Mehmon" } });
    const flowRes = flow(path, method, token, init, index);
    if (flowRes) return json(flowRes.body, flowRes.status ?? 200);
    if (path === "/auth/me") { const u = userOf(token); return u ? json({ user: u }) : json({ error: "UNAUTHORIZED" }, 401); }
    if (path === "/auth/logout") return json({ ok: true });
    if (method !== "GET") {
      if (path.endsWith("/api-key")) return json({ key: "dtrx_demo_kalit_saqlanmaydi" });
      if (path.endsWith("/test")) return json({ ok: true, demo: true });
      if (path === "/admin/backup") return json({ ok: true, id: 0, size: 2240000 });
      if (path === "/admin/license/activate") return json({ error: "INVALID_KEY" }, 400);
      return json({ ok: true, id: 1, count: 0 });
    }
    if (path.includes("/export") || path.endsWith("/download")) return new Response("Demo rejim\n", { headers: { "Content-Disposition": 'attachment; filename="demo.txt"' } });
    const n = norm(path);
    const hit = index.get(n) ?? index.get(n.split("?")[0]);
    return hit !== undefined ? json(hit) : json({ error: "NOT_FOUND" }, 404);
  };
}

/* ---------- Demo: panellar orasidagi bog'lanish (bitta brauzer ichida, localStorage) ----------
 * Mijoz buyurtmasi -> oshxona navbati -> (Tayyor) -> kuryer yangi topshiriqlari -> (Yetkazildi) -> mijoz holati */
interface FlowOrder { id: number; at: string; type: "delivery" | "takeaway"; address: string | null; pay: string; status: string; dstatus: string; total: number; customer: string; phone: string; items: { dishId: number; name: string; qty: number; price: number; image: string | null }[] }
const FK = "demo.flow";
const flowGet = (): FlowOrder[] => { try { return JSON.parse(localStorage.getItem(FK) ?? "[]"); } catch { return []; } };
const flowSet = (v: FlowOrder[]) => localStorage.setItem(FK, JSON.stringify(v));
const pad = (n: number) => String(n).padStart(2, "0");
const nowStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const minsAgo = (s: string) => Math.max(0, Math.round((Date.now() - new Date(s.replace(" ", "T")).getTime()) / 60000));

function flow(path: string, method: string, token: string | null, init: RequestInit | undefined, index: Map<string, unknown>): { body: unknown; status?: number } | null {
  const body = () => JSON.parse(String(init?.body ?? "{}"));
  const guest = token === "demo-guest";
  const list = flowGet();
  const upd = (id: number, f: (o: FlowOrder) => void) => { const o = list.find((x) => x.id === id); if (!o) return false; f(o); flowSet(list); return true; };
  const idOf = (re: RegExp) => Number(re.exec(path)?.[1] ?? 0);
  // Mijoz
  if (path === "/customer/otp" && method === "POST") {
    const phone = String(body().phone ?? "").replace(/[\s-]/g, "");
    if (!/^\+998\d{9}$/.test(phone)) return { body: { error: "PHONE" }, status: 400 };
    const code = String(1000 + Math.floor(Math.random() * 9000));
    sessionStorage.setItem("demo.otp", JSON.stringify({ phone, code }));
    return { body: { ok: true, demoCode: code } };
  }
  if (path === "/customer/orders" && method === "POST") {
    const b = body();
    let phone = localStorage.getItem("demo.guestPhone") ?? "";
    if (guest && !phone) {
      const o = JSON.parse(sessionStorage.getItem("demo.otp") ?? "{}");
      if (!o.code || o.code !== b.code || o.phone !== String(b.phone ?? "").replace(/[\s-]/g, "")) return { body: { error: "OTP" }, status: 400 };
      phone = o.phone; localStorage.setItem("demo.guestPhone", phone); if (b.name) localStorage.setItem("demo.guestName", b.name);
    }
    const home = index.get("/customer/home") as { dishes: { id: number; name: string; price: number; image: string | null }[] } | undefined;
    const items = (b.items as { dishId: number; qty: number }[]).map((i) => { const d = home?.dishes.find((x) => x.id === i.dishId); return { dishId: i.dishId, name: d?.name ?? "Taom", qty: i.qty, price: d?.price ?? 0, image: d?.image ?? null }; });
    const id = 900000 + list.length + 1;
    list.unshift({ id, at: nowStr(), type: b.type, address: b.address ?? null, pay: b.pay, status: "new", dstatus: b.type === "delivery" ? "new" : "none", total: items.reduce((a, i) => a + i.qty * i.price, 0), customer: localStorage.getItem("demo.guestName") ?? (guest ? "Mehmon" : "Malika Nazarova"), phone: phone || "+998 90 555 44 33", items });
    flowSet(list);
    return { body: { ok: true, id } };
  }
  if (path === "/customer/home" && method === "GET" && guest) {
    const h = index.get("/customer/home") as Record<string, unknown>;
    return { body: { ...h, user: { name: localStorage.getItem("demo.guestName") ?? "Mehmon", phone: localStorage.getItem("demo.guestPhone") }, bonus: 0, favorites: [] } };
  }
  if (path === "/customer/orders" && method === "GET") {
    const base = guest ? [] : ((index.get("/customer/orders") as { rows: unknown[] })?.rows ?? []);
    return { body: { rows: [...list.map((o) => ({ id: o.id, at: o.at, type: o.type, status: o.status, total: o.total, bonusUsed: 0, bonusEarned: 0, paid: o.pay !== "cash", delivery: o.type === "delivery" ? { status: o.dstatus, address: o.address } : null, items: o.items })), ...base] } };
  }
  // Oshxona
  if (path === "/kitchen/dashboard" && method === "GET" && list.length) {
    const d = structuredClone(index.get("/kitchen/dashboard")) as { queue: unknown[]; cards: { total: number } };
    const q = list.filter((o) => ["new", "preparing", "ready"].includes(o.status)).map((o) => { const el = minsAgo(o.at); return { id: o.id, status: o.status, type: o.type, table: null, time: o.at.slice(11, 16), note: null, prep: 15, elapsed: el, left: Math.max(1, 15 - el), progress: Math.min(95, Math.round((el / 15) * 100)), late: false, items: o.items.map((i) => ({ name: i.name, qty: i.qty, image: i.image, dishId: i.dishId })) }; });
    d.queue = [...q, ...d.queue]; d.cards.total += q.length;
    return { body: d };
  }
  const kid = idOf(/^\/kitchen\/orders\/(\d+)$/);
  if (kid >= 900000 && method === "PATCH") { const st = body().status; upd(kid, (o) => { o.status = st === "completed" && o.type === "delivery" ? "ready" : st; }); return { body: { ok: true } }; }
  // Kuryer
  const toDel = (o: FlowOrder) => ({ id: o.id, orderId: o.id, status: o.dstatus, time: o.at.slice(11, 16), at: o.at, deliveredAt: null, customer: o.customer, phone: o.phone, address: o.address ?? "", distance: 3.1, pay: o.pay === "cash" ? "cash" : "card", total: o.total, fee: 0, rating: null, comment: null, image: o.items.find((i) => i.image)?.image ?? null, items: o.items.map((i) => `${i.name} ×${i.qty}`).join(", ") });
  if (path === "/courier/dashboard" && method === "GET" && list.length) {
    const d = structuredClone(index.get("/courier/dashboard")) as { mine: unknown[]; fresh: unknown[] };
    d.fresh = [...list.filter((o) => o.dstatus === "new" && ["ready", "delivering", "completed"].includes(o.status)).map(toDel), ...d.fresh];
    d.mine = [...list.filter((o) => ["accepted", "on_way"].includes(o.dstatus)).map(toDel), ...d.mine];
    return { body: d };
  }
  const cid = idOf(/^\/courier\/(\d+)(?:\/accept)?$/);
  if (cid >= 900000 && method !== "GET") {
    const st = path.endsWith("/accept") ? "accepted" : body().status;
    upd(cid, (o) => { o.dstatus = st; if (st === "on_way") o.status = "delivering"; if (st === "delivered") o.status = "completed"; if (st === "cancelled") o.status = "cancelled"; });
    return { body: { ok: true } };
  }
  return null;
}
