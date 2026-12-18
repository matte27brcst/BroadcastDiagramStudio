/** Build-time Tailwind config for the viewer: same theme as the page. */
module.exports = {
  // Markup + page scripts: many classes are built at runtime inside templates.
  content: [
    "./app/assets/index.html",
    "./.android-build/viewer-src/*.js",
    "./.android-build/viewer.js"
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      },
      colors: {
        broadcast: {
          900: "#0c0f14",
          800: "#151921",
          700: "#1e2430",
          600: "#2a3242",
          500: "#3d485e",
          accent: "#00e5ff",
          orange: "#ff6b00",
          green: "#00e676",
          red: "#ff1744",
          purple: "#ab47bc",
          video: "#ec4899",
          network: "#3b82f6"
        },
        viewer: {
          950: "#07090d",
          900: "#0c0f14",
          800: "#151921",
          700: "#1e2430",
          600: "#2a3242",
          accent: "#00e5ff",
          green: "#00e676",
          orange: "#ff6b00",
          purple: "#ab47bc",
          video: "#ec4899",
          network: "#3b82f6"
        }
      }
    }
  },
  plugins: []
};
