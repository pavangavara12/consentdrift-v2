/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
      },
      colors: {
        ivory: {
          DEFAULT: '#F7F6F0',
          secondary: '#F0EFE7',
          highlight: '#EDE8D9',
          border: '#E8E7DE',
        },
        forest: {
          DEFAULT: '#174D32',
          secondary: '#286343',
          sage: '#A8B9A4',
        },
        charcoal: {
          DEFAULT: '#202720',
          muted: '#777F76',
        },
        risk: {
          low: '#438A63',
          medium: '#C58B35',
          high: '#BD5148',
          insufficient: '#8A8E88',
        },
      },
    },
  },
  plugins: [],
};
