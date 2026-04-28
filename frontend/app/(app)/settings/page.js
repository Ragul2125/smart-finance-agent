"use client";

import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

const RISK_OPTIONS = [
  { value: "conservative", label: "Conservative", desc: "Low risk — FD, Bonds, Liquid Funds", icon: "🛡️" },
  { value: "moderate",     label: "Moderate",     desc: "Balanced — Hybrid Funds, Large Cap",  icon: "⚖️" },
  { value: "aggressive",   label: "Aggressive",   desc: "High growth — Equity, SIP, Index",    icon: "🚀" },
];

export default function SettingsPage() {
  const [user, setUser]       = useState(null);
  const [form, setForm]       = useState({ name: "", monthlyIncome: "", riskProfile: "moderate", currency: "USD" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError]     = useState("");

  useEffect(() => {
    api.auth.me()
      .then((d) => { setUser(d.user); setForm({ name: d.user.name || "", monthlyIncome: d.user.monthlyIncome || "", riskProfile: d.user.riskProfile || "moderate", currency: d.user.currency || "USD" }); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault(); setSaving(true); setError(""); setSuccess(false);
    try {
      await api.auth.updateProfile({ ...form, monthlyIncome: parseFloat(form.monthlyIncome) || 0 });
      setSuccess(true);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <div className="w-8 h-8 border-2 border-[#1c2236] border-t-brand-500 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-full space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#e8eaf6]">Settings</h1>
        <p className="text-sm text-[#7b82a8] mt-0.5">Manage your profile and preferences</p>
      </div>

      <form onSubmit={handleSave} className=" flex justify-between">
        <div className="card space-y-5 w-[48%]">
          <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider">Profile</h2>
          {[
            { name: "name",          label: "Full Name",            type: "text",   placeholder: "Your name"  },
            { name: "monthlyIncome", label: "Monthly Income (USD)", type: "number", placeholder: "e.g. 5000"  },
          ].map((f) => (
            <div key={f.name}>
              <label className="block text-xs font-medium text-[#7b82a8] uppercase tracking-wider mb-1.5">{f.label}</label>
              <input type={f.type} name={f.name} value={form[f.name]}
                onChange={(e) => { setForm((p) => ({ ...p, [e.target.name]: e.target.value })); setSuccess(false); }}
                placeholder={f.placeholder} className="input" />
            </div>
          ))}
          <div>
            <label className="block text-xs font-medium text-[#7b82a8] uppercase tracking-wider mb-1.5">Email</label>
            <input type="email" value={user?.email || ""} disabled className="input opacity-40 cursor-not-allowed" />
            <p className="text-xs text-[#3a4460] mt-1">Email cannot be changed</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#7b82a8] uppercase tracking-wider mb-1.5">Currency</label>
            <select name="currency" value={form.currency}
              onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))} className="input">
              <option value="USD">USD — US Dollar</option>
              <option value="INR">INR — Indian Rupee</option>
              <option value="EUR">EUR — Euro</option>
              <option value="GBP">GBP — British Pound</option>
            </select>
          </div>
        </div>

        <div className="card space-y-4 w-[48%]" >
          <div>
            <h2 className="text-sm font-semibold text-[#e8eaf6] uppercase tracking-wider">Investment Risk Profile</h2>
            <p className="text-xs text-[#7b82a8] mt-0.5">Determines the investment recommendations you receive</p>
          </div>
          <div className="space-y-2">
            {RISK_OPTIONS.map((opt) => (
              <label key={opt.value}
                className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-150 ${
                  form.riskProfile === opt.value
                    ? "border-brand-500/40 bg-brand-500/10"
                    : "border-[#1c2236] hover:border-[#252d42]"
                }`}
                style={form.riskProfile === opt.value ? { boxShadow: "0 0 12px rgba(139,92,246,0.1)" } : {}}
              >
                <input type="radio" name="riskProfile" value={opt.value}
                  checked={form.riskProfile === opt.value}
                  onChange={(e) => setForm((p) => ({ ...p, riskProfile: e.target.value }))}
                  className="accent-violet-500" />
                <span className="text-lg">{opt.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-[#e8eaf6]">{opt.label}</p>
                  <p className="text-xs text-[#7b82a8] mt-0.5">{opt.desc}</p>
                </div>
              </label>
            ))}
          </div>
          
        </div>

        
      </form>
{error   && <div className="bg-red-900/20 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">{error}</div>}
        {success && <div className="bg-emerald-900/20 border border-emerald-500/20 rounded-xl px-4 py-3 text-sm text-emerald-400">✅ Profile updated successfully!</div>}

        <button type="submit" disabled={saving} className="btn-primary w-full py-3">{saving ? "Saving…" : "Save Changes"}</button>
      <div className="card border-red-500/15">
        <h2 className="text-sm font-semibold text-red-400 uppercase tracking-wider mb-3">Danger Zone</h2>
        <p className="text-sm text-[#7b82a8] mb-4">Deleting your data removes all transactions, budgets, and chat history. This cannot be undone.</p>
        <button onClick={() => alert("Contact support to delete your account.")}
          className="px-4 py-2 rounded-xl text-sm font-medium text-red-400 border border-red-500/20 hover:bg-red-900/15 transition-all duration-150">
          Delete All My Data
        </button>
      </div>
    </div>
  );
}
