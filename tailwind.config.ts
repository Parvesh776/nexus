import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        nexus: {
          bg: "#0a0a0f",
          sidebar: "#111118",
          panel: "#16161f",
          border: "#2a2a3a",
          accent: "#6366f1",
          "accent-hover": "#818cf8",
          text: "#e2e8f0",
          "text-muted": "#94a3b8",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
