/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      boxShadow: {
        glow: '0 25px 50px -12px rgba(59, 130, 246, 0.35)',
      },
    },
  },
  plugins: [],
}

module.exports = config
