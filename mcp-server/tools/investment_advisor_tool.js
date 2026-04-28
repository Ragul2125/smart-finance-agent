/**
 * TOOL 5: investment_advisor_tool
 * =================================
 * PURPOSE:
 *   Suggest personalized investment options based on the user's
 *   risk profile, available monthly savings, investment goal,
 *   and time horizon.
 *
 * INPUT:
 *   - userId: The user's ID
 *   - monthlySavings: Amount available to invest per month
 *   - riskProfile: "conservative" | "moderate" | "aggressive"
 *   - investmentGoal: "retirement" | "house" | "education" | "wealth"
 *   - timeHorizon: Number of years for investment
 *
 * OUTPUT:
 *   - Recommended investment portfolio allocation
 *   - Specific fund/instrument suggestions
 *   - Projected returns at 5, 10, 20 years
 *   - Step-by-step action plan
 *
 * WHEN AGENT USES IT:
 *   When user asks "where should I invest?" or "suggest investments for me"
 */

import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
}

// Investment portfolios by risk profile
const PORTFOLIOS = {
  conservative: {
    label: "Conservative Portfolio",
    description: "Capital preservation with steady, low-risk returns",
    expectedReturn: 7,
    allocation: {
      "Liquid/Money Market Funds": 20,
      "Short Duration Debt Funds": 30,
      "Government Bonds / FD": 30,
      "Large Cap Index Fund": 15,
      "Gold ETF": 5,
    },
    instruments: [
      {
        name: "High-Yield Savings Account",
        type: "Savings",
        allocation: 20,
        expectedReturn: "4-5%",
        risk: "Very Low",
        description: "Keep emergency fund + short-term goals here",
        minAmount: 100,
      },
      {
        name: "Fixed Deposit (FD)",
        type: "Debt",
        allocation: 30,
        expectedReturn: "6-7.5%",
        risk: "Very Low",
        description: "Guaranteed returns, ideal for 1-3 year goals",
        minAmount: 500,
      },
      {
        name: "Short Duration Debt Fund",
        type: "Debt",
        allocation: 30,
        expectedReturn: "7-8%",
        risk: "Low",
        description: "Better than FD for 2-3 year horizon",
        minAmount: 100,
      },
      {
        name: "Nifty 50 / S&P 500 Index Fund",
        type: "Equity",
        allocation: 15,
        expectedReturn: "10-12%",
        risk: "Medium",
        description: "Small equity exposure for inflation beating returns",
        minAmount: 100,
      },
      {
        name: "Gold ETF",
        type: "Commodity",
        allocation: 5,
        expectedReturn: "8-10%",
        risk: "Low-Medium",
        description: "Hedge against inflation and market volatility",
        minAmount: 50,
      },
    ],
  },

  moderate: {
    label: "Moderate Portfolio",
    description: "Balanced growth with manageable risk",
    expectedReturn: 10,
    allocation: {
      "Large Cap Index Fund": 35,
      "Balanced/Hybrid Fund": 25,
      "Debt Fund": 20,
      "Mid Cap Fund": 15,
      "Gold ETF": 5,
    },
    instruments: [
      {
        name: "S&P 500 / Nifty 50 Index Fund",
        type: "Equity",
        allocation: 35,
        expectedReturn: "10-12%",
        risk: "Medium",
        description: "Core holding - diversified large cap exposure",
        minAmount: 100,
      },
      {
        name: "Balanced Advantage Fund",
        type: "Hybrid",
        allocation: 25,
        expectedReturn: "9-11%",
        risk: "Medium",
        description: "Automatically adjusts equity-debt ratio based on market",
        minAmount: 100,
      },
      {
        name: "Corporate Bond Fund",
        type: "Debt",
        allocation: 20,
        expectedReturn: "7-9%",
        risk: "Low-Medium",
        description: "Stable income component of portfolio",
        minAmount: 100,
      },
      {
        name: "Mid Cap Index Fund",
        type: "Equity",
        allocation: 15,
        expectedReturn: "12-15%",
        risk: "Medium-High",
        description: "Growth booster - higher potential returns",
        minAmount: 100,
      },
      {
        name: "Gold ETF",
        type: "Commodity",
        allocation: 5,
        expectedReturn: "8-10%",
        risk: "Low-Medium",
        description: "Portfolio diversifier and inflation hedge",
        minAmount: 50,
      },
    ],
  },

  aggressive: {
    label: "Aggressive Growth Portfolio",
    description: "Maximum long-term wealth creation with high risk tolerance",
    expectedReturn: 14,
    allocation: {
      "Small/Mid Cap Funds": 35,
      "Large Cap Index Fund": 30,
      "International Fund": 15,
      "ELSS Tax Saving Fund": 15,
      "Gold ETF": 5,
    },
    instruments: [
      {
        name: "Small Cap Index Fund",
        type: "Equity",
        allocation: 25,
        expectedReturn: "15-18%",
        risk: "High",
        description: "Highest growth potential, requires 7+ year horizon",
        minAmount: 100,
      },
      {
        name: "Mid Cap Fund",
        type: "Equity",
        allocation: 20,
        expectedReturn: "13-16%",
        risk: "High",
        description: "Strong growth companies in growth phase",
        minAmount: 100,
      },
      {
        name: "Nifty 50 / S&P 500 Index Fund",
        type: "Equity",
        allocation: 25,
        expectedReturn: "10-12%",
        risk: "Medium",
        description: "Stable core holding for portfolio stability",
        minAmount: 100,
      },
      {
        name: "ELSS Tax Saving Fund",
        type: "Equity + Tax Saving",
        allocation: 15,
        expectedReturn: "12-15%",
        risk: "High",
        description: "Tax deduction + equity returns. 3-year lock-in.",
        minAmount: 100,
      },
      {
        name: "International / US Tech Fund",
        type: "Equity",
        allocation: 10,
        expectedReturn: "12-15%",
        risk: "High",
        description: "Geographic diversification, exposure to global tech",
        minAmount: 100,
      },
      {
        name: "Gold ETF",
        type: "Commodity",
        allocation: 5,
        expectedReturn: "8-10%",
        risk: "Low-Medium",
        description: "Small hedge against equity volatility",
        minAmount: 50,
      },
    ],
  },
};

