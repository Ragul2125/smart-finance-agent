/**
 * TOOL 2: subscription_detector_tool
 * =====================================
 * PURPOSE:
 *   Scan user transactions to detect recurring subscription payments.
 *   Identifies "money leaks" - subscriptions the user may have forgotten
 *   about or no longer uses.
 *
 * INPUT:
 *   - userId: The user's ID
 *   - months: How many months of data to analyze (default: 2)
 *
 * OUTPUT:
 *   - List of detected subscriptions with name, amount, frequency
 *   - Total monthly subscription cost
 *   - Recommendations on which to cancel
 *   - Potential annual savings
 *
 * WHEN AGENT USES IT:
 *   When user asks "where is my money leaking?" or "what subscriptions do I have?"
 */

import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

// Known subscription services with their typical price ranges
const KNOWN_SUBSCRIPTIONS = [
  { name: "Netflix", keywords: ["netflix"], category: "Streaming" },
  { name: "Spotify", keywords: ["spotify"], category: "Music" },
  { name: "Amazon Prime", keywords: ["amazon prime", "prime membership"], category: "Shopping/Streaming" },
  { name: "Hulu", keywords: ["hulu"], category: "Streaming" },
  { name: "Disney+", keywords: ["disney+", "disney plus"], category: "Streaming" },
  { name: "HBO Max", keywords: ["hbo", "max subscription"], category: "Streaming" },
  { name: "YouTube Premium", keywords: ["youtube premium"], category: "Streaming" },
  { name: "Apple Music", keywords: ["apple music"], category: "Music" },
  { name: "Apple TV+", keywords: ["apple tv"], category: "Streaming" },
  { name: "Adobe Creative Cloud", keywords: ["adobe", "creative cloud"], category: "Software" },
  { name: "Microsoft 365", keywords: ["microsoft 365", "office 365", "microsoft office"], category: "Software" },
  { name: "Dropbox", keywords: ["dropbox"], category: "Storage" },
  { name: "iCloud", keywords: ["icloud"], category: "Storage" },
  { name: "Google One", keywords: ["google one", "google storage"], category: "Storage" },
  { name: "Gym Membership", keywords: ["gym", "fitness", "planet fitness", "la fitness", "anytime fitness"], category: "Health" },
  { name: "LinkedIn Premium", keywords: ["linkedin premium", "linkedin"], category: "Professional" },
  { name: "Duolingo Plus", keywords: ["duolingo"], category: "Education" },
  { name: "Audible", keywords: ["audible"], category: "Education" },
  { name: "Headspace", keywords: ["headspace"], category: "Health" },
  { name: "Calm", keywords: ["calm app", "calm subscription"], category: "Health" },
  { name: "Xbox Game Pass", keywords: ["xbox", "game pass"], category: "Gaming" },
  { name: "PlayStation Plus", keywords: ["playstation", "ps plus"], category: "Gaming" },
  { name: "DoorDash DashPass", keywords: ["dashpass", "doordash"], category: "Food" },
  { name: "Uber One", keywords: ["uber one", "uber pass"], category: "Transport" },
  { name: "NYT Subscription", keywords: ["new york times", "nytimes"], category: "News" },
  { name: "Medium", keywords: ["medium.com", "medium membership"], category: "News" },
  { name: "Notion", keywords: ["notion"], category: "Productivity" },
  { name: "Slack", keywords: ["slack"], category: "Productivity" },
  { name: "Zoom", keywords: ["zoom"], category: "Productivity" },
  { name: "Phone Bill", keywords: ["phone bill", "at&t", "verizon", "t-mobile", "sprint"], category: "Utilities" },
  { name: "Internet Bill", keywords: ["internet", "comcast", "xfinity", "spectrum", "cox"], category: "Utilities" },
];

// Get Transaction model (reuse if already defined)
const transactionSchema = new mongoose.Schema({
  userId: String,
  date: Date,
  description: String,
  amount: Number,
  category: String,
  type: String,
  month: String,
  isWeekend: Boolean,
});

const Transaction =
  mongoose.models.Transaction ||
  mongoose.model("Transaction", transactionSchema);

// Get Subscription model for storing results
const subscriptionSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  name: String,
  keywords: [String],
  category: String,
  monthlyAmount: Number,
  occurrences: Number,
  lastCharged: Date,
  isActive: { type: Boolean, default: true },
  recommendation: String,
  detectedAt: { type: Date, default: Date.now },
});

const Subscription =
  mongoose.models.Subscription ||
  mongoose.model("Subscription", subscriptionSchema);

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

/**
 * Check if a transaction matches a known subscription
 */
function matchesSubscription(description, sub) {
  const desc = description.toLowerCase();
  return sub.keywords.some((keyword) => desc.includes(keyword.toLowerCase()));
}

/**
 * Detect recurring payments by finding transactions with similar
 * descriptions that appear in multiple months
 */
function detectRecurringPayments(transactions) {
  // Group transactions by normalized description
  const grouped = {};

  transactions.forEach((t) => {
    // Normalize description: lowercase, remove special chars
    const normalized = t.description
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .trim();

    if (!grouped[normalized]) {
      grouped[normalized] = [];
    }
    grouped[normalized].push(t);
  });

  // Find groups that appear in 2+ different months
  const recurring = [];

  Object.entries(grouped).forEach(([desc, txns]) => {
    const months = [...new Set(txns.map((t) => t.month))];

    if (months.length >= 2) {
      // Calculate average amount
      const avgAmount =
        txns.reduce((sum, t) => sum + t.amount, 0) / txns.length;

      // Check if amounts are consistent (within 10% variance)
      const maxAmount = Math.max(...txns.map((t) => t.amount));
      const minAmount = Math.min(...txns.map((t) => t.amount));
      const isConsistentAmount = (maxAmount - minAmount) / avgAmount < 0.1;

      if (isConsistentAmount) {
        recurring.push({
          description: txns[0].description,
          normalizedDescription: desc,
          monthlyAmount: Math.round(avgAmount * 100) / 100,
          occurrences: txns.length,
          months,
          lastCharged: txns.sort((a, b) => new Date(b.date) - new Date(a.date))[0].date,
        });
      }
    }
  });

  return recurring;
}

