import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#070b14",
        panel: "#0d1424",
        panel2: "#121c33",
        line: "#1e2a47",
        buy: "#16c784",
        sell: "#ea3943",
        gold: "#f0b90b",
      },
    },
  },
  plugins: [],
};
export default config;
