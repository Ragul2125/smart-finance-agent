"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { api, BASE_URL } from "../../../lib/api";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const SUGGESTIONS = [
  "Where is my money leaking?",
  "Analyze my spending patterns",
  "Create a monthly budget for me",
  "Where should I invest my savings?",
  "How can I save more money?",
  "What subscriptions should I cancel?",
  "Explain the 50/30/20 rule",
  "How do I start investing in index funds?",
];

const TOOL_META = {
  transaction_reader_tool:    { icon: "📄", label: "Reading Transactions",     color: "blue",   desc: "Parsing your CSV data"              },
  subscription_detector_tool: { icon: "🔔", label: "Detecting Subscriptions",  color: "yellow", desc: "Scanning for recurring charges"     },
  spending_analyzer_tool:     { icon: "📊", label: "Analyzing Spending",       color: "violet", desc: "Breaking down your categories"      },
  budget_planner_tool:        { icon: "📋", label: "Planning Budget",          color: "green",  desc: "Applying the 50/30/20 rule"         },
  investment_advisor_tool:    { icon: "📈", label: "Advising Investments",     color: "blue",   desc: "Calculating SIP projections"        },
  rag_retriever_tool:         { icon: "🔍", label: "Searching Knowledge Base", color: "violet", desc: "Finding relevant finance knowledge" },
};

const COLOR_MAP = {
  violet: { bg: "bg-violet-900/20", border: "border-violet-500/30", text: "text-violet-400", dot: "bg-violet-400", ring: "ring-violet-500/30" },
  blue:   { bg: "bg-blue-900/20",   border: "border-blue-500/30",   text: "text-blue-400",   dot: "bg-blue-400",   ring: "ring-blue-500/30"   },
  green:  { bg: "bg-emerald-900/20",border: "border-emerald-500/30",text: "text-emerald-400",dot: "bg-emerald-400",ring: "ring-emerald-500/30" },
  yellow: { bg: "bg-amber-900/20",  border: "border-amber-500/30",  text: "text-amber-400",  dot: "bg-amber-400",  ring: "ring-amber-500/30"  },
};

// ─────────────────────────────────────────────────────────────────────────────
// LIVE AGENT PROCESSING PANEL
// Shows in real-time as the agent calls each tool
// ─────────────────────────────────────────────────────────────────────────────

