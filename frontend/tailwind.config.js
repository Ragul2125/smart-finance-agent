/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // New palette: Electric Violet / Indigo — premium fintech
        brand: {
          50:  "#f5f3ff",
          100: "#ede9fe",
          300: "#c4b5fd",
          400: "#a78bfa",
          500: "#8b5cf6",   // primary accent — violet
          600: "#7c3aed",
          700: "#6d28d9",
        },
        // Surface colors — deep navy base
        surface: {
          900: "#080b14",   // page background
          800: "#0e1220",   // card background
          700: "#141929",   // card hover
          600: "#1c2236",   // border
          500: "#252d42",   // border hover / muted bg
          400: "#3a4460",   // subtle text bg
        },
        // Semantic
        success: {
          400: "#34d399",
          500: "#10b981",
          900: "#064e3b",
        },
        danger: {
          400: "#f87171",
          500: "#ef4444",
          900: "#450a0a",
        },
        warn: {
          400: "#fbbf24",
          500: "#f59e0b",
          900: "#451a03",
        },
        info: {
          400: "#60a5fa",
          500: "#3b82f6",
          900: "#1e3a5f",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl:  "0.875rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        card:  "0 0 0 1px rgba(139,92,246,0.08), 0 4px 24px rgba(0,0,0,0.4)",
        glow:  "0 0 24px rgba(139,92,246,0.25)",
        "glow-sm": "0 0 12px rgba(139,92,246,0.15)",
      },
    },
  },
  plugins: [],
};
