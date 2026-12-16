import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { migrate } from "./migrate.js";
import { authRouter } from "./auth.js";
import { adminRouter } from "./admin.js";
import { branchesRouter } from "./branches.js";

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: "6mb" }));
app.use("/uploads", express.static("uploads"));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/admin/branches", branchesRouter);
app.use("/api/admin", adminRouter);

migrate().then(() => {
  app.listen(config.port, () => {
    console.log(`Dasturxon API: http://localhost:${config.port}`);
  });
});
