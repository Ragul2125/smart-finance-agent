"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearToken } from "../lib/api";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard",  icon: "📊" },
  { href: "/upload",    label: "Upload CSV", icon: "📁" },
  { href: "/insights",  label: "Insights",   icon: "🔍" },
  { href: "/chat",      label: "AI Chat",    icon: "💬" },
  { href: "/settings",  label: "Settings",   icon: "⚙️"  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router   = useRouter();

  function handleLogout() {
    clearToken();
    router.push("/login");
  }

  return (
    <aside className="fixed left-0 top-0 h-full w-60 bg-[#080b14] border-r border-[#1c2236] flex flex-col z-40">
      {/* Logo */}
      <div className="px-6 py-6 border-b border-[#1c2236]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-500/20 border border-brand-500/30 flex items-center justify-center text-lg"
               style={{ boxShadow: "0 0 12px rgba(139,92,246,0.2)" }}>
            💰
          </div>
          <div>
            <p className="font-bold text-[#e8eaf6] text-sm leading-tight">Smart Finance</p>
            <p className="text-[10px] text-[#7b82a8] uppercase tracking-widest">AI Copilot</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                active
                  ? "bg-brand-500/15 text-brand-400 border border-brand-500/25"
                  : "text-[#7b82a8] hover:text-[#e8eaf6] hover:bg-[#0e1220]"
              }`}
              style={active ? { boxShadow: "0 0 12px rgba(139,92,246,0.1)" } : {}}
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
              {active && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-brand-400" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-[#1c2236]">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#7b82a8] hover:text-red-400 hover:bg-red-900/10 transition-all duration-150"
        >
          <span className="text-base">🚪</span>
          Logout
        </button>
      </div>
    </aside>
  );
}
