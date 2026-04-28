/**
 * Agent Tool Wrappers
 * ====================
 * Wraps each MCP tool as a LangChain DynamicStructuredTool so the
 * LangGraph ReAct agent can call them autonomously.
 *
 * Each tool has:
 *  - name        : unique identifier the LLM uses to call it
 *  - description : natural language description so the LLM knows WHEN to use it
 *  - schema      : Zod schema for input validation
 *  - func        : the actual implementation (calls MCP tool functions directly)
 */

import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

// Import MCP tool functions directly (no subprocess needed inside the agent)
import { transactionReaderTool }   from "../../mcp-server/tools/transaction_reader_tool.js";
import { subscriptionDetectorTool } from "../../mcp-server/tools/subscription_detector_tool.js";
import { spendingAnalyzerTool }    from "../../mcp-server/tools/spending_analyzer_tool.js";
import { budgetPlannerTool }       from "../../mcp-server/tools/budget_planner_tool.js";
import { investmentAdvisorTool }   from "../../mcp-server/tools/investment_advisor_tool.js";
import { ragRetrieverTool }        from "../../mcp-server/tools/rag_retriever_tool.js";

// ─────────────────────────────────────────────────────────────────────────────
// TOOL 1 — transaction_reader_tool
// ─────────────────────────────────────────────────────────────────────────────
export const transactionReaderAgentTool = new DynamicStructuredTool({
  name: "transaction_reader_tool",
  description:
    "Use this tool FIRST when the user uploads a CSV or mentions their transactions. " +
    "Parses raw CSV data, auto-categorizes each transaction, and stores everything in MongoDB. " +
    "Returns a summary with total income, expenses, savings rate, and category breakdown.",
  schema: z.object({
    csvData: z.string().describe("Raw CSV content as a string"),
    userId:  z.string().describe("User ID to associate transactions with"),
  }),
  func: async ({ csvData, userId }) => {
    const result = await transactionReaderTool({ csvData, userId });
    return JSON.stringify(result);
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// TOOL 2 — subscription_detector_tool
// ─────────────────────────────────────────────────────────────────────────────
export const subscriptionDetectorAgentTool = new DynamicStructuredTool({
  name: "subscription_detector_tool",
  description:
    "Use this tool when the user asks about subscription leaks, recurring charges, " +
    "money leaking, or wants to know what services they are paying for. " +
    "Detects Netflix, Spotify, Adobe, gym memberships, and any unknown recurring payments. " +
    "Returns monthly/annual cost and cancellation recommendations.",
  schema: z.object({
    userId: z.string().describe("User ID to fetch transactions for"),
    months: z.number().optional().default(2).describe("Months of history to scan"),
  }),
  func: async ({ userId, months }) => {
    const result = await subscriptionDetectorTool({ userId, months });
    return JSON.stringify(result);
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// TOOL 3 — spending_analyzer_tool
// ─────────────────────────────────────────────────────────────────────────────
export const spendingAnalyzerAgentTool = new DynamicStructuredTool({
  name: "spending_analyzer_tool",
  description:
    "Use this tool when the user asks about their spending habits, where their money goes, " +
    "overspending categories, weekend vs weekday spending, or monthly trends. " +
    "Returns category breakdown, behavioral insights, and spending health status.",
  schema: z.object({
    userId: z.string().describe("User ID to analyze"),
    period: z.string().optional().default("monthly").describe("weekly | monthly | yearly"),
  }),
  func: async ({ userId, period }) => {
    const result = await spendingAnalyzerTool({ userId, period });
    return JSON.stringify(result);
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// TOOL 4 — budget_planner_tool
// ─────────────────────────────────────────────────────────────────────────────
export const budgetPlannerAgentTool = new DynamicStructuredTool({
  name: "budget_planner_tool",
  description:
    "Use this tool when the user asks to create a budget, allocate their income, " +
    "or follow the 50/30/20 rule. Requires monthly income. " +
    "Returns budget allocations for needs/wants/savings with actual vs budget comparison.",
  schema: z.object({
    userId:        z.string().describe("User ID"),
    monthlyIncome: z.number().describe("Monthly take-home income"),
    savingsGoal:   z.number().optional().default(20).describe("Target savings % (default 20)"),
  }),
  func: async ({ userId, monthlyIncome, savingsGoal }) => {
    const result = await budgetPlannerTool({ userId, monthlyIncome, savingsGoal });
    return JSON.stringify(result);
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// TOOL 5 — investment_advisor_tool
// ─────────────────────────────────────────────────────────────────────────────
export const investmentAdvisorAgentTool = new DynamicStructuredTool({
  name: "investment_advisor_tool",
  description:
    "Use this tool when the user asks about investing, SIP, mutual funds, index funds, " +
    "FD, ELSS, or how to grow their savings. " +
    "Returns a personalized portfolio allocation, projected returns, and a step-by-step action plan.",
  schema: z.object({
    userId:          z.string().describe("User ID"),
    monthlySavings:  z.number().describe("Amount available to invest per month"),
    riskProfile:     z.enum(["conservative", "moderate", "aggressive"]).describe("Risk tolerance"),
    investmentGoal:  z.string().optional().default("wealth").describe("retirement | house | education | wealth"),
    timeHorizon:     z.number().optional().default(10).describe("Investment horizon in years"),
  }),
  func: async ({ userId, monthlySavings, riskProfile, investmentGoal, timeHorizon }) => {
    const result = await investmentAdvisorTool({ userId, monthlySavings, riskProfile, investmentGoal, timeHorizon });
    return JSON.stringify(result);
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// TOOL 6 — rag_retriever_tool
// ─────────────────────────────────────────────────────────────────────────────
export const ragRetrieverAgentTool = new DynamicStructuredTool({
  name: "rag_retriever_tool",
  description:
    "Use this tool to retrieve relevant financial knowledge before answering any question. " +
    "Searches the knowledge base (budgeting guides, SIP docs, tax saving tips) using vector similarity. " +
    "Always call this before giving financial advice to ground your answer in accurate information.",
  schema: z.object({
    query:  z.string().describe("The user question or topic to search for"),
    userId: z.string().optional().describe("User ID for personalized context"),
    topK:   z.number().optional().default(4).describe("Number of chunks to retrieve"),
  }),
  func: async ({ query, userId, topK }) => {
    const result = await ragRetrieverTool({ query, userId, topK });
    // Return just the context string to keep token count low
    return result.context || "No relevant documents found.";
  },
});

// Export all tools as an array for easy registration
export const ALL_AGENT_TOOLS = [
  transactionReaderAgentTool,
  subscriptionDetectorAgentTool,
  spendingAnalyzerAgentTool,
  budgetPlannerAgentTool,
  investmentAdvisorAgentTool,
  ragRetrieverAgentTool,
];
