/**
 * Finance Routes
 */

import { Router } from "express";
import multer from "multer";
import {
  uploadTransactions,
  getSubscriptions,
  getSpendingAnalysis,
  generateBudget,
  getInvestmentAdvice,
  chat,
  getDashboard,
  getTransactions,
  getChatHistory,
  agentChat,
  agentStream,
} from "../controllers/financeController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

// Multer config - store CSV in memory (no disk write)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed"), false);
    }
  },
});

// All routes require authentication
router.use(authenticate);

router.post("/upload", upload.single("file"), uploadTransactions);
router.get("/subscriptions", getSubscriptions);
router.get("/spending", getSpendingAnalysis);
router.post("/budget", generateBudget);
router.post("/investments", getInvestmentAdvice);
router.post("/chat", chat);
router.post("/agent", agentChat);          // batch mode
router.get("/agent/stream", agentStream);  // SSE streaming mode
router.get("/dashboard", getDashboard);
router.get("/transactions", getTransactions);
router.get("/chat-history", getChatHistory);

export default router;
