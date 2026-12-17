import { db } from "./db.js";
import { migrateCatalog } from "./catalogDb.js";
import { migrateIntegrations } from "./integrations.js";
import { migrateLicense } from "./license.js";
import { migrateStore } from "./store.js";
import { migrateWaiter } from "./waiter.js";
import { migrateCourier } from "./courier.js";
import { migrateCustomer } from "./customer.js";
import { migrateKitchen } from "./kitchen.js";
import { migrateCashier } from "./cashier.js";
import { migrateManager } from "./managerDb.js";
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
      t.integer("failed_attempts").notNullable().defaultTo(0);
      t.string("lock_reason", 40);
      t.string("locked_at", 19);
      t.string("last_login_at", 19);
      t.string("password_changed_at", 19);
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
      t.string("module", 30).notNullable().defaultTo("system");
      t.string("action", 20).notNullable().defaultTo("other");
      t.enu("level", ["info", "warning", "critical"]).notNullable().defaultTo("info");
      t.string("ip", 60);
      t.string("device", 60);
      t.text("details"); // JSON: o'zgarishdan oldin/keyin
      t.string("created_at", 19).notNullable();
      t.index(["created_at"]);
      t.index(["module"]);
    });
  }

  if (!(await db.schema.hasTable("sessions"))) {
    await db.schema.createTable("sessions", (t) => {
      t.string("id", 36).primary();
      t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE");
      t.string("ip", 60);
      t.string("device", 60);
      t.boolean("remember").notNullable().defaultTo(false);
      t.string("created_at", 19).notNullable();
      t.string("last_seen_at", 19).notNullable();
      t.string("expires_at", 19).notNullable();
      t.string("revoked_at", 19);
      t.string("revoke_reason", 20);
      t.index(["user_id"]);
    });
  }

  if (!(await db.schema.hasTable("password_history"))) {
    await db.schema.createTable("password_history", (t) => {
      t.increments("id").primary();
      t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE");
      t.string("hash", 100).notNullable();
      t.string("created_at", 19).notNullable();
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

  if (!(await db.schema.hasTable("backups"))) {
    await db.schema.createTable("backups", (t) => {
      t.increments("id").primary();
      t.string("file", 120);
      t.bigInteger("size").notNullable().defaultTo(0);
      t.enu("type", ["auto", "manual"]).notNullable();
      t.enu("status", ["ok", "failed", "running"]).notNullable();
      t.string("storage", 20).notNullable().defaultTo("local");
      t.text("parts").notNullable().defaultTo("[]");
      t.string("started_at", 19).notNullable();
      t.string("finished_at", 19);
      t.string("error", 200);
      t.integer("user_id").references("users.id").onDelete("SET NULL");
      t.string("created_at", 19).notNullable();
    });
  }

  await seed();
  await migrateCatalog();
  await migrateIntegrations();
  await migrateLicense();
  await migrateManager();
  await migrateCashier();
  await migrateKitchen();
  await migrateStore();
  await migrateWaiter();
  await migrateCourier();
  await migrateCustomer();
}

if (process.argv[1]?.endsWith("migrate.ts") || process.argv[1]?.endsWith("migrate.js")) {
  migrate()
    .then(() => db.destroy())
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
