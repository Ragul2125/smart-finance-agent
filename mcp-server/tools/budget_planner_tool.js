/**
 * TOOL 4: budget_planner_tool
 * =============================
 * PURPOSE:
 *   Generate a personalized monthly budget using the 50/30/20 rule.
 *   Compares the recommended budget against actual spending and
 *   highlights where the user is over or under budget.
 *
 * INPUT:
 *   - userId: The user's ID
 *   - monthlyIncome: User's monthly take-home income
 *   - savingsGoal: Target savings percentage (default: 20)
 *
 * OUTPUT:
 *   - Budget allocations for Needs / Wants / Savings
 *   - Per-category budget limits
 *   - Actual vs budget comparison
 *   - Actionable recommendations
 *
 * WHEN AGENT USES IT:
 *   When user asks "create a budget for me" or "how should I allocate my money?"
 */

import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

const transactionSchema = new mongoose.Schema({
  userId: String,
  date: Date,
  description: String,
  amount: Number,
  category: String,
  type: String,
  month: String,
});

const Transaction =
  mongoose.models.Transaction ||
  mongoose.model("Transaction", transactionSchema);

// Budget model to persist the generated budget
const budgetSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  monthlyIncome: Number,
  savingsGoal: Number,
  needs: {
    allocated: Number,
    categories: mongoose.Schema.Types.Mixed,
  },
  wants: {
    allocated: Number,
    categories: mongoose.Schema.Types.Mixed,
  },
  savings: {
    allocated: Number,
    breakdown: mongoose.Schema.Types.Mixed,
  },
  actualSpending: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
});

const Budget =
  mongoose.models.Budget || mongoose.model("Budget", budgetSchema);

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

// Category classification: Needs vs Wants
const NEEDS_CATEGORIES = ["Housing", "Utilities", "Food", "Transport", "Health", "Insurance"];
const WANTS_CATEGORIES = ["Entertainment", "Shopping", "Software", "Education", "Dining Out"];
const SAVINGS_CATEGORIES = ["Savings", "Investment"];

/**
 * Classify a category as need, want, or savings
 */
function classifyCategory(category) {
  if (NEEDS_CATEGORIES.includes(category)) return "needs";
  if (WANTS_CATEGORIES.includes(category)) return "wants";
  if (SAVINGS_CATEGORIES.includes(category)) return "savings";
  return "wants"; // Default unknown to wants
}

/**
 * Generate recommended budget limits per category
 */
function generateCategoryLimits(income, needsTotal, wantsTotal) {
  return {
    needs: {
      Housing: Math.round(income * 0.25 * 100) / 100,       // 25% for housing
      Food: Math.round(income * 0.12 * 100) / 100,           // 12% for food
      Transport: Math.round(income * 0.08 * 100) / 100,      // 8% for transport
      Utilities: Math.round(income * 0.05 * 100) / 100,      // 5% for utilities
      Health: Math.round(income * 0.05 * 100) / 100,         // 5% for health
    },
    wants: {
      Entertainment: Math.round(income * 0.08 * 100) / 100,  // 8% for entertainment
      Shopping: Math.round(income * 0.10 * 100) / 100,       // 10% for shopping
      Dining: Math.round(income * 0.07 * 100) / 100,         // 7% for dining out
      Software: Math.round(income * 0.03 * 100) / 100,       // 3% for software/subscriptions
      Other: Math.round(income * 0.02 * 100) / 100,          // 2% for other wants
    },
  };
}

/**
 * Main tool function
 */
