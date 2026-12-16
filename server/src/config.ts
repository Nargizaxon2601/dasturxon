import "dotenv/config";

// Sana va vaqt hisoblari restoran joylashgan vaqt mintaqasida olib boriladi
process.env.TZ ||= "Asia/Tashkent";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "dasturxon-dev-secret-change-me",
  dbClient: (process.env.DB_CLIENT ?? "sqlite") as "sqlite" | "pg",
  sqliteFile: process.env.SQLITE_FILE ?? "./data/dasturxon.sqlite",
  databaseUrl: process.env.DATABASE_URL ?? "",
  // Litsenziya kalitlarini imzolash siri (ishlab chiqarishda .env orqali beriladi)
  licenseSecret: process.env.LICENSE_SECRET ?? "dasturxon-dev-license-secret",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
};
