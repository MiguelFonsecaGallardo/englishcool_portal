import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        y2kPink: "#FFC2E2",
        y2kLavender: "#DCD6FF",
        y2kSky: "#CBEBFF",
        y2kMint: "#C8F7E4",
        y2kButter: "#FFF3B8",
      },
      boxShadow: {
        y2k: "0 10px 30px -10px rgba(168, 85, 247, 0.25), inset 0 1px 0 rgba(255,255,255,0.85)",
      },
    },
  },
  plugins: [],
};
export default config;
