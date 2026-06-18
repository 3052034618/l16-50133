/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1rem",
    },
    extend: {
      colors: {
        library: {
          "ink-green": "#1B4332",
          "deep-green": "#2D6A4F",
          "forest-green": "#40916C",
          "mint-green": "#52B788",
          "light-green": "#74C69D",
          "pale-green": "#B7E4C7",
          "warm-gold": "#D4A373",
          "soft-gold": "#E9C46A",
          ivory: "#FAF8F5",
          cream: "#F5F1E8",
          slate: "#4A4E5A",
          "slate-light": "#6B7280",
          "danger-red": "#DC2626",
          "warning-amber": "#F59E0B",
          "success-green": "#10B981",
        },
      },
      fontFamily: {
        song: ['"Noto Serif SC"', '"Source Han Serif CN"', '"思源宋体"', "serif"],
        sans: ['"Noto Sans SC"', '"Source Han Sans CN"', '"思源黑体"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 4px 20px -2px rgba(27, 67, 50, 0.08)",
        "card-hover": "0 8px 30px -4px rgba(27, 67, 50, 0.15)",
        soft: "0 2px 10px rgba(74, 78, 90, 0.06)",
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-in-out",
        "slide-up": "slideUp 0.4s ease-out",
        "slide-in-right": "slideInRight 0.3s ease-out",
        "scan-line": "scanLine 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideInRight: {
          "0%": { opacity: "0", transform: "translateX(30px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        scanLine: {
          "0%, 100%": { transform: "translateY(0)", opacity: "0.8" },
          "50%": { transform: "translateY(100%)", opacity: "0.2" },
        },
      },
    },
  },
  plugins: [],
};
