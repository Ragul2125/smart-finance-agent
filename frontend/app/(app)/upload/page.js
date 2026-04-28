"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../../lib/api";
import { formatCurrency } from "../../../lib/utils";

export default function UploadPage() {
  const router  = useRouter();
  const fileRef = useRef(null);
  const [file, setFile]       = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState(null);
  const [error, setError]     = useState("");

  function handleDrop(e) {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f?.name.endsWith(".csv")) { setFile(f); setError(""); }
    else setError("Please drop a CSV file.");
  }

  async function handleUpload() {
    if (!file) return;
    setLoading(true); setError(""); setResult(null);
    try {
      const data = await api.finance.upload(file);
      if (data.error) throw new Error(data.error);
      setResult(data);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#e8eaf6]">Upload Transactions</h1>
        <p className="text-sm text-[#7b82a8] mt-1">Upload your bank statement CSV to unlock AI-powered financial insights.</p>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200 ${
          dragging ? "border-brand-500 bg-brand-500/10"
          : file    ? "border-brand-500/40 bg-brand-500/5"
          : "border-[#1c2236] hover:border-[#252d42] hover:bg-[#0e1220]"
        }`}
        style={dragging ? { boxShadow: "0 0 32px rgba(139,92,246,0.2)" } : {}}
      >
        <input ref={fileRef} type="file" accept=".csv" onChange={(e) => { setFile(e.target.files[0]); setError(""); }} className="hidden" />
        {file ? (
          <div className="space-y-2">
            <div className="text-4xl">📄</div>
            <p className="font-semibold text-[#e8eaf6]">{file.name}</p>
            <p className="text-sm text-[#7b82a8]">{(file.size / 1024).toFixed(1)} KB — Click to change</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-5xl">📁</div>
            <div>
              <p className="font-semibold text-[#e8eaf6]">Drop your CSV here</p>
              <p className="text-sm text-[#7b82a8] mt-1">or click to browse files</p>
            </div>
            <p className="text-xs text-[#3a4460]">Supports CSV files up to 10MB</p>
          </div>
        )}
      </div>

      {/* Format guide */}
      <div className="card">
        <h3 className="text-sm font-semibold text-[#e8eaf6] mb-3">📋 Expected CSV Format</h3>
        <div className="bg-[#080b14] rounded-xl p-4 font-mono text-xs text-[#7b82a8] overflow-x-auto border border-[#1c2236]">
          <p className="text-brand-400">date,description,amount,category,type</p>
          <p>2024-01-01,Netflix Subscription,15.99,Entertainment,debit</p>
          <p>2024-01-03,Salary Deposit,3500.00,Income,credit</p>
          <p>2024-01-05,Grocery Store,85.50,Food,debit</p>
        </div>
        <p className="text-xs text-[#7b82a8] mt-3">
          <span className="text-amber-400">Note:</span> The <code className="text-brand-400">category</code> and <code className="text-brand-400">type</code> columns are optional — AI will auto-detect them.
        </p>
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">{error}</div>
      )}

      {file && !result && (
        <button onClick={handleUpload} disabled={loading} className="btn-primary w-full py-3 text-base">
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Processing transactions…
            </span>
          ) : "🚀 Analyze My Transactions"}
        </button>
      )}

      {result && (
        <div className="space-y-4">
          <div className="bg-emerald-900/15 border border-emerald-500/20 rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-2xl">✅</span>
              <div>
                <p className="font-semibold text-emerald-400">Upload Successful!</p>
                <p className="text-sm text-[#7b82a8]">{result.message}</p>
              </div>
            </div>
            {result.summary && (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Total Income",   value: formatCurrency(result.summary.totalIncome),   color: "text-emerald-400" },
                  { label: "Total Expenses", value: formatCurrency(result.summary.totalExpenses), color: "text-red-400"     },
                  { label: "Net Savings",    value: formatCurrency(result.summary.netSavings),    color: "text-brand-400"   },
                  { label: "Savings Rate",   value: `${result.summary.savingsRate}%`,             color: "text-amber-400"   },
                ].map((item) => (
                  <div key={item.label} className="bg-[#0e1220] border border-[#1c2236] rounded-xl p-3">
                    <p className="text-xs text-[#7b82a8]">{item.label}</p>
                    <p className={`text-lg font-bold ${item.color}`}>{item.value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button onClick={() => router.push("/dashboard")} className="btn-primary flex-1">View Dashboard →</button>
            <button onClick={() => { setFile(null); setResult(null); }} className="btn-secondary flex-1">Upload Another</button>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-[#3a4460]">
        Don&apos;t have a CSV?{" "}
        <a href="/sample_transactions.csv" download className="text-brand-400 hover:text-brand-300">Download sample file</a>
      </p>
    </div>
  );
}