function AgentProcessingPanel({ steps, phase }) {
  // phase: "thinking" | "working" | "done"
  const allTools = Object.keys(TOOL_META);

  return (
    <div className="flex gap-3">
      {/* Avatar */}
      <div className="w-8 h-8 rounded-xl bg-[#141929] border border-brand-500/30 flex items-center justify-center text-sm flex-shrink-0"
           style={{ boxShadow: "0 0 12px rgba(139,92,246,0.2)" }}>
        🤖
      </div>

      {/* Panel */}
      <div className="flex-1 max-w-[85%] bg-[#0a0d1a] border border-[#1c2236] rounded-2xl rounded-tl-sm overflow-hidden"
           style={{ boxShadow: "0 0 0 1px rgba(139,92,246,0.08), 0 4px 24px rgba(0,0,0,0.4)" }}>

        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1c2236] bg-[#0e1220]">
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce"
                style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
          </div>
          <span className="text-xs font-semibold text-brand-300 uppercase tracking-wider">
            {phase === "thinking" ? "Agent is thinking…"
             : phase === "done"   ? "Processing complete"
             : "Agent is working…"}
          </span>
          {phase !== "done" && (
            <span className="ml-auto text-xs text-[#7b82a8]">
              {steps.filter(s => s.status === "done").length}/{steps.length} tools done
            </span>
          )}
        </div>

        {/* Query display */}
        <div className="px-4 pt-3 pb-2">
          <p className="text-xs text-[#7b82a8] uppercase tracking-wider mb-1">Processing query</p>
        </div>

        {/* Tool pipeline */}
        <div className="px-4 pb-4 space-y-2">
          {steps.length === 0 && phase === "thinking" && (
            <div className="flex items-center gap-3 py-2">
              <div className="w-6 h-6 rounded-lg bg-brand-500/10 border border-brand-500/20 flex items-center justify-center">
                <span className="w-2 h-2 bg-brand-400 rounded-full animate-pulse" />
              </div>
              <span className="text-xs text-[#7b82a8]">Deciding which tools to use…</span>
            </div>
          )}

          {steps.map((step, i) => {
            const meta   = TOOL_META[step.tool] || { icon: "🔧", label: step.tool, color: "violet", desc: "" };
            const colors = COLOR_MAP[meta.color] || COLOR_MAP.violet;
            const isDone = step.status === "done";
            const isActive = step.status === "calling";

            return (
              <div key={i}
                className={`flex items-start gap-3 p-3 rounded-xl border transition-all duration-500 ${
                  isDone   ? `${colors.bg} ${colors.border}` :
                  isActive ? "bg-brand-500/8 border-brand-500/25 animate-pulse" :
                  "bg-[#0e1220] border-[#1c2236]"
                }`}
              >
                {/* Step number + status icon */}
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 transition-all duration-300 ${
                  isDone   ? `${colors.bg} border ${colors.border}` :
                  isActive ? "bg-brand-500/20 border border-brand-500/30" :
                  "bg-[#141929] border border-[#1c2236]"
                }`}>
                  {isDone ? (
                    <span className={`text-xs font-bold ${colors.text}`}>✓</span>
                  ) : isActive ? (
                    <span className="w-3 h-3 border-2 border-brand-500/40 border-t-brand-400 rounded-full animate-spin block" />
                  ) : (
                    <span className="text-xs text-[#3a4460]">{i + 1}</span>
                  )}
                </div>

                {/* Tool info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{meta.icon}</span>
                    <span className={`text-sm font-semibold ${isDone ? colors.text : isActive ? "text-brand-300" : "text-[#7b82a8]"}`}>
                      {meta.label}
                    </span>
                    {isActive && (
                      <span className="text-xs text-brand-400 animate-pulse">running…</span>
                    )}
                  </div>

                  {/* Description while calling */}
                  {isActive && (
                    <p className="text-xs text-[#7b82a8] mt-0.5">{meta.desc}</p>
                  )}

                  {/* Result summary when done */}
                  {isDone && step.resultSummary && (
                    <p className={`text-xs mt-0.5 ${colors.text} opacity-80`}>
                      ✓ {step.resultSummary}
                    </p>
                  )}
                </div>

                {/* Duration badge */}
                {isDone && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${colors.bg} ${colors.text} border ${colors.border} flex-shrink-0`}>
                    done
                  </span>
                )}
              </div>
            );
          })}

          {/* "Synthesizing answer" step — shows after all tools done */}
          {phase === "done" && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-900/15 border border-emerald-500/20">
              <div className="w-7 h-7 rounded-lg bg-emerald-900/30 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-bold text-emerald-400">✓</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-400">Answer ready</p>
                <p className="text-xs text-[#7b82a8]">Used {steps.length} tool{steps.length !== 1 ? "s" : ""} to answer your question</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPLETED MESSAGE — shown after agent finishes
// ─────────────────────────────────────────────────────────────────────────────

function AgentMessage({ msg }) {
  const [showTrace, setShowTrace] = useState(false);

  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-xl bg-[#141929] border border-[#1c2236] flex items-center justify-center text-sm flex-shrink-0">
        🤖
      </div>

      <div className="max-w-[78%] bg-[#0e1220] border border-[#1c2236] rounded-2xl rounded-tl-sm overflow-hidden">
        {/* Message body */}
        <div className="px-4 py-3 text-sm text-[#c8cae0] leading-relaxed">
          {msg.content.split("\n").map((line, i) =>
            line.trim() ? <p key={i} className={i > 0 ? "mt-2" : ""}>{line}</p> : null
          )}
        </div>

        {/* Tools used strip */}
        {msg.toolsUsed?.length > 0 && (
          <div className="px-4 pb-3 flex flex-wrap gap-1.5">
            {msg.toolsUsed.map((t) => {
              const meta   = TOOL_META[t] || { icon: "🔧", label: t, color: "violet" };
              const colors = COLOR_MAP[meta.color] || COLOR_MAP.violet;
              return (
                <span key={t} className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border ${colors.bg} ${colors.border} ${colors.text}`}>
                  {meta.icon} {meta.label}
                </span>
              );
            })}
          </div>
        )}

        {/* Action items */}
        {msg.actionItems?.length > 0 && (
          <div className="px-4 pb-3 pt-1 border-t border-[#1c2236]">
            <p className="text-xs font-semibold text-brand-400 uppercase tracking-wider mb-2">✅ Action Items</p>
            <ul className="space-y-1.5">
              {msg.actionItems.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-[#7b82a8]">
                  <span className="text-brand-400 mt-0.5 flex-shrink-0">→</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Reasoning trace toggle */}
        {msg.reasoningSteps?.length > 0 && (
          <div className="px-4 pb-3 border-t border-[#1c2236] pt-2">
            <button onClick={() => setShowTrace(p => !p)}
              className="flex items-center gap-1.5 text-xs text-[#7b82a8] hover:text-brand-400 transition-colors">
              <span className={`transition-transform duration-200 ${showTrace ? "rotate-90" : ""}`}>▶</span>
              🧠 {showTrace ? "Hide" : "Show"} reasoning trace
              <span className="ml-1 px-1.5 py-0.5 bg-brand-500/10 border border-brand-500/20 rounded-full text-brand-400 text-[10px]">
                {msg.reasoningSteps.length} steps
              </span>
            </button>

            {showTrace && (
              <div className="mt-3 space-y-2">
                {msg.reasoningSteps.map((step, i) => {
                  const meta   = TOOL_META[step.tool] || { icon: "🔧", label: step.tool, color: "violet" };
                  const colors = COLOR_MAP[meta.color] || COLOR_MAP.violet;
                  return (
                    <div key={i} className={`flex items-start gap-2 p-2 rounded-lg ${colors.bg} border ${colors.border}`}>
                      <span className={`text-xs font-bold ${colors.text} flex-shrink-0 mt-0.5`}>{i + 1}</span>
                      <div>
                        <span className={`text-xs font-semibold ${colors.text}`}>{meta.icon} {meta.label}</span>
                        {step.resultSummary && (
                          <p className="text-xs text-[#7b82a8] mt-0.5">{step.resultSummary}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// USER MESSAGE
// ─────────────────────────────────────────────────────────────────────────────

function UserMessage({ content }) {
  return (
    <div className="flex gap-3 flex-row-reverse">
      <div className="w-8 h-8 rounded-xl bg-brand-500/20 text-brand-400 border border-brand-500/25 flex items-center justify-center text-sm flex-shrink-0">
        👤
      </div>
      <div className="max-w-[78%] bg-brand-500/15 border border-brand-500/20 rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-[#e8eaf6] leading-relaxed">
        {content}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CLASSIC TYPING INDICATOR
// ─────────────────────────────────────────────────────────────────────────────

function ClassicTyping() {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-xl bg-[#141929] border border-[#1c2236] flex items-center justify-center text-sm flex-shrink-0">💬</div>
      <div className="bg-[#0e1220] border border-[#1c2236] rounded-2xl rounded-tl-sm px-4 py-3">
        <div className="flex gap-1 items-center h-4">
          {[0,1,2].map(i => (
            <span key={i} className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN CHAT PAGE
// ─────────────────────────────────────────────────────────────────────────────

export default function ChatPage() {
  const [messages,   setMessages]   = useState([{
    role: "assistant",
    content: "Hi! I'm your Smart Finance Copilot 👋\n\nI can help you understand your spending, detect subscription leaks, create a budget, and suggest investments.\n\nSwitch to Agent Mode to see me reason through your question step-by-step in real-time.",
  }]);
  const [input,      setInput]      = useState("");
  const [loading,    setLoading]    = useState(false);
  const [agentMode,  setAgentMode]  = useState(true);

  // Live agent state — shown while agent is processing
  const [liveSteps,  setLiveSteps]  = useState([]);   // tool steps as they arrive
  const [livePhase,  setLivePhase]  = useState(null); // "thinking" | "working" | "done" | null

  const bottomRef  = useRef(null);
  const inputRef   = useRef(null);
  const esRef      = useRef(null); // EventSource ref

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, liveSteps, livePhase]);

  // Clean up EventSource on unmount
  useEffect(() => () => esRef.current?.close(), []);

  // ── Send message ────────────────────────────────────────────────────────────
  async function sendMessage(text) {
    const userText = (text || input).trim();
    if (!userText || loading) return;

    setInput("");
    setMessages(p => [...p, { role: "user", content: userText }]);
    setLoading(true);

    if (agentMode) {
      await sendAgentMessage(userText);
    } else {
      await sendClassicMessage(userText);
    }
  }

  // ── Agent mode: SSE streaming ───────────────────────────────────────────────
  async function sendAgentMessage(userText) {
    setLiveSteps([]);
    setLivePhase("thinking");

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : "";
    const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";
    const url = `${BACKEND}/api/finance/agent/stream?message=${encodeURIComponent(userText)}&token=${token}`;

    const es = new EventSource(url);
    esRef.current = es;

    es.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);

        switch (event.type) {
          case "start":
            setLivePhase("thinking");
            break;

          case "tool_start":
            setLivePhase("working");
            setLiveSteps(prev => [...prev, {
              tool:   event.tool,
              label:  event.label,
              icon:   event.icon,
              color:  event.color,
              step:   event.step,
              status: "calling",
            }]);
            break;

          case "tool_done":
            setLiveSteps(prev => prev.map(s =>
              s.tool === event.tool && s.status === "calling"
                ? { ...s, status: "done", resultSummary: event.resultSummary }
                : s
            ));
            break;

          case "thinking":
            setLivePhase("working");
            break;

          case "done":
            // Show "done" phase briefly, then move to message
            setLivePhase("done");
            setTimeout(() => {
              setMessages(prev => [...prev, {
                role:           "assistant",
                content:        event.response,
                actionItems:    event.actionItems || [],
                reasoningSteps: event.reasoningSteps || [],
                toolsUsed:      event.toolsUsed || [],
                agentMode:      true,
              }]);
              setLiveSteps([]);
              setLivePhase(null);
              setLoading(false);
              inputRef.current?.focus();
            }, 800); // brief pause so user sees "done" state
            es.close();
            break;

          case "error":
            setMessages(prev => [...prev, {
              role:    "assistant",
              content: `Sorry, the agent encountered an error: ${event.error}`,
            }]);
            setLiveSteps([]);
            setLivePhase(null);
            setLoading(false);
            es.close();
            break;
        }
      } catch (err) {
        console.error("SSE parse error:", err);
      }
    };

    es.onerror = () => {
      setMessages(prev => [...prev, {
        role:    "assistant",
        content: "Connection to agent lost. Please try again.",
      }]);
      setLiveSteps([]);
      setLivePhase(null);
      setLoading(false);
      es.close();
    };
  }

  // ── Classic mode ────────────────────────────────────────────────────────────
  async function sendClassicMessage(userText) {
    try {
      const history = messages.slice(-6).map(m => ({ role: m.role, content: m.content }));
      const data = await api.finance.chat({ message: userText, chatHistory: history });
      setMessages(prev => [...prev, {
        role:        "assistant",
        content:     data.response || "I couldn't process that.",
        actionItems: data.actionItems || [],
        agentMode:   false,
      }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-5 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-[#e8eaf6]">AI Finance Chat</h1>
          <p className="text-sm text-[#7b82a8] mt-0.5">
            {agentMode
              ? "LangGraph ReAct Agent — live tool execution panel"
              : "Classic mode — manual tool orchestration"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-900/20 border border-emerald-500/20 rounded-full">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-xs text-emerald-400 font-medium">AI Online</span>
          </div>

          <button
            onClick={() => { if (!loading) setAgentMode(p => !p); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 ${
              agentMode
                ? "bg-brand-500/15 border-brand-500/30 text-brand-400"
                : "bg-[#141929] border-[#1c2236] text-[#7b82a8] hover:border-[#252d42]"
            }`}
            style={agentMode ? { boxShadow: "0 0 12px rgba(139,92,246,0.15)" } : {}}
          >
            {agentMode ? "🤖 Agent Mode" : "💬 Classic Mode"}
          </button>
        </div>
      </div>

      {/* ── Agent mode explainer (first visit) ── */}
      {agentMode && messages.length === 1 && !loading && (
        <div className="flex-shrink-0 mb-4 bg-brand-500/6 border border-brand-500/15 rounded-xl px-4 py-3">
          <div className="flex items-start gap-3">
            <span className="text-xl mt-0.5">🤖</span>
            <div>
              <p className="text-xs font-semibold text-brand-300 mb-1">Live Agent Processing Panel</p>
              <p className="text-xs text-[#7b82a8] leading-relaxed">
                When you ask a question, you&apos;ll see a live panel showing exactly which tools the agent calls,
                what each tool is doing, and the result — all in real-time before the final answer appears.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Messages + Live Panel ── */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1">
        {messages.map((msg, i) => (
          msg.role === "user"
            ? <UserMessage key={i} content={msg.content} />
            : msg.agentMode
              ? <AgentMessage key={i} msg={msg} />
              : (
                <div key={i} className="flex gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#141929] border border-[#1c2236] flex items-center justify-center text-sm flex-shrink-0">💬</div>
                  <div className="max-w-[78%] bg-[#0e1220] border border-[#1c2236] rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-[#c8cae0] leading-relaxed">
                    {msg.content.split("\n").map((line, j) =>
                      line.trim() ? <p key={j} className={j > 0 ? "mt-2" : ""}>{line}</p> : null
                    )}
                    {msg.actionItems?.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#1c2236]">
                        <p className="text-xs font-semibold text-brand-400 mb-2">✅ Action Items</p>
                        <ul className="space-y-1">
                          {msg.actionItems.map((item, k) => (
                            <li key={k} className="flex items-start gap-2 text-xs text-[#7b82a8]">
                              <span className="text-brand-400 mt-0.5">→</span>{item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )
        ))}

        {/* ── LIVE AGENT PROCESSING PANEL ── */}
        {livePhase && (
          <AgentProcessingPanel steps={liveSteps} phase={livePhase} />
        )}

        {/* Classic typing indicator */}
        {loading && !agentMode && <ClassicTyping />}

        <div ref={bottomRef} />
      </div>

      {/* ── Suggestions ── */}
      {messages.length === 1 && !loading && (
        <div className="flex-shrink-0 mb-4">
          <p className="text-xs text-[#7b82a8] mb-2 uppercase tracking-wider">Try asking:</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map(s => (
              <button key={s} onClick={() => sendMessage(s)}
                className="text-xs px-3 py-1.5 bg-[#0e1220] border border-[#1c2236] rounded-full text-[#7b82a8] hover:text-brand-400 hover:border-brand-500/30 transition-all duration-150">
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Input ── */}
      <div className="flex-shrink-0 flex gap-3 items-end">
        <div className="flex-1">
          <textarea ref={inputRef} value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder={agentMode ? "Ask the agent — watch it reason through your question live…" : "Ask a finance question…"}
            rows={1} className="input resize-none py-3.5 leading-relaxed"
            style={{ minHeight: "52px", maxHeight: "140px" }}
            disabled={loading}
          />
        </div>
        <button onClick={() => sendMessage()} disabled={!input.trim() || loading}
          className="btn-primary h-[52px] px-5 flex-shrink-0">
          {loading
            ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin block" />
            : "Send"}
        </button>
      </div>

      <p className="text-center text-xs text-[#3a4460] mt-2 flex-shrink-0">
        Enter to send · Shift+Enter for new line
        {agentMode && " · Live tool execution panel shows agent reasoning in real-time"}
      </p>
    </div>
  );
}
