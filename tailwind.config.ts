import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#FFFFFF",
        "background-secondary": "#F7F6F8",
        foreground: "#44345D",
        muted: {
          DEFAULT: "#F7F6F8",
          foreground: "#77717F",
        },
        primary: {
          DEFAULT: "#8064A2",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#EDE4F7",
          foreground: "#44345D",
        },
        lavender: {
          light: "#EDE4F7",
          soft: "#F4EFFA",
          accent: "#8064A2",
          dark: "#44345D",
        },
        border: "#E8E3EC",
        input: "#E8E3EC",
        ring: "#8064A2",
        success: "#6D9B79",
        warning: "#D9A441",
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#44345D",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-plus-jakarta)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(68, 52, 93, 0.06), 0 1px 2px -1px rgba(68, 52, 93, 0.04)",
        elevated: "0 8px 24px -6px rgba(68, 52, 93, 0.10), 0 2px 6px -2px rgba(68, 52, 93, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
