/**
 * MCP SERVER - Smart Finance Agent
 * =================================
 * This is the main MCP (Model Context Protocol) server.
 * It registers all 7 finance tools and exposes them to the AI agent.
 *
 * The MCP server acts as a bridge between the AI model and the tools.
 * When the AI decides it needs to use a tool, it calls this server.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import dotenv from "dotenv";

// Import all 7 MCP tools
import { transactionReaderTool } from "./tools/transaction_reader_tool.js";
import { subscriptionDetectorTool } from "./tools/subscription_detector_tool.js";
import { spendingAnalyzerTool } from "./tools/spending_analyzer_tool.js";
import { budgetPlannerTool } from "./tools/budget_planner_tool.js";
import { investmentAdvisorTool } from "./tools/investment_advisor_tool.js";
import { ragRetrieverTool } from "./tools/rag_retriever_tool.js";
import { financeChatTool } from "./tools/finance_chat_tool.js";

dotenv.config({ path: "../.env" });

// Create the MCP server instance
const server = new McpServer({
  name: "smart-finance-agent",
  version: "1.0.0",
});

// ============================================================
// TOOL 1: transaction_reader_tool
// Purpose: Read CSV transactions and store in MongoDB
// ============================================================
server.tool(
  "transaction_reader_tool",
  "Read uploaded CSV transactions, parse them, and store in MongoDB. Returns parsed transaction data with categories and totals.",
  {
    csvData: z.string().describe("Raw CSV content as a string"),
    userId: z.string().describe("User ID to associate transactions with"),
  },
  async ({ csvData, userId }) => {
    const result = await transactionReaderTool({ csvData, userId });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// ============================================================
// TOOL 2: subscription_detector_tool
// Purpose: Detect recurring subscription payments (leaks)
// ============================================================
server.tool(
  "subscription_detector_tool",
  "Analyze transactions to detect recurring subscription payments like Netflix, Spotify, Amazon Prime. Returns a leak report with monthly cost and cancellation recommendations.",
  {
    userId: z.string().describe("User ID to fetch transactions for"),
    months: z
      .number()
      .optional()
      .default(2)
      .describe("Number of months to analyze"),
  },
  async ({ userId, months }) => {
    const result = await subscriptionDetectorTool({ userId, months });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// ============================================================
// TOOL 3: spending_analyzer_tool
// Purpose: Analyze spending patterns and behavior
// ============================================================
server.tool(
  "spending_analyzer_tool",
  "Analyze user spending patterns across categories (food, shopping, entertainment). Identifies overspending areas, weekend spending spikes, and behavioral insights.",
  {
    userId: z.string().describe("User ID to analyze spending for"),
    period: z
      .string()
      .optional()
      .default("monthly")
      .describe("Analysis period: weekly, monthly, or yearly"),
  },
  async ({ userId, period }) => {
    const result = await spendingAnalyzerTool({ userId, period });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// ============================================================
// TOOL 4: budget_planner_tool
// Purpose: Generate a personalized monthly budget
// ============================================================
server.tool(
  "budget_planner_tool",
  "Generate a personalized monthly budget using the 50/30/20 rule based on user income and spending history. Returns budget allocations for needs, wants, and savings.",
  {
    userId: z.string().describe("User ID to create budget for"),
    monthlyIncome: z
      .number()
      .describe("User monthly income in dollars/rupees"),
    savingsGoal: z
      .number()
      .optional()
      .describe("Target savings percentage (default: 20)"),
  },
  async ({ userId, monthlyIncome, savingsGoal }) => {
    const result = await budgetPlannerTool({
      userId,
      monthlyIncome,
      savingsGoal,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// ============================================================
// TOOL 5: investment_advisor_tool
// Purpose: Suggest investments based on risk profile
// ============================================================
server.tool(
  "investment_advisor_tool",
  "Suggest personalized investment options (SIP, FD, Index Funds, ELSS) based on user risk profile, available savings, and financial goals.",
  {
    userId: z.string().describe("User ID"),
    monthlySavings: z
      .number()
      .describe("Amount available for investment per month"),
    riskProfile: z
      .enum(["conservative", "moderate", "aggressive"])
      .describe("User risk tolerance level"),
    investmentGoal: z
      .string()
      .optional()
      .describe("Investment goal: retirement, house, education, wealth"),
    timeHorizon: z
      .number()
      .optional()
      .describe("Investment time horizon in years"),
  },
  async ({ userId, monthlySavings, riskProfile, investmentGoal, timeHorizon }) => {
    const result = await investmentAdvisorTool({
      userId,
      monthlySavings,
      riskProfile,
      investmentGoal,
      timeHorizon,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// ============================================================
// TOOL 6: rag_retriever_tool
// Purpose: Retrieve relevant finance docs using Vector Search
// ============================================================
server.tool(
  "rag_retriever_tool",
  "Retrieve relevant financial knowledge from MongoDB Atlas Vector Search. Searches through budgeting guides, SIP docs, tax saving tips, and user transaction summaries to find the most relevant context.",
  {
    query: z.string().describe("The user question or search query"),
    userId: z
      .string()
      .optional()
      .describe("User ID to include personal transaction context"),
    topK: z
      .number()
      .optional()
      .default(5)
      .describe("Number of relevant chunks to retrieve"),
  },
  async ({ query, userId, topK }) => {
    const result = await ragRetrieverTool({ query, userId, topK });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// ============================================================
// TOOL 7: finance_chat_tool
// Purpose: Combine all tool outputs and answer user naturally
// ============================================================
server.tool(
  "finance_chat_tool",
  "The main conversational tool. Combines outputs from other tools and generates a natural, personalized financial response. This is the final tool called to produce the user-facing answer.",
  {
    userId: z.string().describe("User ID"),
    userMessage: z.string().describe("The user's original question or message"),
    toolOutputs: z
      .string()
      .optional()
      .describe("JSON string of outputs from other tools already called"),
    ragContext: z
      .string()
      .optional()
      .describe("Retrieved context from RAG retriever"),
    chatHistory: z
      .string()
      .optional()
      .describe("Previous conversation history as JSON string"),
  },
  async ({ userId, userMessage, toolOutputs, ragContext, chatHistory }) => {
    const result = await financeChatTool({
      userId,
      userMessage,
      toolOutputs,
      ragContext,
      chatHistory,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// Start the MCP server using stdio transport
// This allows the backend to communicate with MCP via stdin/stdout
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Smart Finance MCP Server running on stdio");
}

main().catch((error) => {
  console.error("MCP Server error:", error);
  process.exit(1);
});