// Goal-specific adjustments
const GOAL_ADJUSTMENTS = {
  retirement: {
    message: "For retirement, maximize tax-advantaged accounts (401k, IRA, NPS) first.",
    priority: ["ELSS Tax Saving Fund", "Index Fund", "Balanced Fund"],
    timeHorizonMin: 10,
  },
  house: {
    message: "For a house down payment, keep 60% in safe instruments if buying within 5 years.",
    priority: ["FD", "Debt Fund", "Liquid Fund"],
    timeHorizonMin: 3,
  },
  education: {
    message: "For education fund, use a mix of debt and equity based on when you need the money.",
    priority: ["Balanced Fund", "Debt Fund"],
    timeHorizonMin: 5,
  },
  wealth: {
    message: "For long-term wealth creation, equity is your best friend. Stay invested through market cycles.",
    priority: ["Index Fund", "Mid Cap", "Small Cap"],
    timeHorizonMin: 7,
  },
};

/**
 * Calculate compound interest projection
 * Formula: P * ((1 + r/12)^(n*12) - 1) / (r/12) * (1 + r/12)
 * This is the SIP future value formula
 */
function calculateSIPProjection(monthlyAmount, annualReturnPct, years) {
  const r = annualReturnPct / 100 / 12; // Monthly rate
  const n = years * 12;                  // Total months
  const futureValue = monthlyAmount * (((Math.pow(1 + r, n) - 1) / r) * (1 + r));
  const totalInvested = monthlyAmount * n;
  const wealthCreated = futureValue - totalInvested;

  return {
    years,
    monthlyInvestment: monthlyAmount,
    totalInvested: Math.round(totalInvested),
    futureValue: Math.round(futureValue),
    wealthCreated: Math.round(wealthCreated),
    returnMultiple: Math.round((futureValue / totalInvested) * 10) / 10,
  };
}

