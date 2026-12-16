import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { migrate } from "./migrate.js";
import { authRouter } from "./auth.js";

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);

migrate().then(() => {
  app.listen(config.port, () => {
    console.log(`Dasturxon API: http://localhost:${config.port}`);
  });
});
