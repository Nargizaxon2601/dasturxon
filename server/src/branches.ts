import { Router } from "express";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import { db } from "./db.js";
import { audit } from "./audit.js";
import { requireAuth } from "./auth.js";
import { overLimit } from "./license.js";
import { can } from "./rbac.js";
import { dateTimeStr, dayStr } from "./time.js";

export const branchesRouter = Router();
branchesRouter.use(requireAuth);

const branchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().max(80).optional().nullable(),
  address: z.string().trim().min(2).max(200),
  phone: z.string().trim().max(20).optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  is_main: z.boolean().optional(),
  is_active: z.boolean().optional(),
  imageData: z.string().startsWith("data:image/").optional().nullable(), // yangi rasm (data URL)
});

/** data:image/...;base64 -> uploads/branches/<fayl> */
async function saveImage(dataUrl: string) {
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("BAD_IMAGE");
  const ext = m[1] === "jpeg" ? "jpg" : m[1];
  const name = `branch-${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
  await fs.mkdir("uploads/branches", { recursive: true });
  await fs.writeFile(path.join("uploads/branches", name), Buffer.from(m[2], "base64"));
  return `/uploads/branches/${name}`;
}


const bool = (v: unknown) => v === true || v === 1 || v === "1";

/** Ro'yxat: qidiruv (nom, manzil, telefon) va holat filtri; xodimlar soni va bugungi tushum bilan */
branchesRouter.get("/", can("branches", "view"), async (req, res) => {
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const status = String(req.query.status ?? "all");
  const today = dayStr(new Date());

  const query = db("branches").select("*").orderBy("id");
  if (status === "active") query.where("is_active", true);
  if (status === "inactive") query.where("is_active", false);
  if (q) {
    query.where((w) =>
      w.whereRaw("lower(name) like ?", [`%${q}%`])
        .orWhereRaw("lower(city) like ?", [`%${q}%`])
        .orWhereRaw("lower(address) like ?", [`%${q}%`])
        .orWhereRaw("lower(coalesce(district, '')) like ?", [`%${q}%`])
        .orWhereRaw("replace(coalesce(phone, ''), ' ', '') like ?", [`%${q.replace(/\s/g, "")}%`]),
    );
  }
  const rows = await query;

  const staff = await db("users").whereNot("role", "customer")
    .select("branch_id").count({ c: "*" }).groupBy("branch_id");
  const staffMap = new Map(staff.map((s: any) => [Number(s.branch_id), Number(s.c)]));
  const rev = await db("orders").where("day", today).whereNot("status", "cancelled")
    .select("branch_id").sum({ s: "total" }).groupBy("branch_id");
  const revMap = new Map(rev.map((r: any) => [Number(r.branch_id), Number(r.s)]));

  res.json({
    items: rows.map((b: any) => ({
      id: b.id, name: b.name, city: b.city, district: b.district, address: b.address, phone: b.phone,
      lat: b.lat, lng: b.lng, image: b.image, isMain: bool(b.is_main), isActive: bool(b.is_active),
      staff: staffMap.get(b.id) ?? 0, revenueToday: revMap.get(b.id) ?? 0,
    })),
  });
});

branchesRouter.post("/", can("branches", "create"), async (req, res) => {
  const parsed = branchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "VALIDATION", issues: parsed.error.issues });
  const { imageData, ...data } = parsed.data;
  if (await db("branches").whereRaw("lower(name) = ?", [data.name.toLowerCase()]).first()) {
    return res.status(409).json({ error: "NAME_TAKEN" });
  }
  if (data.is_active !== false && (await overLimit("branches"))) return res.status(409).json({ error: "PLAN_LIMIT" });
  const image = imageData ? await saveImage(imageData) : null;
  const [row] = await db("branches").insert({ ...data, image }).returning("id");
  const id = typeof row === "object" ? row.id : row;
  await audit(req, res.locals.user.id, "branch_created", { branch: data.name });
  res.status(201).json({ id });
});

branchesRouter.put("/:id", can("branches", "edit"), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db("branches").where({ id }).first();
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });
  const parsed = branchSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "VALIDATION", issues: parsed.error.issues });
  const { imageData, ...data } = parsed.data;
  if (data.name && (await db("branches").whereRaw("lower(name) = ?", [data.name.toLowerCase()]).whereNot({ id }).first())) {
    return res.status(409).json({ error: "NAME_TAKEN" });
  }
  if (data.is_active === true && !existing.is_active && (await overLimit("branches"))) return res.status(409).json({ error: "PLAN_LIMIT" });
  const patch: Record<string, unknown> = { ...data };
  if (imageData) patch.image = await saveImage(imageData);
  if (Object.keys(patch).length) await db("branches").where({ id }).update(patch);
  await audit(req, res.locals.user.id, "branch_updated", { branch: data.name ?? existing.name });
  res.json({ ok: true });
});

branchesRouter.delete("/:id", can("branches", "delete"), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db("branches").where({ id }).first();
  if (!existing) return res.status(404).json({ error: "NOT_FOUND" });
  // Buyurtmalari bor filial o'chirilmaydi (tarix saqlanadi) — uni nofaol qilish kerak
  const used = await db("orders").where({ branch_id: id }).first();
  if (used) return res.status(409).json({ error: "HAS_ORDERS" });
  await db("users").where({ branch_id: id }).update({ branch_id: null });
  await db("branches").where({ id }).delete();
  await audit(req, res.locals.user.id, "branch_deleted", { branch: existing.name });
  res.json({ ok: true });
});
