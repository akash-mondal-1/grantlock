import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        midnight: "#0B1220",
        ink: "#101827",
        muted: "#5B657A",
        canvas: "#F6F8FB",
        brand: {
          DEFAULT: "#2457D6",
          hover: "#1D46B3",
          subtle: "#EEF3FF",
        },
      },
      boxShadow: {
        soft: "0 1px 3px rgba(16, 24, 39, 0.05), 0 10px 28px rgba(16, 24, 39, 0.04)",
        elevated: "0 16px 40px rgba(11, 18, 32, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
