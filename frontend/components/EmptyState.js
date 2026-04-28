"use client";

import Link from "next/link";

export default function EmptyState({ icon = "📂", title, description, actionLabel, actionHref }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-3xl mb-5"
           style={{ boxShadow: "0 0 24px rgba(139,92,246,0.15)" }}>
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-[#e8eaf6] mb-2">{title}</h3>
      <p className="text-sm text-[#7b82a8] max-w-sm mb-6 leading-relaxed">{description}</p>
      {actionLabel && actionHref && (
        <Link href={actionHref} className="btn-primary">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
