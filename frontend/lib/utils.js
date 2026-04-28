/**
 * Utility helpers
 */

/**
 * Format a number as currency
 */
export function formatCurrency(amount, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

/**
 * Format a percentage
 */
export function formatPercent(value) {
  return `${(value || 0).toFixed(1)}%`;
}

/**
 * Merge class names (simple version without clsx dependency issues)
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

/**
 * Get color for a spending status
 */
export function statusColor(status) {
  switch (status) {
    case "danger": return "text-red-400";
    case "warning": return "text-yellow-400";
    case "success": return "text-green-400";
    default: return "text-blue-400";
  }
}

/**
 * Get background color for a category
 */
export function categoryColor(category) {
  const colors = {
    Food: "#22c55e",
    Shopping: "#3b82f6",
    Entertainment: "#a855f7",
    Transport: "#f59e0b",
    Utilities: "#06b6d4",
    Health: "#ec4899",
    Software: "#8b5cf6",
    Education: "#14b8a6",
    Savings: "#10b981",
    Income: "#22c55e",
    Housing: "#f97316",
    Other: "#6b7280",
  };
  return colors[category] || "#6b7280";
}

/**
 * Truncate text to a max length
 */
export function truncate(text, max = 40) {
  if (!text) return "";
  return text.length > max ? text.slice(0, max) + "…" : text;
}

/**
 * Format a date string
 */
export function formatDate(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
