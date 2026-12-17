// Demo (GitHub Pages) uchun: ishlab turgan serverdan GET javoblarini yozib oladi.
// Foydalanish: server ishlayotganda `node scripts/record-demo.mjs`
import fs from "node:fs";
const API = process.env.API ?? "http://localhost:4000/api";
const login = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "admin", password: "demo123" }) })).json();
const H = { Authorization: `Bearer ${login.token}` };
const get = async (p) => (await fetch(API + p, { headers: H })).json();
const out = {};
const rec = async (p) => { out[p] = await get(p); };
const urls = ["/settings", "/admin/notifications", "/admin/branches?q=&status=all", "/admin/branches?q=&status=active", "/admin/branches?q=&status=inactive",
  "/admin/users?q=&role=&branch=&page=1&limit=10", "/admin/users?page=2&limit=10", "/admin/users?page=3&limit=10", "/admin/users/activity", "/admin/roles",
  "/admin/settings", "/admin/settings/system", "/admin/security", "/admin/backup", "/admin/catalog?status=all", "/admin/catalog/refs", "/admin/integrations", "/admin/license"];
for (const b of ["all", "1", "2", "3"]) urls.push(`/admin/dashboard?branch=${b}`, `/admin/catalog?status=all&branch=${b}`);
for (const r of ["admin", "manager", "cashier", "waiter", "kitchen", "storekeeper", "courier", "call_center"]) urls.push(`/admin/users?role=${r}&page=1&limit=10`);
for (const s of ["active", "unavailable", "inactive"]) urls.push(`/admin/catalog?status=${s}`);
for (const tab of ["all", "logins", "changes", "deletes", "settings", "security", "audit"]) for (const page of [1, 2, 3]) urls.push(`/admin/logs?tab=${tab}&page=${page}&limit=10`);
for (const u of urls) await rec(u);
for (const u of out["/admin/users?q=&role=&branch=&page=1&limit=10"].items) await rec(`/admin/users/${u.id}`);
for (const r of out["/admin/roles"].roles) { await rec(`/admin/roles/${r.id}/users`); await rec(`/admin/roles/${r.id}/activity`); }
for (const d of out["/admin/catalog?status=all"].dishes) await rec(`/admin/catalog/dishes/${d.id}`);
const users = {};
for (const l of ["admin", "menejer", "ofitsiant", "oshxona", "kassir", "omborchi", "kuryer", "mijoz"]) {
  const r = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: l, password: "demo123" }) })).json();
  users[l] = r.user;
}
out.__users = users;
// Menejer paneli (o'z filiali)
const mt = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "menejer", password: "demo123" }) })).json();
const MH = { Authorization: `Bearer ${mt.token}` };
const mUrls = ["/manager/dashboard", "/manager/summary", "/manager/tables", "/manager/stock", "/manager/staff", "/manager/finance", "/manager/shifts", "/manager/tasks", "/manager/notifications"];
for (const st of ["all", "active", "new", "preparing", "ready", "delivering", "completed", "cancelled"]) for (const page of [1, 2, 3]) mUrls.push(`/manager/orders?status=${st}&page=${page}`);
for (const page of [1, 2, 3]) mUrls.push(`/manager/customers?page=${page}`);
for (const u of mUrls) { const r = await fetch(API + u, { headers: MH }); if (!r.ok) { console.log("xato", r.status, u); continue; } out[u] = await r.json(); }
// Kassir paneli
const ct = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "kassir", password: "demo123" }) })).json();
const CH = { Authorization: `Bearer ${ct.token}` };
const cUrls = ["/cashier/dashboard", "/cashier/payments", "/cashier/report", "/cashier/refunds", "/cashier/shift", "/cashier/customers", "/cashier/customers?page=2", "/cashier/customers?page=3"];
for (const st of ["all", "paid", "unpaid", "refunded", "cancelled"]) for (const page of [1, 2]) cUrls.push(`/cashier/orders?status=${st}&page=${page}`);
for (const u of cUrls) { const r = await fetch(API + u, { headers: CH }); if (r.ok) out[u] = await r.json(); }
for (const o of out["/cashier/orders?status=all&page=1"].rows) out[`/cashier/orders/${o.id}`] = await (await fetch(`${API}/cashier/orders/${o.id}`, { headers: CH })).json();
// Oshxona paneli
const kt = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "oshxona", password: "demo123" }) })).json();
const KH = { Authorization: `Bearer ${kt.token}` };
for (const u of ["/kitchen/dashboard", "/kitchen/dishes", "/kitchen/report"]) { const r = await fetch(API + u, { headers: KH }); if (r.ok) out[u] = await r.json(); }
for (const d of out["/kitchen/dishes"].rows) if (!out[`/admin/catalog/dishes/${d.id}`]) out[`/admin/catalog/dishes/${d.id}`] = await (await fetch(`${API}/admin/catalog/dishes/${d.id}`, { headers: KH })).json();
// Omborchi paneli
const st = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "omborchi", password: "demo123" }) })).json();
const SH = { Authorization: `Bearer ${st.token}` };
const su = ["/store/dashboard", "/store/suppliers", "/store/orders", "/store/report", "/store/inventories"];
for (const t of ["all", "in", "out", "writeoff"]) for (const p of [1, 2, 3]) su.push(`/store/moves?type=${t}&page=${p}`);
for (const u of su) { const r = await fetch(API + u, { headers: SH }); if (r.ok) out[u] = await r.json(); else console.log("xato", u, r.status); }
// Ofitsiant paneli
const wt = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "ofitsiant", password: "demo123" }) })).json();
const WH = { Authorization: `Bearer ${wt.token}` };
const wu = ["/waiter/dashboard", "/waiter/menu", "/waiter/messages", "/waiter/history?page=1", "/waiter/history?page=2", "/waiter/history?page=3"];
for (let n = 1; n <= 15; n++) wu.push(`/waiter/tables/${n}`);
for (const u of wu) { const r = await fetch(API + u, { headers: WH }); if (r.ok) out[u] = await r.json(); else console.log("xato", u, r.status); }
for (const o of out["/waiter/dashboard"].active) out[`/waiter/orders/${o.id}/receipt`] = await (await fetch(`${API}/waiter/orders/${o.id}/receipt`, { headers: WH })).json();
// Kuryer paneli
const kr = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "kuryer", password: "demo123" }) })).json();
const KRH = { Authorization: `Bearer ${kr.token}` };
for (const u of ["/courier/dashboard", "/courier/earnings", "/courier/reviews", "/courier/messages", "/courier/history?page=1", "/courier/history?page=2", "/courier/history?page=3"]) { const r = await fetch(API + u, { headers: KRH }); if (r.ok) out[u] = await r.json(); else console.log("xato", u, r.status); }
// Mijoz paneli
const mj = await (await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login: "mijoz", password: "demo123" }) })).json();
const MJH = { Authorization: `Bearer ${mj.token}` };
for (const u of ["/customer/home", "/customer/orders", "/customer/addresses", "/customer/bonus", "/customer/feedback"]) { const r = await fetch(API + u, { headers: MJH }); if (r.ok) out[u] = await r.json(); else console.log("xato", u, r.status); }
fs.writeFileSync("client/public/demo-data.json", JSON.stringify(out));
console.log("yozildi:", Object.keys(out).length, "ta javob");
