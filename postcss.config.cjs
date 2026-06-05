module.exports = {
  plugins: {
    // Point Tailwind to the CJS config to avoid potential TS config resolution issues
    tailwindcss: { config: './tailwind.config.cjs' },
    autoprefixer: {},
  },
}
