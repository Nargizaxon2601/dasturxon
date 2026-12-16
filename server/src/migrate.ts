import bcrypt from "bcryptjs";
import { db, ROLES } from "./db.js";

/** Jadvallarni yaratadi (bo'lmasa) va demo foydalanuvchilarni qo'shadi. */
export async function migrate() {
  if (!(await db.schema.hasTable("users"))) {
    await db.schema.createTable("users", (t) => {
      t.increments("id").primary();
      t.string("username", 50).notNullable().unique();
      t.string("email", 120).unique();
      t.string("full_name", 120).notNullable();
      t.enu("role", ROLES as unknown as string[]).notNullable();
      t.string("password_hash", 100).notNullable();
      t.boolean("is_active").notNullable().defaultTo(true);
      t.timestamp("created_at").notNullable().defaultTo(db.fn.now());
    });
  }

  const count = await db("users").count<{ c: number }[]>({ c: "*" });
  if (Number(count[0].c) === 0) {
    const hash = await bcrypt.hash("demo123", 10);
    const demo: [string, string, string][] = [
      ["admin", "Administrator", "admin"],
      ["menejer", "Menejer", "manager"],
      ["kassir", "Kassir", "cashier"],
      ["ofitsiant", "Ofitsiant", "waiter"],
      ["oshxona", "Oshpaz", "kitchen"],
      ["omborchi", "Omborchi", "storekeeper"],
      ["kuryer", "Kuryer", "courier"],
      ["mijoz", "Mijoz", "customer"],
    ];
    await db("users").insert(
      demo.map(([username, full_name, role]) => ({
        username,
        email: `${username}@dasturxon.uz`,
        full_name,
        role,
        password_hash: hash,
      })),
    );
    console.log("Demo foydalanuvchilar qo'shildi (parol: demo123)");
  }
}

// To'g'ridan-to'g'ri ishga tushirilganda: npm run migrate
if (process.argv[1]?.endsWith("migrate.ts") || process.argv[1]?.endsWith("migrate.js")) {
  migrate()
    .then(() => db.destroy())
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
