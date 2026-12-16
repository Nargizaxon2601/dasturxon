import knex, { Knex } from "knex";
import { config } from "./config.js";

const knexConfig: Knex.Config =
  config.dbClient === "pg"
    ? { client: "pg", connection: config.databaseUrl }
    : {
        client: "better-sqlite3",
        connection: { filename: config.sqliteFile },
        useNullAsDefault: true,
      };

export const db = knex(knexConfig);

export const ROLES = [
  "admin",
  "manager",
  "cashier",
  "waiter",
  "kitchen",
  "storekeeper",
  "courier",
  "customer",
] as const;
/** Tizim rollari kodlari. Maxsus rollar ham bo'lishi mumkin, shuning uchun foydalanuvchi roli — oddiy matn. */
export type Role = (typeof ROLES)[number] | (string & {});

export interface UserRow {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  role: Role;
  phone: string | null;
  branch_id: number | null;
  password_hash: string;
  status: "active" | "blocked" | "inactive";
  hired_at: string | null;
  work_start: string | null;
  work_end: string | null;
  rating: number | null;
  failed_attempts: number | null;
  lock_reason: string | null;
  locked_at: string | null;
  last_login_at: string | null;
  password_changed_at: string | null;
  created_at: string;
}
