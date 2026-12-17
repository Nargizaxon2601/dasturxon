import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { migrate } from "./migrate.js";
import { authRouter } from "./auth.js";
import { adminRouter } from "./admin.js";
import { branchesRouter } from "./branches.js";
import { usersRouter } from "./users.js";
import { rolesRouter } from "./roles.js";
import { publicSettingsRouter, settingsRouter } from "./settings.js";
import { logsRouter } from "./logs.js";
import { catalogRouter } from "./catalog.js";
import { licenseRouter } from "./license.js";
import { integrationsRouter, publicApiRouter } from "./integrations.js";
import { backupRouter, startBackupScheduler } from "./backup.js";
import { securityRouter } from "./security.js";
import { managerRouter } from "./manager.js";
import { cashierRouter } from "./cashier.js";
import { kitchenRouter } from "./kitchen.js";
import { storeRouter } from "./store.js";
import { waiterRouter } from "./waiter.js";
import { courierRouter } from "./courier.js";
import { customerRouter } from "./customer.js";

const app = express();
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: "6mb" }));
app.use("/uploads", express.static("uploads"));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/admin/branches", branchesRouter);
app.use("/api/admin/users", usersRouter);
app.use("/api/admin/roles", rolesRouter);
app.use("/api/admin/settings", settingsRouter);
app.use("/api/settings", publicSettingsRouter);
app.use("/api/admin/security", securityRouter);
app.use("/api/admin/logs", logsRouter);
app.use("/api/admin/catalog", catalogRouter);
app.use("/api/admin/license", licenseRouter);
app.use("/api/admin/integrations", integrationsRouter);
app.use("/api/public", publicApiRouter);
app.use("/api/admin/backup", backupRouter);
app.use("/api/admin", adminRouter);
app.use("/api/manager", managerRouter);
app.use("/api/cashier", cashierRouter);
app.use("/api/kitchen", kitchenRouter);
app.use("/api/store", storeRouter);
app.use("/api/waiter", waiterRouter);
app.use("/api/courier", courierRouter);
app.use("/api/customer", customerRouter);

migrate().then(() => {
  startBackupScheduler();
  app.listen(config.port, () => {
    console.log(`Dasturxon API: http://localhost:${config.port}`);
  });
});
