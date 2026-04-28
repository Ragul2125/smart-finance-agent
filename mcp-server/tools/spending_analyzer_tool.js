/**
 * TOOL 3: spending_analyzer_tool
 * ================================
 * PURPOSE:
 *   Deep-analyze user spending patterns and behavior.
 *   Identifies overspending categories, weekend splurges,
 *   impulse buying patterns, and month-over-month trends.
 *
 * INPUT:
 *   - userId: The user's ID
 *   - period: "weekly", "monthly", or "yearly"
 *
 * OUTPUT:
 *   - Category breakdown with percentages
 *   - Weekend vs weekday spending comparison
 *   - Month-over-month trend
 *   - Behavioral insights and warnings
 *   - Top spending days
 *
 * WHEN AGENT USES IT:
 *   When user asks "where am I spending the most?" or "analyze my spending"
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
  dayOfWeek: String,
  isWeekend: Boolean,
});

const Transaction =
  mongoose.models.Transaction ||
  mongoose.model("Transaction", transactionSchema);

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

/**
 * Calculate percentage of total
 */
function pct(value, total) {
  if (total === 0) return 0;
  return Math.round((value / total) * 100 * 10) / 10;
}

/**
 * Classify spending health for a category
 */
function classifySpending(category, percentage) {
  const thresholds = {
    Food: { warning: 30, danger: 40 },
    Shopping: { warning: 15, danger: 25 },
    Entertainment: { warning: 10, danger: 20 },
    Transport: { warning: 15, danger: 25 },
    Utilities: { warning: 20, danger: 30 },
    Health: { warning: 10, danger: 20 },
    Software: { warning: 5, danger: 10 },
  };

  const threshold = thresholds[category];
  if (!threshold) return "normal";
  if (percentage >= threshold.danger) return "danger";
  if (percentage >= threshold.warning) return "warning";
  return "normal";
}

/**
 * Generate behavioral insight for a category
 */
function generateInsight(category, amount, percentage, trend) {
  const insights = {
    Food: `You spent $${amount.toFixed(2)} on food (${percentage}% of expenses). ${
      percentage > 30
        ? "Consider meal prepping to cut this by 30-40%."
        : "Your food spending looks reasonable."
    }`,
    Shopping: `Shopping accounts for ${percentage}% of your spending. ${
      percentage > 20
        ? "Try the 24-hour rule before non-essential purchases."
        : "Good control on shopping expenses."
    }`,
    Entertainment: `Entertainment costs $${amount.toFixed(2)}/month (${percentage}%). ${
      percentage > 15
        ? "Review streaming subscriptions - you may be paying for unused services."
        : "Entertainment spending is within healthy range."
    }`,
    Transport: `Transport costs ${percentage}% of expenses. ${
      percentage > 20
        ? "Consider carpooling or public transit to reduce costs."
        : "Transport spending looks fine."
    }`,
    Utilities: `Utilities take up ${percentage}% of your budget. ${
      percentage > 25
        ? "Check for energy-saving opportunities."
        : "Utility costs are normal."
    }`,
  };

  return (
    insights[category] ||
    `${category}: $${amount.toFixed(2)} (${percentage}% of total expenses)`
  );
}

/**
 * Main tool function
 */
