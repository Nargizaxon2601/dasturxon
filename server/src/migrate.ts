import { db } from "./db.js";
import { seed } from "./seed.js";

export const ORDER_STATUSES = ["new", "preparing", "ready", "delivering", "completed", "cancelled"] as const;

/** Jadvallarni yaratadi (bo'lmasa) va demo ma'lumotlarni to'ldiradi. */
export async function migrate() {


  if (!(await db.schema.hasTable("branches"))) {
    await db.schema.createTable("branches", (t) => {
      t.increments("id").primary();
      t.string("name", 120).notNullable().unique();
      t.string("city", 80).notNullable();
      t.string("district", 80);
      t.string("address", 200);
      t.string("phone", 20);
      t.float("lat");
      t.float("lng");
      t.string("image", 200);
      t.boolean("is_main").notNullable().defaultTo(false);
      t.boolean("is_active").notNullable().defaultTo(true);
      t.timestamp("created_at").notNullable().defaultTo(db.fn.now());
    });
  }

  if (!(await db.schema.hasTable("roles"))) {
    await db.schema.createTable("roles", (t) => {
      t.increments("id").primary();
      t.string("code", 40).notNullable().unique();
      t.string("name", 80).notNullable();
      t.string("description", 200).notNullable().defaultTo("");
      t.string("icon", 30).notNullable().defaultTo("users");
      t.boolean("is_system").notNullable().defaultTo(false);
      t.boolean("is_active").notNullable().defaultTo(true);
      // Tezkor sozlamalar
      t.boolean("own_branch_only").notNullable().defaultTo(false);
      t.boolean("view_finance").notNullable().defaultTo(false);
      t.boolean("export_reports").notNullable().defaultTo(false);
      t.boolean("access_settings").notNullable().defaultTo(false);
      t.boolean("manage_roles").notNullable().defaultTo(false);
      t.string("created_at", 19).notNullable();
      t.string("updated_at", 19).notNullable();
    });
  }

  if (!(await db.schema.hasTable("role_permissions"))) {
    await db.schema.createTable("role_permissions", (t) => {
      t.integer("role_id").notNullable().references("roles.id").onDelete("CASCADE");
      t.string("module", 30).notNullable();
      t.string("action", 20).notNullable();
      t.primary(["role_id", "module", "action"]);
    });
  }

  if (!(await db.schema.hasTable("users"))) {
    await db.schema.createTable("users", (t) => {
      t.increments("id").primary();
      t.string("username", 50).notNullable().unique();
      t.string("email", 120).unique();
      t.string("full_name", 120).notNullable();
      t.string("phone", 20);
      t.string("role", 40).notNullable().references("roles.code");
      t.integer("branch_id").references("branches.id").onDelete("SET NULL");
      t.string("password_hash", 100).notNullable();
      t.enu("status", ["active", "blocked", "inactive"]).notNullable().defaultTo("active");
      t.string("hired_at", 10);
      t.string("work_start", 5);
      t.string("work_end", 5);
      t.float("rating");
      t.timestamp("created_at").notNullable().defaultTo(db.fn.now());
    });
  }

  if (!(await db.schema.hasTable("orders"))) {
    await db.schema.createTable("orders", (t) => {
      t.increments("id").primary();
      t.integer("branch_id").notNullable().references("branches.id");
      t.enu("type", ["dine_in", "takeaway", "delivery"]).notNullable();
      t.enu("status", ORDER_STATUSES as unknown as string[]).notNullable();
      t.integer("total").notNullable(); // so'mda
      t.integer("staff_id").references("users.id").onDelete("SET NULL"); // buyurtmani qabul qilgan xodim
      t.string("day", 10).notNullable(); // YYYY-MM-DD (Asia/Tashkent)
      t.string("created_at", 19).notNullable(); // YYYY-MM-DD HH:MM:SS
      t.index(["day"]);
      t.index(["branch_id", "day"]);
    });
  }

  if (!(await db.schema.hasTable("activity_log"))) {
    await db.schema.createTable("activity_log", (t) => {
      t.increments("id").primary();
      t.integer("user_id").references("users.id").onDelete("SET NULL");
      t.string("type", 40).notNullable();
      t.text("params").notNullable().defaultTo("{}"); // JSON
      t.string("created_at", 19).notNullable();
      t.index(["created_at"]);
    });
  }

  if (!(await db.schema.hasTable("notifications"))) {
    await db.schema.createTable("notifications", (t) => {
      t.increments("id").primary();
      t.integer("user_id").references("users.id").onDelete("CASCADE");
      t.string("type", 40).notNullable();
      t.text("params").notNullable().defaultTo("{}");
      t.boolean("is_read").notNullable().defaultTo(false);
      t.string("created_at", 19).notNullable();
    });
  }

  if (!(await db.schema.hasTable("integrations"))) {
    await db.schema.createTable("integrations", (t) => {
      t.increments("id").primary();
      t.string("code", 40).notNullable().unique();
      t.string("name", 80).notNullable();
      t.boolean("is_active").notNullable().defaultTo(true);
    });
  }

  if (!(await db.schema.hasTable("settings"))) {
    await db.schema.createTable("settings", (t) => {
      t.string("key", 60).primary();
      t.text("value").notNullable();
    });
  }

  await seed();
}

if (process.argv[1]?.endsWith("migrate.ts") || process.argv[1]?.endsWith("migrate.js")) {
  migrate()
    .then(() => db.destroy())
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
