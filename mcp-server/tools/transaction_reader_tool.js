/**
 * TOOL 1: transaction_reader_tool
 * ================================
 * PURPOSE:
 *   Read uploaded CSV transaction data, parse it into structured objects,
 *   categorize each transaction, and store everything in MongoDB.
 *
 * INPUT:
 *   - csvData: Raw CSV string (from file upload)
 *   - userId: The user's ID to associate transactions with
 *
 * OUTPUT:
 *   - Parsed transactions array
 *   - Summary (total income, total expenses, category breakdown)
 *   - MongoDB storage confirmation
 *
 * WHEN AGENT USES IT:
 *   When user uploads a CSV file or asks "analyze my transactions"
 */

import { parse } from "csv-parse/sync";
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

// MongoDB Transaction Schema
const transactionSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  date: { type: Date, required: true },
  description: { type: String, required: true },
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  type: { type: String, enum: ["credit", "debit"], required: true },
  month: { type: String }, // "2024-01" format for easy grouping
  dayOfWeek: { type: String }, // "Monday", "Saturday" etc.
  isWeekend: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

// Get or create the Transaction model
const Transaction =
  mongoose.models.Transaction ||
  mongoose.model("Transaction", transactionSchema);

/**
 * Connect to MongoDB if not already connected
 */
async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

/**
 * Detect category from transaction description
 * This is a simple keyword-based categorizer
 */
function detectCategory(description, existingCategory) {
  // If category already provided in CSV, use it
  if (existingCategory && existingCategory.trim()) {
    return existingCategory.trim();
  }

  const desc = description.toLowerCase();

  // Category detection rules
  const categoryRules = [
    { keywords: ["netflix", "hulu", "disney", "hbo", "prime video", "youtube premium", "spotify", "apple music"], category: "Entertainment" },
    { keywords: ["grocery", "supermarket", "whole foods", "trader joe", "walmart", "costco", "safeway"], category: "Food" },
    { keywords: ["restaurant", "cafe", "coffee", "starbucks", "mcdonald", "burger", "pizza", "sushi", "dining"], category: "Food" },
    { keywords: ["uber", "lyft", "gas", "fuel", "parking", "metro", "transit", "transport"], category: "Transport" },
    { keywords: ["electric", "water", "internet", "phone", "utility", "bill", "comcast", "at&t", "verizon"], category: "Utilities" },
    { keywords: ["amazon", "ebay", "shopping", "clothing", "store", "mall", "target"], category: "Shopping" },
    { keywords: ["gym", "fitness", "pharmacy", "doctor", "hospital", "health", "medical"], category: "Health" },
    { keywords: ["salary", "payroll", "deposit", "income", "freelance", "payment received"], category: "Income" },
    { keywords: ["adobe", "microsoft", "software", "subscription", "saas"], category: "Software" },
    { keywords: ["course", "udemy", "coursera", "education", "book", "learning"], category: "Education" },
    { keywords: ["savings", "transfer", "investment", "mutual fund", "sip"], category: "Savings" },
    { keywords: ["rent", "mortgage", "lease", "housing"], category: "Housing" },
  ];

  for (const rule of categoryRules) {
    if (rule.keywords.some((keyword) => desc.includes(keyword))) {
      return rule.category;
    }
  }

  return "Other";
}

/**
 * Main tool function
 */
export async function transactionReaderTool({ csvData, userId }) {
  try {
    await connectDB();

    // Parse CSV data
    const records = parse(csvData, {
      columns: true,           // Use first row as column headers
      skip_empty_lines: true,
      trim: true,
    });

    if (!records || records.length === 0) {
      return { success: false, error: "No transactions found in CSV" };
    }

    const parsedTransactions = [];
    const errors = [];

    // Process each CSV row
    for (let i = 0; i < records.length; i++) {
      const row = records[i];

      try {
        const date = new Date(row.date);
        const amount = parseFloat(row.amount);

        if (isNaN(date.getTime())) {
          errors.push(`Row ${i + 1}: Invalid date "${row.date}"`);
          continue;
        }

        if (isNaN(amount)) {
          errors.push(`Row ${i + 1}: Invalid amount "${row.amount}"`);
          continue;
        }

        const dayOfWeek = date.toLocaleDateString("en-US", { weekday: "long" });
        const isWeekend = ["Saturday", "Sunday"].includes(dayOfWeek);
        const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

        const transaction = {
          userId,
          date,
          description: row.description || row.Description || "Unknown",
          amount,
          category: detectCategory(
            row.description || row.Description || "",
            row.category || row.Category
          ),
          type: (row.type || row.Type || "debit").toLowerCase(),
          month,
          dayOfWeek,
          isWeekend,
        };

        parsedTransactions.push(transaction);
      } catch (rowError) {
        errors.push(`Row ${i + 1}: ${rowError.message}`);
      }
    }

    // Delete existing transactions for this user (fresh upload)
    await Transaction.deleteMany({ userId });

    // Insert all parsed transactions
    const inserted = await Transaction.insertMany(parsedTransactions);

    // Calculate summary statistics
    const summary = calculateSummary(parsedTransactions);

    return {
      success: true,
      message: `Successfully processed ${inserted.length} transactions`,
      transactionCount: inserted.length,
      errors: errors.length > 0 ? errors : undefined,
      summary,
      // Return first 10 transactions as preview
      preview: parsedTransactions.slice(0, 10).map((t) => ({
        date: t.date.toISOString().split("T")[0],
        description: t.description,
        amount: t.amount,
        category: t.category,
        type: t.type,
      })),
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Calculate summary statistics from transactions
 */
function calculateSummary(transactions) {
  const income = transactions
    .filter((t) => t.type === "credit")
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = transactions
    .filter((t) => t.type === "debit")
    .reduce((sum, t) => sum + t.amount, 0);

  // Group by category
  const categoryBreakdown = {};
  transactions
    .filter((t) => t.type === "debit")
    .forEach((t) => {
      if (!categoryBreakdown[t.category]) {
        categoryBreakdown[t.category] = { total: 0, count: 0 };
      }
      categoryBreakdown[t.category].total += t.amount;
      categoryBreakdown[t.category].count += 1;
    });

  // Group by month
  const monthlyBreakdown = {};
  transactions.forEach((t) => {
    if (!monthlyBreakdown[t.month]) {
      monthlyBreakdown[t.month] = { income: 0, expenses: 0 };
    }
    if (t.type === "credit") {
      monthlyBreakdown[t.month].income += t.amount;
    } else {
      monthlyBreakdown[t.month].expenses += t.amount;
    }
  });

  return {
    totalIncome: Math.round(income * 100) / 100,
    totalExpenses: Math.round(expenses * 100) / 100,
    netSavings: Math.round((income - expenses) * 100) / 100,
    savingsRate: income > 0 ? Math.round(((income - expenses) / income) * 100) : 0,
    transactionCount: transactions.length,
    categoryBreakdown,
    monthlyBreakdown,
    dateRange: {
      from: transactions[0]?.date,
      to: transactions[transactions.length - 1]?.date,
    },
  };
}
