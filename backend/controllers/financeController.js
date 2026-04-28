/**
 * Finance Controller
 * Handles all finance-related API endpoints.
 * Calls MCP tools via the MCP client.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "path";
import { fileURLToPath } from "url";
import Transaction from "../models/Transaction.js";
import mongoose from "mongoose";
import { runFinanceAgent } from "../agent/financeAgent.js";
import { runFinanceAgentStream } from "../agent/financeAgent.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── MCP Client Setup ──────────────────────────────────────────────────────────

let mcpClient = null;

/**
 * Get or create MCP client connection
 * The MCP server runs as a child process communicating via stdio
 */
async function getMCPClient() {
  if (mcpClient) return mcpClient;

  const transport = new StdioClientTransport({
    command: "node",
    args: [path.join(__dirname, "../../mcp-server/server.js")],
    env: { ...process.env },
  });

  mcpClient = new Client({ name: "smart-finance-backend", version: "1.0.0" });
  await mcpClient.connect(transport);

  return mcpClient;
}

/**
 * Call an MCP tool by name with given arguments
 */
async function callMCPTool(toolName, args) {
  const client = await getMCPClient();
  const result = await client.callTool({ name: toolName, arguments: args });

  // MCP returns content array - extract the text
  const text = result.content?.[0]?.text;
  if (!text) throw new Error(`No response from tool: ${toolName}`);

  return JSON.parse(text);
}

// ── Controllers ───────────────────────────────────────────────────────────────

/**
 * POST /api/finance/upload
 * Upload and process CSV transaction file
 */
