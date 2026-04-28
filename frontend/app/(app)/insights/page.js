"use client";

import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "../../../lib/api";
import { formatCurrency, formatPercent, categoryColor } from "../../../lib/utils";
import LoadingSpinner from "../../../components/LoadingSpinner";
import EmptyState from "../../../components/EmptyState";

const TOOLTIP_STYLE = {
  background: "#0e1220", border: "1px solid #1c2236", borderRadius: 12, color: "#e8eaf6",
};

function Tab({ label, active, onClick }) {
  return (
    <button onClick={onClick}
      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150 ${
        active
          ? "bg-brand-500/15 text-brand-400 border border-brand-500/25"
          : "text-[#7b82a8] hover:text-[#e8eaf6]"
      }`}
      style={active ? { boxShadow: "0 0 12px rgba(139,92,246,0.1)" } : {}}>
      {label}
    </button>
  );
}

export default function InsightsPage() {
  const [tab, setTab]                   = useState("spending");
  const [spending, setSpending]         = useState(null);
  const [subscriptions, setSubscriptions] = useState(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState("");

  useEffect(() => {
    Promise.all([api.finance.spending(), api.finance.subscriptions()])
      .then(([sp, sub]) => { setSpending(sp); setSubscriptions(sub); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <LoadingSpinner size="lg" text="Analyzing your spending…" />
    </div>
  );

  if (error || !spending?.success) return (
    <EmptyState icon="🔍" title="No data to analyze"
      description="Upload your transaction CSV first to see detailed spending insights."
      actionLabel="Upload CSV" actionHref="/upload" />
  );

  const categories = spending.categoryBreakdown || [];
  const monthly    = spending.monthlyTrend || [];
  const weekend    = spending.weekendAnalysis || {};
  const insights   = spending.behavioralInsights || [];
  const subs       = subscriptions?.subscriptions || [];

  const categoryBarData = categories.slice(0, 8).map((c) => ({
    name: c.category, amount: c.total, fill: categoryColor(c.category),
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#e8eaf6]">Insights</h1>
        <p className="text-sm text-[#7b82a8] mt-0.5">Deep analysis of your spending behavior</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <Tab label="💸 Spending"      active={tab === "spending"}      onClick={() => setTab("spending")} />
        <Tab label="🔔 Subscriptions" active={tab === "subscriptions"} onClick={() => setTab("subscriptions")} />
        <Tab label="📅 Monthly Trend" active={tab === "monthly"}       onClick={() => setTab("monthly")} />
      </div>

      {/* ── SPENDING ── */}
      {tab === "spending" && (
        <div className="space-y-6">
          {/* Summary row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Expenses",  value: formatCurrency(spending.summary.totalExpenses), color: "text-red-400"    },
              { label: "Top Category",    value: spending.summary.topCategory,                   color: "text-brand-400"  },
              { label: "Savings Rate",    value: formatPercent(spending.summary.savingsRate),     color: "text-emerald-400"},
              { label: "Weekend Premium", value: `+${weekend.weekendPremiumPercent || 0}%`,       color: "text-amber-400"  },
            ].map((item) => (
              <div key={item.label} className="card">
                <p className="text-xs text-[#7b82a8] uppercase tracking-wider mb-1">{item.label}</p>
                <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
              </div>
            ))}
          </div>

          {/* Category bar chart */}
          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-5">Spending by Category</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryBarData} layout="vertical" barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1c2236" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#7b82a8", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <YAxis type="category" dataKey="name" tick={{ fill: "#7b82a8", fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                <Tooltip formatter={(v) => [formatCurrency(v), "Spent"]} contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#e8eaf6" }} />
                <Bar dataKey="amount" radius={[0, 6, 6, 0]} fill="#8b5cf6" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Weekend vs Weekday */}
          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-4">🗓️ Weekend vs Weekday</h2>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-[#080b14] border border-[#1c2236] rounded-xl p-4 text-center">
                <p className="text-xs text-[#7b82a8] mb-1">Avg Daily (Weekend)</p>
                <p className="text-2xl font-bold text-amber-400">{formatCurrency(weekend.avgDailyWeekend)}</p>
              </div>
              <div className="bg-[#080b14] border border-[#1c2236] rounded-xl p-4 text-center">
                <p className="text-xs text-[#7b82a8] mb-1">Avg Daily (Weekday)</p>
                <p className="text-2xl font-bold text-blue-400">{formatCurrency(weekend.avgDailyWeekday)}</p>
              </div>
            </div>
            <div className={`rounded-xl px-4 py-3 text-sm border ${
              weekend.weekendPremiumPercent > 50
                ? "bg-red-900/15 border-red-500/20 text-red-400"
                : weekend.weekendPremiumPercent > 20
                ? "bg-amber-900/15 border-amber-500/20 text-amber-400"
                : "bg-emerald-900/15 border-emerald-500/20 text-emerald-400"
            }`}>
              {weekend.insight}
            </div>
          </div>

          {/* Behavioral Insights */}
          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-4">🤖 Behavioral Insights</h2>
            <div className="space-y-3">
              {insights.map((insight, i) => {
                const styles = {
                  danger:  "bg-red-900/15 border-red-500/20 text-red-400",
                  warning: "bg-amber-900/15 border-amber-500/20 text-amber-400",
                  success: "bg-emerald-900/15 border-emerald-500/20 text-emerald-400",
                  info:    "bg-violet-900/15 border-violet-500/20 text-violet-400",
                };
                return (
                  <div key={i} className={`border rounded-xl px-4 py-3 ${styles[insight.type] || styles.info}`}>
                    <p className="text-sm font-semibold mb-0.5">{insight.title}</p>
                    <p className="text-xs opacity-80 leading-relaxed">{insight.message}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category table */}
          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-4">Category Breakdown</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[#7b82a8] text-xs border-b border-[#1c2236]">
                    {["Category","Amount","% of Total","Transactions","Status"].map((h) => (
                      <th key={h} className={`pb-3 ${h === "Category" ? "text-left" : "text-right"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c2236]">
                  {categories.map((cat) => (
                    <tr key={cat.category} className="hover:bg-[#0e1220] transition-colors">
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ background: categoryColor(cat.category) }} />
                          <span className="text-[#e8eaf6]">{cat.category}</span>
                        </div>
                      </td>
                      <td className="py-3 text-right text-[#e8eaf6] font-medium">{formatCurrency(cat.total)}</td>
                      <td className="py-3 text-right text-[#7b82a8]">{cat.percentage}%</td>
                      <td className="py-3 text-right text-[#7b82a8]">{cat.transactionCount}</td>
                      <td className="py-3 text-right">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          cat.status === "danger"  ? "bg-red-900/30 text-red-400"    :
                          cat.status === "warning" ? "bg-amber-900/30 text-amber-400" :
                          "bg-emerald-900/30 text-emerald-400"
                        }`}>{cat.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── SUBSCRIPTIONS ── */}
      {tab === "subscriptions" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: "Monthly Leak",      value: formatCurrency(subscriptions?.totalMonthlySubscriptionCost), color: "text-amber-400",   border: "border-amber-500/20"   },
              { label: "Annual Leak",       value: formatCurrency(subscriptions?.totalAnnualCost),              color: "text-red-400",     border: "border-red-500/20"     },
              { label: "Potential Savings", value: `${formatCurrency(subscriptions?.potentialAnnualSavings)}/yr`, color: "text-emerald-400", border: "border-emerald-500/20" },
            ].map((item) => (
              <div key={item.label} className={`card border ${item.border}`}>
                <p className="text-xs text-[#7b82a8] uppercase tracking-wider mb-1">{item.label}</p>
                <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
              </div>
            ))}
          </div>

          {subscriptions?.insight && (
            <div className="bg-amber-900/15 border border-amber-500/20 rounded-xl px-5 py-4 text-sm text-amber-300">
              💡 {subscriptions.insight}
            </div>
          )}

          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-4">All Detected Subscriptions</h2>
            {subs.length === 0 ? (
              <p className="text-sm text-[#7b82a8] text-center py-8">No subscriptions detected.</p>
            ) : (
              <div className="space-y-3">
                {subs.map((sub, i) => (
                  <div key={i} className="flex items-start justify-between p-4 bg-[#080b14] border border-[#1c2236] rounded-xl hover:border-[#252d42] transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-[#e8eaf6]">{sub.name}</p>
                        {sub.isKnownService && <span className="badge-violet">Known</span>}
                      </div>
                      <p className="text-xs text-[#7b82a8] mb-2">{sub.category}</p>
                      <p className="text-xs text-[#3a4460] leading-relaxed">{sub.recommendation}</p>
                    </div>
                    <div className="text-right ml-4 flex-shrink-0">
                      <p className="text-base font-bold text-amber-400">{formatCurrency(sub.monthlyAmount)}/mo</p>
                      <p className="text-xs text-[#7b82a8]">{formatCurrency(sub.annualCost)}/yr</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MONTHLY TREND ── */}
      {tab === "monthly" && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-5">Monthly Spending Trend</h2>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthly} barSize={36}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1c2236" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "#7b82a8", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#7b82a8", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v) => [formatCurrency(v), "Expenses"]} contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#e8eaf6" }} />
                <Bar dataKey="total" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-4">Month-over-Month</h2>
            <div className="space-y-2">
              {monthly.map((m) => (
                <div key={m.month} className="flex items-center justify-between py-2.5 border-b border-[#1c2236] last:border-0">
                  <span className="text-sm text-[#7b82a8]">{m.month}</span>
                  <span className="text-sm font-semibold text-[#e8eaf6]">{formatCurrency(m.total)}</span>
                  {m.changeFromPrevMonth !== undefined && (
                    <span className={`text-xs font-medium ${m.changeFromPrevMonth > 0 ? "text-red-400" : "text-emerald-400"}`}>
                      {m.changeFromPrevMonth > 0 ? "↑" : "↓"} {Math.abs(m.changeFromPrevMonth)}%
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
