import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        app: v("app"),
        card: v("card"),
        card2: v("card2"),
        fill: v("fill"),
        ink: v("ink"),
        sub: v("sub"),
        line: v("line"),
        accent: v("accent"),
        ok: v("ok"),
        warn: v("warn"),
        bad: v("bad"),
      },
      fontFamily: {
        sans: [
          "-apple-system", "BlinkMacSystemFont", "SF Pro Display", "SF Pro Text", "Inter",
          "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif",
        ],
      },
      boxShadow: {
        card: "var(--shadow)",
        pop: "0 20px 60px -12px rgba(0,0,0,.35)",
      },
      opacity: { 6: "0.06", 8: "0.08", 12: "0.12" },
      borderRadius: { "4xl": "32px" },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "sheet-up": { from: { opacity: "0", transform: "translateY(40px) scale(.98)" }, to: { opacity: "1", transform: "none" } },
        "pop-in": { from: { opacity: "0", transform: "scale(.94)" }, to: { opacity: "1", transform: "none" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-12px)" } },
      },
      animation: {
        "fade-up": "fade-up .5s cubic-bezier(.2,.8,.2,1) both",
        "fade-in": "fade-in .25s ease both",
        "sheet-up": "sheet-up .35s cubic-bezier(.2,.9,.25,1) both",
        "pop-in": "pop-in .25s cubic-bezier(.2,.9,.25,1) both",
        float: "float 9s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
