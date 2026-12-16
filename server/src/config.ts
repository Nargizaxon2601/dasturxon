import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "dasturxon-dev-secret-change-me",
  dbClient: (process.env.DB_CLIENT ?? "sqlite") as "sqlite" | "pg",
  sqliteFile: process.env.SQLITE_FILE ?? "./data/dasturxon.sqlite",
  databaseUrl: process.env.DATABASE_URL ?? "",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
};
