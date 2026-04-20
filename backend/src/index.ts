import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { logger } from "./lib/logger.js";
import authRoutes from "./auth/routes.js";
import uploadRoutes from "./uploads/routes.js";
import jobRoutes from "./jobs/routes.js";

const app = express();

app.use(cors({ origin: config.CORS_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRoutes);
app.use("/uploads", uploadRoutes);
app.use("/jobs", jobRoutes);

// Global error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error({ err }, "request_error");
  res.status(err.status ?? 500).json({ error: err.code ?? "internal_error" });
});

app.listen(config.PORT, () => {
  logger.info({ port: config.PORT }, "api_listening");
});
