/**
 * API Client
 * Centralized fetch wrapper for all backend calls.
 * Automatically attaches JWT token from localStorage.
 */

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

/**
 * Core fetch wrapper
 */
async function request(endpoint, options = {}) {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || `Request failed: ${res.status}`);
  }

  return data;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const api = {
  auth: {
    register: (body) => request("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
    login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
    me: () => request("/api/auth/me"),
    updateProfile: (body) => request("/api/auth/profile", { method: "PUT", body: JSON.stringify(body) }),
  },

  finance: {
    // Upload CSV file
    upload: (file) => {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const formData = new FormData();
      formData.append("file", file);
      return fetch(`${BASE_URL}/api/finance/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      }).then((r) => r.json());
    },

    dashboard: () => request("/api/finance/dashboard"),
    subscriptions: (months = 2) => request(`/api/finance/subscriptions?months=${months}`),
    spending: (period = "monthly") => request(`/api/finance/spending?period=${period}`),
    budget: (body) => request("/api/finance/budget", { method: "POST", body: JSON.stringify(body) }),
    investments: (body) => request("/api/finance/investments", { method: "POST", body: JSON.stringify(body) }),
    chat: (body) => request("/api/finance/chat", { method: "POST", body: JSON.stringify(body) }),
    agent: (body) => request("/api/finance/agent", { method: "POST", body: JSON.stringify(body) }),

    // SSE streaming — returns an EventSource for real-time agent events
    agentStream: (message) => {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const url = `${BASE_URL}/api/finance/agent/stream?message=${encodeURIComponent(message)}`;
      // We can't set headers on EventSource, so we pass token as query param
      // The backend reads it from query if Authorization header is missing
      return new EventSource(`${url}&token=${token}`);
    },
    transactions: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/finance/transactions?${qs}`);
    },
    chatHistory: () => request("/api/finance/chat-history"),
  },
};

// ── Auth helpers ──────────────────────────────────────────────────────────────
export function saveToken(token) {
  if (typeof window !== "undefined") localStorage.setItem("token", token);
}

export function getToken() {
  if (typeof window !== "undefined") return localStorage.getItem("token");
  return null;
}

export function clearToken() {
  if (typeof window !== "undefined") localStorage.removeItem("token");
}

export function isLoggedIn() {
  return !!getToken();
}
