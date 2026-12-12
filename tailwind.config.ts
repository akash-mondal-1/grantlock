import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#101827",
        muted: "#667085",
        canvas: "#f6f8fb",
        brand: "#2457d6",
      },
      boxShadow: {
        soft: "0 12px 36px rgba(16, 24, 39, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
