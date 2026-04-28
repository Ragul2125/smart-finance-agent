"use client";

export default function StatCard({ title, value, subtitle, icon, trend, color = "violet" }) {
  const colorMap = {
    violet: { bg: "bg-violet-900/20", text: "text-violet-400", border: "border-violet-500/20", glow: "rgba(139,92,246,0.15)" },
    green:  { bg: "bg-emerald-900/20", text: "text-emerald-400", border: "border-emerald-500/20", glow: "rgba(16,185,129,0.15)" },
    red:    { bg: "bg-red-900/20",    text: "text-red-400",    border: "border-red-500/20",    glow: "rgba(239,68,68,0.15)"   },
    yellow: { bg: "bg-amber-900/20",  text: "text-amber-400",  border: "border-amber-500/20",  glow: "rgba(245,158,11,0.15)"  },
    blue:   { bg: "bg-blue-900/20",   text: "text-blue-400",   border: "border-blue-500/20",   glow: "rgba(59,130,246,0.15)"  },
  };

  const c = colorMap[color] || colorMap.violet;

  return (
    <div
      className={`card border ${c.border} relative overflow-hidden`}
      style={{ boxShadow: `0 0 0 1px ${c.glow}, 0 4px 24px rgba(0,0,0,0.4)` }}
    >
      {/* Glow blob */}
      <div className={`absolute top-0 right-0 w-28 h-28 ${c.bg} rounded-full -translate-y-10 translate-x-10 blur-2xl pointer-events-none`} />

      <div className="relative">
        <div className="flex items-start justify-between mb-3">
          <p className="text-xs text-[#7b82a8] font-medium uppercase tracking-wider">{title}</p>
          {icon && <span className={`text-xl ${c.text}`}>{icon}</span>}
        </div>

        <p className={`text-2xl font-bold ${c.text} mb-1`}>{value}</p>

        {subtitle && <p className="text-xs text-[#7b82a8]">{subtitle}</p>}

        {trend !== undefined && (
          <div className={`mt-2 text-xs font-medium ${trend >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {trend >= 0 ? "↑" : "↓"} {Math.abs(trend)}% vs last month
          </div>
        )}
      </div>
    </div>
  );
}