/**
 * Generate cancellation recommendation based on category and amount
 */
function generateRecommendation(sub) {
  const amount = sub.monthlyAmount;

  if (sub.category === "Streaming" && amount > 15) {
    return `Consider sharing this plan or switching to a cheaper tier. Annual cost: $${(amount * 12).toFixed(2)}`;
  }

  if (sub.category === "Software" && amount > 20) {
    return `Check if you actively use this. Free alternatives may exist. Annual cost: $${(amount * 12).toFixed(2)}`;
  }

  if (sub.category === "Health" && amount > 30) {
    return `Evaluate if you're using this regularly. Annual cost: $${(amount * 12).toFixed(2)}`;
  }

  if (amount < 5) {
    return `Low cost but adds up. Annual cost: $${(amount * 12).toFixed(2)}`;
  }

  return `Review if this is still needed. Annual cost: $${(amount * 12).toFixed(2)}`;
}

/**
 * Main tool function
 */
export async function subscriptionDetectorTool({ userId, months = 2 }) {
  try {
    await connectDB();

    // Fetch user's debit transactions
    const transactions = await Transaction.find({
      userId,
      type: "debit",
    }).sort({ date: -1 });

    if (!transactions || transactions.length === 0) {
      return {
        success: false,
        error: "No transactions found. Please upload your transaction data first.",
      };
    }

    const detectedSubscriptions = [];
    const matchedDescriptions = new Set();

    // Step 1: Match against known subscription services
    for (const knownSub of KNOWN_SUBSCRIPTIONS) {
      const matchingTxns = transactions.filter((t) =>
        matchesSubscription(t.description, knownSub)
      );

      if (matchingTxns.length > 0) {
        const avgAmount =
          matchingTxns.reduce((sum, t) => sum + t.amount, 0) /
          matchingTxns.length;

        const sub = {
          name: knownSub.name,
          category: knownSub.category,
          monthlyAmount: Math.round(avgAmount * 100) / 100,
          annualCost: Math.round(avgAmount * 12 * 100) / 100,
          occurrences: matchingTxns.length,
          lastCharged: matchingTxns[0].date,
          isKnownService: true,
          recommendation: generateRecommendation({
            ...knownSub,
            monthlyAmount: avgAmount,
          }),
        };

        detectedSubscriptions.push(sub);

        // Mark these descriptions as matched
        matchingTxns.forEach((t) =>
          matchedDescriptions.add(t.description.toLowerCase())
        );
      }
    }

    // Step 2: Detect unknown recurring payments
    const unmatchedTxns = transactions.filter(
      (t) => !matchedDescriptions.has(t.description.toLowerCase())
    );

    const recurringUnknown = detectRecurringPayments(unmatchedTxns);

    recurringUnknown.forEach((recurring) => {
      detectedSubscriptions.push({
        name: recurring.description,
        category: "Unknown Recurring",
        monthlyAmount: recurring.monthlyAmount,
        annualCost: Math.round(recurring.monthlyAmount * 12 * 100) / 100,
        occurrences: recurring.occurrences,
        lastCharged: recurring.lastCharged,
        isKnownService: false,
        recommendation: `Recurring payment detected in ${recurring.months.length} months. Verify if still needed.`,
      });
    });

    // Calculate totals
    const totalMonthlySubscriptionCost = detectedSubscriptions.reduce(
      (sum, s) => sum + s.monthlyAmount,
      0
    );

    const totalAnnualCost = totalMonthlySubscriptionCost * 12;

    // Identify top 3 most expensive to cancel
    const topExpensive = [...detectedSubscriptions]
      .sort((a, b) => b.monthlyAmount - a.monthlyAmount)
      .slice(0, 3);

    const potentialSavings = topExpensive.reduce(
      (sum, s) => sum + s.monthlyAmount,
      0
    );

    // Save to MongoDB
    await Subscription.deleteMany({ userId });
    if (detectedSubscriptions.length > 0) {
      await Subscription.insertMany(
        detectedSubscriptions.map((s) => ({ ...s, userId }))
      );
    }

    // Build leak report
    const leakReport = {
      success: true,
      totalSubscriptions: detectedSubscriptions.length,
      totalMonthlySubscriptionCost: Math.round(totalMonthlySubscriptionCost * 100) / 100,
      totalAnnualCost: Math.round(totalAnnualCost * 100) / 100,
      subscriptions: detectedSubscriptions,
      topExpensiveSubscriptions: topExpensive,
      potentialMonthlySavings: Math.round(potentialSavings * 100) / 100,
      potentialAnnualSavings: Math.round(potentialSavings * 12 * 100) / 100,
      insight: `You are spending $${totalMonthlySubscriptionCost.toFixed(2)}/month on subscriptions. That's $${totalAnnualCost.toFixed(2)}/year. Canceling the top 3 most expensive could save you $${(potentialSavings * 12).toFixed(2)}/year.`,
    };

    return leakReport;
  } catch (error) {
    return { success: false, error: error.message };
  }
}