export async function spendingAnalyzerTool({ userId, period = "monthly" }) {
  try {
    await connectDB();

    // Fetch all debit transactions for the user
    const transactions = await Transaction.find({
      userId,
      type: "debit",
    }).sort({ date: 1 });

    if (!transactions || transactions.length === 0) {
      return {
        success: false,
        error: "No transactions found. Please upload your transaction data first.",
      };
    }

    const totalExpenses = transactions.reduce((sum, t) => sum + t.amount, 0);

    // ── 1. Category Breakdown ──────────────────────────────────────
    const categoryMap = {};
    transactions.forEach((t) => {
      if (!categoryMap[t.category]) {
        categoryMap[t.category] = { total: 0, count: 0, transactions: [] };
      }
      categoryMap[t.category].total += t.amount;
      categoryMap[t.category].count += 1;
      categoryMap[t.category].transactions.push(t);
    });

    const categoryBreakdown = Object.entries(categoryMap)
      .map(([category, data]) => {
        const percentage = pct(data.total, totalExpenses);
        return {
          category,
          total: Math.round(data.total * 100) / 100,
          percentage,
          transactionCount: data.count,
          avgPerTransaction: Math.round((data.total / data.count) * 100) / 100,
          status: classifySpending(category, percentage),
          insight: generateInsight(category, data.total, percentage),
        };
      })
      .sort((a, b) => b.total - a.total);

    // ── 2. Weekend vs Weekday Spending ────────────────────────────
    const weekendTxns = transactions.filter((t) => t.isWeekend);
    const weekdayTxns = transactions.filter((t) => !t.isWeekend);

    const weekendTotal = weekendTxns.reduce((sum, t) => sum + t.amount, 0);
    const weekdayTotal = weekdayTxns.reduce((sum, t) => sum + t.amount, 0);

    // Normalize to per-day average (2 weekend days vs 5 weekday days per week)
    const weekendDays = weekendTxns.length > 0 ? [...new Set(weekendTxns.map((t) => t.date.toISOString().split("T")[0]))].length : 1;
    const weekdayDays = weekdayTxns.length > 0 ? [...new Set(weekdayTxns.map((t) => t.date.toISOString().split("T")[0]))].length : 1;

    const avgWeekendSpend = weekendTotal / weekendDays;
    const avgWeekdaySpend = weekdayTotal / weekdayDays;
    const weekendPremium = avgWeekendSpend > avgWeekdaySpend
      ? Math.round(((avgWeekendSpend - avgWeekdaySpend) / avgWeekdaySpend) * 100)
      : 0;

    const weekendAnalysis = {
      weekendTotal: Math.round(weekendTotal * 100) / 100,
      weekdayTotal: Math.round(weekdayTotal * 100) / 100,
      avgDailyWeekend: Math.round(avgWeekendSpend * 100) / 100,
      avgDailyWeekday: Math.round(avgWeekdaySpend * 100) / 100,
      weekendPremiumPercent: weekendPremium,
      insight:
        weekendPremium > 50
          ? `You spend ${weekendPremium}% more per day on weekends. Weekend splurging is a significant leak.`
          : weekendPremium > 20
          ? `Weekend spending is ${weekendPremium}% higher than weekdays. Moderate overspending on weekends.`
          : "Your weekend and weekday spending are fairly balanced.",
    };

    // ── 3. Monthly Trend ──────────────────────────────────────────
    const monthlyMap = {};
    transactions.forEach((t) => {
      if (!monthlyMap[t.month]) {
        monthlyMap[t.month] = { total: 0, count: 0 };
      }
      monthlyMap[t.month].total += t.amount;
      monthlyMap[t.month].count += 1;
    });

    const monthlyTrend = Object.entries(monthlyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        total: Math.round(data.total * 100) / 100,
        transactionCount: data.count,
      }));

    // Calculate month-over-month change
    if (monthlyTrend.length >= 2) {
      for (let i = 1; i < monthlyTrend.length; i++) {
        const prev = monthlyTrend[i - 1].total;
        const curr = monthlyTrend[i].total;
        monthlyTrend[i].changeFromPrevMonth = Math.round(((curr - prev) / prev) * 100 * 10) / 10;
        monthlyTrend[i].changeAmount = Math.round((curr - prev) * 100) / 100;
      }
    }

    // ── 4. Top Spending Days ──────────────────────────────────────
    const dayMap = {};
    transactions.forEach((t) => {
      const dateStr = t.date.toISOString().split("T")[0];
      if (!dayMap[dateStr]) {
        dayMap[dateStr] = { date: dateStr, total: 0, count: 0, dayOfWeek: t.dayOfWeek };
      }
      dayMap[dateStr].total += t.amount;
      dayMap[dateStr].count += 1;
    });

    const topSpendingDays = Object.values(dayMap)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((d) => ({ ...d, total: Math.round(d.total * 100) / 100 }));

    // ── 5. Behavioral Insights ────────────────────────────────────
    const behavioralInsights = [];

    // Check for food overspending
    const foodCategory = categoryBreakdown.find((c) => c.category === "Food");
    if (foodCategory && foodCategory.percentage > 30) {
      behavioralInsights.push({
        type: "warning",
        title: "High Food Spending",
        message: `Food is ${foodCategory.percentage}% of your expenses. Meal prepping could save you $${(foodCategory.total * 0.3).toFixed(2)}/month.`,
      });
    }

    // Check for entertainment overspending
    const entertainmentCategory = categoryBreakdown.find((c) => c.category === "Entertainment");
    if (entertainmentCategory && entertainmentCategory.percentage > 15) {
      behavioralInsights.push({
        type: "warning",
        title: "Entertainment Overspend",
        message: `Entertainment is ${entertainmentCategory.percentage}% of expenses. Review your streaming subscriptions.`,
      });
    }

    // Check weekend spending
    if (weekendPremium > 50) {
      behavioralInsights.push({
        type: "danger",
        title: "Weekend Spending Spike",
        message: `You spend ${weekendPremium}% more on weekends. Plan weekend activities with a budget cap.`,
      });
    }

    // Check savings rate
    const incomeTransactions = await Transaction.find({ userId, type: "credit" });
    const totalIncome = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const savingsRate = totalIncome > 0 ? pct(totalIncome - totalExpenses, totalIncome) : 0;

    if (savingsRate < 10) {
      behavioralInsights.push({
        type: "danger",
        title: "Low Savings Rate",
        message: `Your savings rate is only ${savingsRate}%. Aim for at least 20% savings.`,
      });
    } else if (savingsRate < 20) {
      behavioralInsights.push({
        type: "warning",
        title: "Below Target Savings",
        message: `Savings rate is ${savingsRate}%. The 50/30/20 rule recommends saving 20%.`,
      });
    } else {
      behavioralInsights.push({
        type: "success",
        title: "Good Savings Rate",
        message: `Great job! You're saving ${savingsRate}% of your income.`,
      });
    }

    return {
      success: true,
      summary: {
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        totalIncome: Math.round(totalIncome * 100) / 100,
        netSavings: Math.round((totalIncome - totalExpenses) * 100) / 100,
        savingsRate,
        transactionCount: transactions.length,
        topCategory: categoryBreakdown[0]?.category || "N/A",
        topCategoryAmount: categoryBreakdown[0]?.total || 0,
      },
      categoryBreakdown,
      weekendAnalysis,
      monthlyTrend,
      topSpendingDays,
      behavioralInsights,
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