/**
 * Main tool function
 */
export async function investmentAdvisorTool({
  userId,
  monthlySavings,
  riskProfile,
  investmentGoal = "wealth",
  timeHorizon = 10,
}) {
  try {
    await connectDB();

    if (!monthlySavings || monthlySavings <= 0) {
      return { success: false, error: "Please provide a valid monthly savings amount." };
    }

    const portfolio = PORTFOLIOS[riskProfile];
    if (!portfolio) {
      return { success: false, error: "Invalid risk profile. Choose: conservative, moderate, or aggressive." };
    }

    const goalInfo = GOAL_ADJUSTMENTS[investmentGoal] || GOAL_ADJUSTMENTS.wealth;

    // ── Calculate allocation amounts ──────────────────────────────
    const instrumentsWithAmounts = portfolio.instruments.map((instrument) => ({
      ...instrument,
      monthlyAmount: Math.round((monthlySavings * instrument.allocation) / 100),
    }));

    // ── Projections ───────────────────────────────────────────────
    const expectedReturn = portfolio.expectedReturn;
    const projections = [5, 10, 15, 20]
      .filter((y) => y <= Math.max(timeHorizon + 5, 20))
      .map((years) => calculateSIPProjection(monthlySavings, expectedReturn, years));

    // ── Action Plan ───────────────────────────────────────────────
    const actionPlan = [
      {
        step: 1,
        action: "Build Emergency Fund First",
        detail: `Save 3-6 months of expenses ($${(monthlySavings * 4).toLocaleString()}) in a high-yield savings account before investing.`,
        timeframe: "Month 1-3",
      },
      {
        step: 2,
        action: "Open Investment Accounts",
        detail: "Open a brokerage account (Fidelity, Vanguard, Zerodha, Groww) and set up SIP/auto-invest.",
        timeframe: "Month 1",
      },
      {
        step: 3,
        action: "Start SIP",
        detail: `Begin monthly SIP of $${monthlySavings} split across recommended instruments.`,
        timeframe: "Month 2 onwards",
      },
      {
        step: 4,
        action: "Maximize Tax-Advantaged Accounts",
        detail: "Contribute to 401k (up to employer match), then IRA/ELSS for tax savings.",
        timeframe: "Ongoing",
      },
      {
        step: 5,
        action: "Annual Review",
        detail: "Review and rebalance portfolio once a year. Increase SIP by 10% annually.",
        timeframe: "Every January",
      },
    ];

    // ── Key Insights ──────────────────────────────────────────────
    const targetProjection = calculateSIPProjection(monthlySavings, expectedReturn, timeHorizon);

    const insights = [
      `Investing $${monthlySavings}/month for ${timeHorizon} years at ${expectedReturn}% return = $${targetProjection.futureValue.toLocaleString()}`,
      `You'll invest $${targetProjection.totalInvested.toLocaleString()} and create $${targetProjection.wealthCreated.toLocaleString()} in wealth (${targetProjection.returnMultiple}x your money)`,
      goalInfo.message,
      `Start today - every year you delay costs you significantly due to lost compounding.`,
    ];

    return {
      success: true,
      riskProfile,
      investmentGoal,
      timeHorizon,
      monthlySavings,
      portfolio: {
        label: portfolio.label,
        description: portfolio.description,
        expectedAnnualReturn: `${expectedReturn}%`,
        allocation: portfolio.allocation,
      },
      instruments: instrumentsWithAmounts,
      projections,
      targetProjection,
      actionPlan,
      insights,
      warning:
        "Past returns do not guarantee future performance. Consult a certified financial advisor for personalized advice.",
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