export async function budgetPlannerTool({ userId, monthlyIncome, savingsGoal = 20 }) {
  try {
    await connectDB();

    // Validate inputs
    if (!monthlyIncome || monthlyIncome <= 0) {
      return { success: false, error: "Please provide a valid monthly income." };
    }

    // Clamp savings goal between 10% and 50%
    const targetSavingsPct = Math.min(Math.max(savingsGoal, 10), 50);

    // ── 50/30/20 Rule Calculation ─────────────────────────────────
    // Adjust based on savings goal
    const savingsPct = targetSavingsPct;
    const remainingPct = 100 - savingsPct;
    const needsPct = Math.round(remainingPct * 0.625); // ~62.5% of remaining = needs
    const wantsPct = remainingPct - needsPct;           // rest = wants

    const needsAllocated = Math.round(monthlyIncome * (needsPct / 100) * 100) / 100;
    const wantsAllocated = Math.round(monthlyIncome * (wantsPct / 100) * 100) / 100;
    const savingsAllocated = Math.round(monthlyIncome * (savingsPct / 100) * 100) / 100;

    // ── Fetch Actual Spending ─────────────────────────────────────
    // Get last month's transactions for comparison
    const now = new Date();
    const lastMonth = `${now.getFullYear()}-${String(now.getMonth()).padStart(2, "0")}`;
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const recentTransactions = await Transaction.find({
      userId,
      type: "debit",
      month: { $in: [lastMonth, currentMonth] },
    });

    // Calculate actual spending by category
    const actualByCategory = {};
    recentTransactions.forEach((t) => {
      if (!actualByCategory[t.category]) {
        actualByCategory[t.category] = 0;
      }
      actualByCategory[t.category] += t.amount;
    });

    // If no recent data, use all transactions to estimate monthly average
    let actualSpending = actualByCategory;
    if (recentTransactions.length === 0) {
      const allTransactions = await Transaction.find({ userId, type: "debit" });
      const months = [...new Set(allTransactions.map((t) => t.month))].length || 1;

      allTransactions.forEach((t) => {
        if (!actualSpending[t.category]) actualSpending[t.category] = 0;
        actualSpending[t.category] += t.amount / months; // Monthly average
      });
    }

    // ── Classify Actual Spending ──────────────────────────────────
    let actualNeeds = 0;
    let actualWants = 0;
    let actualSavings = 0;

    Object.entries(actualSpending).forEach(([category, amount]) => {
      const type = classifyCategory(category);
      if (type === "needs") actualNeeds += amount;
      else if (type === "wants") actualWants += amount;
      else actualSavings += amount;
    });

    // ── Category Limits ───────────────────────────────────────────
    const categoryLimits = generateCategoryLimits(monthlyIncome, needsAllocated, wantsAllocated);

    // ── Budget vs Actual Comparison ───────────────────────────────
    const comparison = {
      needs: {
        budgeted: needsAllocated,
        actual: Math.round(actualNeeds * 100) / 100,
        difference: Math.round((needsAllocated - actualNeeds) * 100) / 100,
        status: actualNeeds > needsAllocated ? "over" : "under",
        overBy: actualNeeds > needsAllocated ? Math.round((actualNeeds - needsAllocated) * 100) / 100 : 0,
      },
      wants: {
        budgeted: wantsAllocated,
        actual: Math.round(actualWants * 100) / 100,
        difference: Math.round((wantsAllocated - actualWants) * 100) / 100,
        status: actualWants > wantsAllocated ? "over" : "under",
        overBy: actualWants > wantsAllocated ? Math.round((actualWants - wantsAllocated) * 100) / 100 : 0,
      },
      savings: {
        budgeted: savingsAllocated,
        actual: Math.round(actualSavings * 100) / 100,
        difference: Math.round((savingsAllocated - actualSavings) * 100) / 100,
        status: actualSavings < savingsAllocated ? "under" : "on_track",
      },
    };

    // ── Savings Breakdown ─────────────────────────────────────────
    const savingsBreakdown = {
      emergencyFund: Math.round(savingsAllocated * 0.4 * 100) / 100,   // 40% of savings
      investments: Math.round(savingsAllocated * 0.4 * 100) / 100,     // 40% of savings
      shortTermGoals: Math.round(savingsAllocated * 0.2 * 100) / 100,  // 20% of savings
    };

    // ── Recommendations ───────────────────────────────────────────
    const recommendations = [];

    if (comparison.needs.status === "over") {
      recommendations.push({
        priority: "high",
        area: "Needs",
        message: `You're overspending on needs by $${comparison.needs.overBy}. Review fixed expenses like subscriptions and utilities.`,
      });
    }

    if (comparison.wants.status === "over") {
      recommendations.push({
        priority: "high",
        area: "Wants",
        message: `Wants spending exceeds budget by $${comparison.wants.overBy}. Cut back on dining out and entertainment.`,
      });
    }

    if (comparison.savings.status === "under") {
      recommendations.push({
        priority: "medium",
        area: "Savings",
        message: `You're saving $${Math.abs(comparison.savings.difference)} less than your goal. Automate savings transfers on payday.`,
      });
    }

    recommendations.push({
      priority: "info",
      area: "Automation",
      message: `Set up auto-transfer of $${savingsAllocated} to savings on the 1st of each month.`,
    });

    recommendations.push({
      priority: "info",
      area: "Emergency Fund",
      message: `Build an emergency fund of $${(monthlyIncome * 3).toFixed(2)} (3 months of income) before investing.`,
    });

    // ── Save Budget to MongoDB ────────────────────────────────────
    await Budget.findOneAndUpdate(
      { userId },
      {
        userId,
        monthlyIncome,
        savingsGoal: targetSavingsPct,
        needs: { allocated: needsAllocated, categories: categoryLimits.needs },
        wants: { allocated: wantsAllocated, categories: categoryLimits.wants },
        savings: { allocated: savingsAllocated, breakdown: savingsBreakdown },
        actualSpending,
        createdAt: new Date(),
      },
      { upsert: true, new: true }
    );

    return {
      success: true,
      monthlyIncome,
      budgetRule: `${needsPct}/${wantsPct}/${savingsPct} (Needs/Wants/Savings)`,
      allocations: {
        needs: {
          percentage: needsPct,
          amount: needsAllocated,
          description: "Rent, groceries, utilities, transport, health",
          categoryLimits: categoryLimits.needs,
        },
        wants: {
          percentage: wantsPct,
          amount: wantsAllocated,
          description: "Entertainment, dining out, shopping, subscriptions",
          categoryLimits: categoryLimits.wants,
        },
        savings: {
          percentage: savingsPct,
          amount: savingsAllocated,
          description: "Emergency fund, investments, short-term goals",
          breakdown: savingsBreakdown,
        },
      },
      actualVsBudget: comparison,
      recommendations,
      summary: `Based on your $${monthlyIncome}/month income: Save $${savingsAllocated}, spend $${needsAllocated} on needs, and $${wantsAllocated} on wants.`,
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