export async function uploadTransactions(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded." });
    }

    const csvData = req.file.buffer.toString("utf-8");
    const userId = req.userId;

    // Call MCP tool to parse and store transactions
    const result = await callMCPTool("transaction_reader_tool", {
      csvData,
      userId,
    });

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    // Mark user as having uploaded data
    await mongoose.model("User").findByIdAndUpdate(userId, {
      hasUploadedData: true,
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/finance/subscriptions
 * Detect subscription leaks
 */
export async function getSubscriptions(req, res) {
  try {
    const result = await callMCPTool("subscription_detector_tool", {
      userId: req.userId,
      months: parseInt(req.query.months) || 2,
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/finance/spending
 * Analyze spending patterns
 */
export async function getSpendingAnalysis(req, res) {
  try {
    const result = await callMCPTool("spending_analyzer_tool", {
      userId: req.userId,
      period: req.query.period || "monthly",
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/finance/budget
 * Generate monthly budget
 */
export async function generateBudget(req, res) {
  try {
    const { monthlyIncome, savingsGoal } = req.body;

    if (!monthlyIncome) {
      return res.status(400).json({ error: "monthlyIncome is required." });
    }

    const result = await callMCPTool("budget_planner_tool", {
      userId: req.userId,
      monthlyIncome: parseFloat(monthlyIncome),
      savingsGoal: parseFloat(savingsGoal) || 20,
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/finance/investments
 * Get investment recommendations
 */
export async function getInvestmentAdvice(req, res) {
  try {
    const { monthlySavings, riskProfile, investmentGoal, timeHorizon } = req.body;

    if (!monthlySavings || !riskProfile) {
      return res.status(400).json({ error: "monthlySavings and riskProfile are required." });
    }

    const result = await callMCPTool("investment_advisor_tool", {
      userId: req.userId,
      monthlySavings: parseFloat(monthlySavings),
      riskProfile,
      investmentGoal: investmentGoal || "wealth",
      timeHorizon: parseInt(timeHorizon) || 10,
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/finance/chat
 * Main AI chat endpoint - orchestrates all MCP tools
 */
export async function chat(req, res) {
  try {
    const { message, chatHistory } = req.body;
    const userId = req.userId;

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    // Determine which tools to call based on the user's message
    const toolOutputs = {};
    const lowerMessage = message.toLowerCase();

    // Always retrieve RAG context
    const ragResult = await callMCPTool("rag_retriever_tool", {
      query: message,
      userId,
      topK: 4,
    });

    // Call relevant tools based on message intent
    if (
      lowerMessage.includes("subscription") ||
      lowerMessage.includes("leak") ||
      lowerMessage.includes("recurring") ||
      lowerMessage.includes("cancel")
    ) {
      toolOutputs.subscriptions = await callMCPTool("subscription_detector_tool", {
        userId,
        months: 2,
      });
    }

    if (
      lowerMessage.includes("spend") ||
      lowerMessage.includes("expense") ||
      lowerMessage.includes("category") ||
      lowerMessage.includes("where") ||
      lowerMessage.includes("money")
    ) {
      toolOutputs.spending = await callMCPTool("spending_analyzer_tool", {
        userId,
        period: "monthly",
      });
    }

    if (
      lowerMessage.includes("budget") ||
      lowerMessage.includes("allocat") ||
      lowerMessage.includes("plan")
    ) {
      // Get user's income from profile
      const user = await mongoose.model("User").findById(userId);
      if (user?.monthlyIncome > 0) {
        toolOutputs.budget = await callMCPTool("budget_planner_tool", {
          userId,
          monthlyIncome: user.monthlyIncome,
          savingsGoal: 20,
        });
      }
    }

    if (
      lowerMessage.includes("invest") ||
      lowerMessage.includes("sip") ||
      lowerMessage.includes("mutual fund") ||
      lowerMessage.includes("stock") ||
      lowerMessage.includes("return")
    ) {
      const user = await mongoose.model("User").findById(userId);
      const monthlySavings = user?.monthlyIncome * 0.2 || 500;

      toolOutputs.investments = await callMCPTool("investment_advisor_tool", {
        userId,
        monthlySavings,
        riskProfile: user?.riskProfile || "moderate",
        investmentGoal: "wealth",
        timeHorizon: 10,
      });
    }

    // Final chat tool - combines everything into a natural response
    const chatResult = await callMCPTool("finance_chat_tool", {
      userId,
      userMessage: message,
      toolOutputs: JSON.stringify(toolOutputs),
      ragContext: ragResult.context || "",
      chatHistory: JSON.stringify(chatHistory || []),
    });

    res.json(chatResult);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/finance/dashboard
 * Get all dashboard data in one call
 */
export async function getDashboard(req, res) {
  try {
    const userId = req.userId;

    // Run spending analysis and subscription detection in parallel
    const [spendingResult, subscriptionResult] = await Promise.all([
      callMCPTool("spending_analyzer_tool", { userId, period: "monthly" }),
      callMCPTool("subscription_detector_tool", { userId, months: 2 }),
    ]);

    res.json({
      success: true,
      spending: spendingResult,
      subscriptions: subscriptionResult,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/finance/transactions
 * Get user transactions with optional filters
 */
export async function getTransactions(req, res) {
  try {
    const { month, category, type, limit = 50, page = 1 } = req.query;

    const filter = { userId: req.userId };
    if (month) filter.month = month;
    if (category) filter.category = category;
    if (type) filter.type = type;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      transactions,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/finance/chat-history
 * Get user's chat history
 */
export async function getChatHistory(req, res) {
  try {
    const ChatHistory = mongoose.model("ChatHistory");
    const history = await ChatHistory.findOne({ userId: req.userId });

    res.json({
      success: true,
      messages: history?.messages || [],
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/finance/agent
 * ========================
 * LangGraph ReAct Agent endpoint — returns full result after completion.
 */
export async function agentChat(req, res) {
  try {
    const { message } = req.body;
    const userId = req.userId;

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    const user = await mongoose.model("User").findById(userId).lean();

    const result = await runFinanceAgent({
      userId,
      userMessage:   message,
      riskProfile:   user?.riskProfile   || "moderate",
      monthlyIncome: user?.monthlyIncome || 0,
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/finance/agent/stream
 * ==============================
 * Server-Sent Events endpoint.
 * Streams agent reasoning steps to the frontend in real-time as they happen.
 *
 * Event types emitted:
 *   { type: "start",      message }
 *   { type: "tool_start", tool, label, icon, step }
 *   { type: "tool_done",  tool, label, icon, step, resultSummary }
 *   { type: "thinking",   message }
 *   { type: "done",       response, actionItems, toolsUsed, reasoningSteps }
 *   { type: "error",      error }
 */
export async function agentStream(req, res) {
  const { message } = req.query;
  const userId = req.userId;

  if (!message) {
    return res.status(400).json({ error: "Message is required." });
  }

  // ── Set up SSE headers ──────────────────────────────────────────────────────
  res.setHeader("Content-Type",  "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection",    "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // Disable nginx buffering
  res.flushHeaders();

  // Helper to send an SSE event
  function emit(data) {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  // Keep-alive ping every 15s so the connection doesn't time out
  const keepAlive = setInterval(() => res.write(": ping\n\n"), 15000);

  try {
    const user = await mongoose.model("User").findById(userId).lean();

    emit({ type: "start", message: "Agent is analyzing your question…" });

    // Run agent with streaming callback
    await runFinanceAgentStream({
      userId,
      userMessage:   message,
      riskProfile:   user?.riskProfile   || "moderate",
      monthlyIncome: user?.monthlyIncome || 0,
      onEvent: emit,   // ← pass the SSE emitter into the agent
    });

  } catch (error) {
    emit({ type: "error", error: error.message });
  } finally {
    clearInterval(keepAlive);
    res.end();
  }
}
