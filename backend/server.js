/**
 * BACKEND SERVER - Smart Finance Agent
 * ======================================
 * Express.js REST API server.
 * Connects to MongoDB Atlas and exposes finance endpoints.
 * Each endpoint calls MCP tools internally.
 */

import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import financeRoutes from "./routes/finance.js";
import { errorHandler } from "./middleware/errorHandler.js";
import addRequestId from "express-request-id";
import { logger } from "./utils/logger.js";

dotenv.config({ path: "../.env" });

const app = express();
const PORT = process.env.PORT || 5000;

app.use(addRequestId());
app.use(helmet());

app.use((req, res, next) => {
  logger.info(`Incoming Request: ${req.method} ${req.path}`, { reqId: req.id });
  next();
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: "Too many requests. Please try again later." },
});
app.use("/api", limiter);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/finance", financeRoutes);

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

app.use(errorHandler);

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    logger.info(`🚀 Smart Finance Backend running on http://localhost:${PORT}`);
    logger.info(`📊 Health check: http://localhost:${PORT}/health`);
    logger.info(`🔐 Auth API:     http://localhost:${PORT}/api/auth`);
    logger.info(`💰 Finance API:  http://localhost:${PORT}/api/finance`);
  });
}

start().catch((error) => {
  logger.error("Failed to start server:", { error: error.message, stack: error.stack });
  process.exit(1);
});
