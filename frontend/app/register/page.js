"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, saveToken } from "../../lib/api";

const RISK_OPTIONS = [
  { value: "conservative", label: "Conservative", desc: "Low risk — FD, Bonds, Liquid Funds", icon: "🛡️" },
  { value: "moderate",     label: "Moderate",     desc: "Balanced — Hybrid Funds, Large Cap",  icon: "⚖️" },
  { value: "aggressive",   label: "Aggressive",   desc: "High growth — Equity, SIP, Index",    icon: "🚀" },
];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", monthlyIncome: "", riskProfile: "moderate" });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  function handleChange(e) {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await api.auth.register({ ...form, monthlyIncome: parseFloat(form.monthlyIncome) || 0 });
      saveToken(data.token);
      router.push("/upload");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-[#080b14]">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 right-1/3 w-96 h-96 bg-brand-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 left-1/4 w-80 h-80 bg-indigo-500/5 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-brand-500/15 border border-brand-500/25 text-3xl mb-4"
               style={{ boxShadow: "0 0 24px rgba(139,92,246,0.2)" }}>
            💰
          </div>
          <h1 className="text-2xl font-bold text-[#e8eaf6]">Create your account</h1>
          <p className="text-sm text-[#7b82a8] mt-1">Start your financial journey</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            {[
              { name: "name",          label: "Full Name",            type: "text",     placeholder: "John Doe"         },
              { name: "email",         label: "Email",                type: "email",    placeholder: "you@example.com"  },
              { name: "password",      label: "Password",             type: "password", placeholder: "Min. 6 characters" },
              { name: "monthlyIncome", label: "Monthly Income (USD)", type: "number",   placeholder: "e.g. 5000"        },
            ].map((field) => (
              <div key={field.name}>
                <label className="block text-xs font-medium text-[#7b82a8] uppercase tracking-wider mb-1.5">
                  {field.label}
                </label>
                <input
                  type={field.type} name={field.name}
                  value={form[field.name]} onChange={handleChange}
                  placeholder={field.placeholder}
                  required={field.name !== "monthlyIncome"}
                  className="input"
                />
              </div>
            ))}

            {/* Risk Profile */}
            <div>
              <label className="block text-xs font-medium text-[#7b82a8] uppercase tracking-wider mb-2">
                Investment Risk Profile
              </label>
              <div className="space-y-2">
                {RISK_OPTIONS.map((opt) => (
                  <label key={opt.value}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                      form.riskProfile === opt.value
                        ? "border-brand-500/40 bg-brand-500/10"
                        : "border-[#1c2236] hover:border-[#252d42]"
                    }`}
                  >
                    <input type="radio" name="riskProfile" value={opt.value}
                      checked={form.riskProfile === opt.value} onChange={handleChange}
                      className="accent-violet-500" />
                    <span className="text-lg">{opt.icon}</span>
                    <div>
                      <p className="text-sm font-semibold text-[#e8eaf6]">{opt.label}</p>
                      <p className="text-xs text-[#7b82a8]">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {error && (
              <div className="bg-red-900/20 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>

          <p className="text-center text-sm text-[#7b82a8] mt-5">
            Already have an account?{" "}
            <Link href="/login" className="text-brand-400 hover:text-brand-300 font-medium">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
