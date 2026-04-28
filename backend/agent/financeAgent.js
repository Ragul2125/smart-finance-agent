/**
 * Finance ReAct Agent
 * ====================
 * A LangGraph ReAct (Reasoning + Acting) agent that autonomously:
 *  1. Reads the user's question
 *  2. Reasons about which tools to call
 *  3. Calls tools in the right order
 *  4. Reflects on results
 *  5. Loops until it has enough information
 *  6. Generates a final personalized answer
 *
 * This replaces the manual keyword-matching approach in financeController.js
 * with true autonomous reasoning.
 *
 * Flow:
 *   User message → Agent thinks → calls tool → observes result →
 *   thinks again → calls another tool → ... → final answer
 */

import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, AIMessage, SystemMessage } from "@langchain/core/messages";
import { MemorySaver } from "@langchain/langgraph";
import mongoose from "mongoose";
import { ALL_AGENT_TOOLS } from "./tools.js";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

// ── Chat history schema (reuse from finance_chat_tool) ────────────────────────
const chatHistorySchema = new mongoose.Schema({
  userId:   { type: String, required: true, index: true },
  messages: [{
    role:      { type: String, enum: ["user", "assistant", "system"] },
    content:   String,
    timestamp: { type: Date, default: Date.now },
  }],
  updatedAt: { type: Date, default: Date.now },
});

const ChatHistory =
  mongoose.models.ChatHistory ||
  mongoose.model("ChatHistory", chatHistorySchema);

// ── In-memory checkpointer for conversation continuity ────────────────────────
// Each userId gets its own thread so the agent remembers context
const memorySaver = new MemorySaver();

// ── Gemini model ──────────────────────────────────────────────────────────────
function createModel() {
  return new ChatGoogleGenerativeAI({
    model:       "gemini-1.5-flash",
    apiKey:      process.env.GEMINI_API_KEY,
    temperature: 0.3,   // Lower = more consistent tool-calling decisions
    maxOutputTokens: 2000,
  });
}

// ── System prompt ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are a Smart Finance Copilot — an expert AI agent that helps users understand and improve their personal finances.

You have access to 6 specialized tools. Use them intelligently:

TOOL USAGE STRATEGY:
- For ANY finance question: ALWAYS call rag_retriever_tool first to get relevant knowledge
- For spending/money questions: call spending_analyzer_tool
- For subscription/leak questions: call subscription_detector_tool  
- For budget questions: call budget_planner_tool (you need monthlyIncome from the user or their profile)
- For investment questions: call investment_advisor_tool
- For CSV uploads: call transaction_reader_tool first

REASONING RULES:
1. Think step by step before calling any tool
2. Call tools in logical order (retrieve knowledge → analyze data → synthesize answer)
3. After getting tool results, reflect: "Do I have enough information to answer?"
4. If not, call another relevant tool
5. Maximum 4 tool calls per response to stay efficient

RESPONSE FORMAT:
- Start with a direct answer referencing specific numbers from tool results
- List 2-3 concrete action items
- Be warm, encouraging, and non-judgmental
- Keep responses under 300 words unless the user asks for detail

