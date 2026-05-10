/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Tajawal", "Cairo", "Segoe UI", "Tahoma", "Arial", "sans-serif"],
        data: ["Segoe UI", "Tahoma", "Arial", "sans-serif"],
      },
      colors: {
        clinic: {
          50: "#f5f9ff",
          100: "#e7f0fb",
          200: "#d0dfef",
          300: "#9eb6cf",
          400: "#607a98",
          500: "#3f5774",
          600: "#2f435b",
          700: "#1e3147",
          800: "#122338",
          900: "#0b1526",
        },
        brand: {
          700: "#0f3b67",
          800: "#0b2948",
        },
        accent: {
          500: "#0ea5e9",
          600: "#14b8a6",
        },
      },
      boxShadow: {
        soft: "0 8px 14px rgba(2, 6, 23, 0.06)",
        panel: "0 18px 32px rgba(2, 6, 23, 0.08)",
      },
      borderRadius: {
        panel: "16px",
      },
      spacing: {
        18: "4.5rem",
      },
    },
  },
  plugins: [],
};
