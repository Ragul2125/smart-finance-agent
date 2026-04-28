"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { api } from "../../../lib/api";
import { formatCurrency, formatPercent, categoryColor } from "../../../lib/utils";
import StatCard from "../../../components/StatCard";
import LoadingSpinner from "../../../components/LoadingSpinner";
import EmptyState from "../../../components/EmptyState";

const TOOLTIP_STYLE = {
  background: "#0e1220",
  border: "1px solid #1c2236",
  borderRadius: 12,
  color: "#e8eaf6",
};

export default function DashboardPage() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  useEffect(() => {
    api.finance.dashboard()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <LoadingSpinner size="lg" text="Loading your dashboard…" />
    </div>
  );

  if (error || !data?.spending?.success) return (
    <EmptyState icon="📊" title="No financial data yet"
      description="Upload your transaction CSV to unlock your personalized dashboard with spending insights, subscription leaks, and AI recommendations."
      actionLabel="Upload Transactions" actionHref="/upload" />
  );

  const { spending, subscriptions } = data;
  const s          = spending.summary;
  const categories = spending.categoryBreakdown || [];
  const monthly    = spending.monthlyTrend || [];
  const subs       = subscriptions?.subscriptions || [];
  const insights   = spending.behavioralInsights || [];

  const pieData = categories.slice(0, 6).map((c) => ({
    name: c.category, value: c.total, color: categoryColor(c.category),
  }));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#e8eaf6]">Dashboard</h1>
          <p className="text-sm text-[#7b82a8] mt-0.5">Your financial overview at a glance</p>
        </div>
        <Link href="/chat" className="btn-primary text-sm">💬 Ask AI Copilot</Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Income"   value={formatCurrency(s.totalIncome)}   icon="💵" color="green"  subtitle="This period" />
        <StatCard title="Total Expenses" value={formatCurrency(s.totalExpenses)} icon="💸" color="red"    subtitle={`${s.transactionCount} transactions`} />
        <StatCard title="Net Savings"    value={formatCurrency(s.netSavings)}    icon="🏦" color={s.netSavings >= 0 ? "violet" : "red"} subtitle={`${formatPercent(s.savingsRate)} savings rate`} />
        <StatCard title="Subscription Leaks" value={formatCurrency(subscriptions?.totalMonthlySubscriptionCost)} icon="🔔" color="yellow" subtitle={`${subscriptions?.totalSubscriptions || 0} active`} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie */}
        <div className="card">
          <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-5">Spending by Category</h2>
          <div className="flex items-center gap-6">
            <ResponsiveContainer width={180} height={180}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={3} dataKey="value">
                  {pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(v)} contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#e8eaf6" }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {pieData.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: item.color }} />
                    <span className="text-[#7b82a8]">{item.name}</span>
                  </div>
                  <span className="text-[#e8eaf6] font-medium">{formatCurrency(item.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bar */}
        <div className="card">
          <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider mb-5">Monthly Trend</h2>
          {monthly.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={monthly} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1c2236" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "#7b82a8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#7b82a8", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v) => [formatCurrency(v), "Expenses"]} contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#e8eaf6" }} />
                <Bar dataKey="total" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-[#7b82a8] text-center py-10">Not enough data for trend</p>
          )}
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Subscriptions */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider">🔔 Subscription Leaks</h2>
            <Link href="/insights" className="text-xs text-brand-400 hover:text-brand-300">View all →</Link>
          </div>
          {subs.length === 0 ? (
            <p className="text-sm text-[#7b82a8]">No subscriptions detected.</p>
          ) : (
            <div className="space-y-3">
              {subs.slice(0, 4).map((sub, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-[#1c2236] last:border-0">
                  <div>
                    <p className="text-sm font-medium text-[#e8eaf6]">{sub.name}</p>
                    <p className="text-xs text-[#7b82a8]">{sub.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-amber-400">{formatCurrency(sub.monthlyAmount)}/mo</p>
                    <p className="text-xs text-[#7b82a8]">{formatCurrency(sub.annualCost)}/yr</p>
                  </div>
                </div>
              ))}
              <div className="pt-1 flex items-center justify-between text-sm">
                <span className="text-[#7b82a8]">Total monthly</span>
                <span className="font-bold text-amber-400">{formatCurrency(subscriptions.totalMonthlySubscriptionCost)}</span>
              </div>
            </div>
          )}
        </div>

        {/* AI Insights */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider">🤖 AI Insights</h2>
            <Link href="/chat" className="text-xs text-brand-400 hover:text-brand-300">Ask more →</Link>
          </div>
          <div className="space-y-3">
            {insights.slice(0, 4).map((insight, i) => {
              const styles = {
                danger:  "bg-red-900/15 border-red-500/20 text-red-400",
                warning: "bg-amber-900/15 border-amber-500/20 text-amber-400",
                success: "bg-emerald-900/15 border-emerald-500/20 text-emerald-400",
                info:    "bg-violet-900/15 border-violet-500/20 text-violet-400",
              };
              return (
                <div key={i} className={`border rounded-xl px-4 py-3 ${styles[insight.type] || styles.info}`}>
                  <p className="text-xs font-semibold mb-0.5">{insight.title}</p>
                  <p className="text-xs opacity-75 leading-relaxed">{insight.message}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
