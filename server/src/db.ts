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
export type Role = (typeof ROLES)[number];

export interface UserRow {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  role: Role;
  password_hash: string;
  is_active: boolean | number;
  created_at: string;
}
