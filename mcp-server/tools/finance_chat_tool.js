/**
 * TOOL 7: finance_chat_tool
 * ===========================
 * PURPOSE:
 *   The final orchestration tool. Combines outputs from all other tools
 *   and RAG context to generate a natural, personalized, and actionable
 *   financial response for the user.
 *
 * INPUT:
 *   - userId: The user's ID
 *   - userMessage: The user's original question
 *   - toolOutputs: JSON string of outputs from other tools already called
 *   - ragContext: Retrieved context from rag_retriever_tool
 *   - chatHistory: Previous conversation as JSON string
 *
 * OUTPUT:
 *   - Natural language response
 *   - Structured action items
 *   - Saved to chat_history collection
 *
 * WHEN AGENT USES IT:
 *   Always called last - after all relevant tools have been called.
 *   This is the tool that produces the final user-facing answer.
 */

import mongoose from "mongoose";
import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

// Chat history schema
const chatHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  messages: [
    {
      role: { type: String, enum: ["user", "assistant", "system"] },
      content: String,
      timestamp: { type: Date, default: Date.now },
    },
  ],
  updatedAt: { type: Date, default: Date.now },
});

const ChatHistory =
  mongoose.models.ChatHistory ||
  mongoose.model("ChatHistory", chatHistorySchema);

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

/**
 * Build the system prompt for the finance AI
 */
function buildSystemPrompt() {
  return `You are a Smart Finance Copilot - a friendly, expert personal finance advisor.

Your personality:
- Warm, encouraging, and non-judgmental about money mistakes
- Data-driven: always reference specific numbers from the user's data
- Actionable: every response ends with clear next steps
- Concise: no fluff, get to the point

Your expertise:
- Personal budgeting and expense management
- Subscription and spending leak detection
- Investment planning (SIP, Index Funds, FD, ELSS)
- Tax saving strategies
- Emergency fund planning
- Debt management

Response format:
1. Start with a direct answer to the question
2. Reference specific numbers from their transaction data
3. Provide 2-3 actionable recommendations
4. End with an encouraging note

Always:
- Use the user's actual spending data when available
- Be specific with dollar/rupee amounts
- Prioritize high-impact actions first
- Mention if they should consult a certified financial advisor for complex decisions

Never:
- Give generic advice without referencing their data
- Be preachy or judgmental
- Overwhelm with too many options at once`;
}

/**
 * Build the user prompt combining all context
 */
function buildUserPrompt(userMessage, toolOutputs, ragContext, chatHistory) {
  let prompt = `User Question: ${userMessage}\n\n`;

  if (ragContext && ragContext.trim()) {
    prompt += `=== RELEVANT FINANCIAL KNOWLEDGE ===\n${ragContext}\n\n`;
  }

  if (toolOutputs) {
    try {
      const outputs = JSON.parse(toolOutputs);
      prompt += `=== USER'S FINANCIAL DATA (from analysis tools) ===\n`;

      if (outputs.transactions) {
        prompt += `Transaction Summary:\n${JSON.stringify(outputs.transactions, null, 2)}\n\n`;
      }
      if (outputs.subscriptions) {
        prompt += `Subscription Analysis:\n${JSON.stringify(outputs.subscriptions, null, 2)}\n\n`;
      }
      if (outputs.spending) {
        prompt += `Spending Analysis:\n${JSON.stringify(outputs.spending, null, 2)}\n\n`;
      }
      if (outputs.budget) {
        prompt += `Budget Plan:\n${JSON.stringify(outputs.budget, null, 2)}\n\n`;
      }
      if (outputs.investments) {
        prompt += `Investment Recommendations:\n${JSON.stringify(outputs.investments, null, 2)}\n\n`;
      }
    } catch {
      prompt += `Tool Data: ${toolOutputs}\n\n`;
    }
  }

  if (chatHistory) {
    try {
      const history = JSON.parse(chatHistory);
      if (history.length > 0) {
        prompt += `=== RECENT CONVERSATION CONTEXT ===\n`;
        history.slice(-4).forEach((msg) => {
          prompt += `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}\n`;
        });
        prompt += "\n";
      }
    } catch {
      // Ignore chat history parse errors
    }
  }

  prompt += `Please provide a helpful, personalized response based on the above data.`;
  return prompt;
}

/**
 * Call Gemini to generate the response.
 * Uses gemini-1.5-flash — fast, cheap, and great for finance Q&A.
 */
async function generateResponse(systemPrompt, userPrompt) {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
    systemInstruction: systemPrompt,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1000,
    },
  });

  const result = await model.generateContent(userPrompt);
  return result.response.text();
}

/**
 * Extract action items from the AI response
 */
function extractActionItems(response) {
  const actionItems = [];

  // Look for numbered lists or bullet points
  const lines = response.split("\n");
  lines.forEach((line) => {
    const trimmed = line.trim();
    // Match lines starting with numbers, bullets, or action words
    if (
      /^[\d]+\.|^[-•*]|^(Cancel|Start|Open|Set up|Review|Cut|Save|Invest|Transfer|Automate)/i.test(
        trimmed
      ) &&
      trimmed.length > 10
    ) {
      actionItems.push(trimmed.replace(/^[\d]+\.|^[-•*]\s*/, "").trim());
    }
  });

  return actionItems.slice(0, 5); // Return max 5 action items
}

/**
 * Main tool function
 */
export async function financeChatTool({
  userId,
  userMessage,
  toolOutputs,
  ragContext,
  chatHistory,
}) {
  try {
    await connectDB();

    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(
      userMessage,
      toolOutputs,
      ragContext,
      chatHistory
    );

    // Generate AI response
    let aiResponse;
    try {
      aiResponse = await generateResponse(systemPrompt, userPrompt);
    } catch (aiError) {
      // Fallback response if AI call fails
      aiResponse = `I analyzed your financial data. Here's what I found:\n\n${
        toolOutputs
          ? JSON.parse(toolOutputs)?.subscriptions?.insight ||
            JSON.parse(toolOutputs)?.spending?.behavioralInsights?.[0]?.message ||
            "Please check your dashboard for detailed insights."
          : "Please upload your transaction data to get personalized insights."
      }`;
    }

    // Extract action items from response
    const actionItems = extractActionItems(aiResponse);

    // Save to chat history
    await ChatHistory.findOneAndUpdate(
      { userId },
      {
        $push: {
          messages: [
            { role: "user", content: userMessage, timestamp: new Date() },
            { role: "assistant", content: aiResponse, timestamp: new Date() },
          ],
        },
        $set: { updatedAt: new Date() },
      },
      { upsert: true, new: true }
    );

    return {
      success: true,
      response: aiResponse,
      actionItems,
      userId,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      response: "I encountered an error processing your request. Please try again.",
    };
  }
}
