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
  const userOf = (token: string | null) => Object.values(data.__users).find((u) => token === `demo-${u.username}`);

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