IMPORTANT:
- Always use the userId provided in the conversation context for tool calls
- If you don't have transaction data, tell the user to upload their CSV first
- Never make up numbers — only use data from tool results`;

// ── Agent factory ─────────────────────────────────────────────────────────────
let agentInstance = null;

function getAgent() {
  if (agentInstance) return agentInstance;

  agentInstance = createReactAgent({
    llm:           createModel(),
    tools:         ALL_AGENT_TOOLS,
    checkpointSaver: memorySaver,
    messageModifier: SYSTEM_PROMPT,
  });

  return agentInstance;
}

// ── Tool metadata for UI display ─────────────────────────────────────────────
const TOOL_META = {
  transaction_reader_tool:    { icon: "📄", label: "Reading Transactions",      color: "blue"   },
  subscription_detector_tool: { icon: "🔔", label: "Detecting Subscriptions",   color: "yellow" },
  spending_analyzer_tool:     { icon: "📊", label: "Analyzing Spending",        color: "violet" },
  budget_planner_tool:        { icon: "📋", label: "Planning Budget",           color: "green"  },
  investment_advisor_tool:    { icon: "📈", label: "Advising Investments",      color: "blue"   },
  rag_retriever_tool:         { icon: "🔍", label: "Searching Knowledge Base",  color: "violet" },
};

// ── Main agent runner ─────────────────────────────────────────────────────────

/**
 * Run the finance agent for a user message.
 * Returns the final response + reasoning trace.
 */
export async function runFinanceAgent({ userId, userMessage, riskProfile = "moderate", monthlyIncome = 0 }) {
  return runFinanceAgentStream({ userId, userMessage, riskProfile, monthlyIncome, onEvent: null });
}

/**
 * Run the finance agent with optional SSE streaming.
 * When onEvent is provided, emits real-time events for each tool call.
 *
 * @param {Function|null} onEvent - SSE emitter function, or null for batch mode
 */
export async function runFinanceAgentStream({ userId, userMessage, riskProfile = "moderate", monthlyIncome = 0, onEvent = null }) {
  const agent = getAgent();

  const contextualMessage =
    `[User Context: userId="${userId}", riskProfile="${riskProfile}", monthlyIncome=${monthlyIncome}]\n\n` +
    userMessage;

  const config = {
    configurable: { thread_id: `user_${userId}` },
    recursionLimit: 10,
  };

  const reasoningSteps = [];
  const toolsUsed      = [];
  let   stepIndex      = 0;

  try {
    const stream = await agent.stream(
      { messages: [new HumanMessage(contextualMessage)] },
      { ...config, streamMode: "values" }
    );

    let lastMessages = [];

    for await (const chunk of stream) {
      lastMessages = chunk.messages;

      for (const msg of chunk.messages) {
        // ── Agent decided to call a tool ──────────────────────────────────
        if (msg._getType?.() === "ai" && msg.tool_calls?.length > 0) {
          for (const tc of msg.tool_calls) {
            const meta = TOOL_META[tc.name] || { icon: "🔧", label: tc.name, color: "violet" };
            stepIndex++;

            const step = {
              type:   "tool_call",
              tool:   tc.name,
              label:  meta.label,
              icon:   meta.icon,
              color:  meta.color,
              step:   stepIndex,
              status: "calling",
            };
            reasoningSteps.push(step);
            if (!toolsUsed.includes(tc.name)) toolsUsed.push(tc.name);

            // 🔴 EMIT: tool is starting
            onEvent?.({ type: "tool_start", ...step });
          }
        }

        // ── Tool result came back ─────────────────────────────────────────
        if (msg._getType?.() === "tool") {
          const lastStep = reasoningSteps.findLast((s) => s.status === "calling");
          if (lastStep) {
            lastStep.status = "done";
            try {
              const parsed = JSON.parse(msg.content);
              lastStep.resultSummary = parsed.success === false
                ? `Error: ${parsed.error}`
                : summarizeToolResult(lastStep.tool, parsed);
            } catch {
              lastStep.resultSummary = "Result received";
            }

            // 🟢 EMIT: tool finished with result
            onEvent?.({ type: "tool_done", ...lastStep });
          }
        }

        // ── Agent is thinking (intermediate AI message) ───────────────────
        if (msg._getType?.() === "ai" && !msg.tool_calls?.length && msg.content) {
          onEvent?.({ type: "thinking", message: "Synthesizing final answer…" });
        }
      }
    }

    // Final answer
    const finalMsg = lastMessages
      .filter((m) => m._getType?.() === "ai" && !m.tool_calls?.length)
      .pop();

    const finalResponse = finalMsg?.content || "I couldn't generate a response. Please try again.";
    const actionItems   = extractActionItems(finalResponse);

    await saveChatHistory(userId, userMessage, finalResponse);

    const result = {
      success:        true,
      response:       finalResponse,
      actionItems,
      reasoningSteps,
      toolsUsed,
      agentMode:      true,
    };

    // 🏁 EMIT: all done
    onEvent?.({ type: "done", ...result });

    return result;

  } catch (error) {
    console.error("Agent error:", error.message);
    const result = {
      success:     false,
      response:    `I encountered an error: ${error.message}. Please try again.`,
      actionItems: [],
      reasoningSteps,
      toolsUsed,
      agentMode:   true,
      error:       error.message,
    };
    onEvent?.({ type: "error", error: error.message });
    return result;
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Create a short human-readable summary of a tool result
 */
function summarizeToolResult(toolName, result) {
  switch (toolName) {
    case "subscription_detector_tool":
      return `Found ${result.totalSubscriptions || 0} subscriptions costing $${result.totalMonthlySubscriptionCost || 0}/mo`;
    case "spending_analyzer_tool":
      return `Total expenses: $${result.summary?.totalExpenses || 0}, savings rate: ${result.summary?.savingsRate || 0}%`;
    case "budget_planner_tool":
      return `Budget created: $${result.allocations?.needs?.amount || 0} needs / $${result.allocations?.wants?.amount || 0} wants / $${result.allocations?.savings?.amount || 0} savings`;
    case "investment_advisor_tool":
      return `${result.portfolio?.label || "Portfolio"} — projected $${result.targetProjection?.futureValue?.toLocaleString() || 0} in ${result.timeHorizon || 10} years`;
    case "rag_retriever_tool":
      return `Retrieved ${result.totalChunksFound || 0} relevant knowledge chunks`;
    case "transaction_reader_tool":
      return `Processed ${result.transactionCount || 0} transactions`;
    default:
      return "Completed";
  }
}

/**
 * Extract action items from the AI response text
 */
function extractActionItems(response) {
  const items = [];
  const lines = response.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (
      /^[\d]+\.|^[-•*✓→]|^(Cancel|Start|Open|Set up|Review|Cut|Save|Invest|Transfer|Automate|Build|Stop|Switch)/i.test(trimmed) &&
      trimmed.length > 10 && trimmed.length < 200
    ) {
      items.push(trimmed.replace(/^[\d]+\.|^[-•*✓→]\s*/, "").trim());
    }
  }
  return items.slice(0, 5);
}

/**
 * Save conversation to MongoDB
 */
async function saveChatHistory(userId, userMessage, aiResponse) {
  try {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI);
    }
    await ChatHistory.findOneAndUpdate(
      { userId },
      {
        $push: {
          messages: [
            { role: "user",      content: userMessage, timestamp: new Date() },
            { role: "assistant", content: aiResponse,  timestamp: new Date() },
          ],
        },
        $set: { updatedAt: new Date() },
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error("Failed to save chat history:", err.message);
  }
}
