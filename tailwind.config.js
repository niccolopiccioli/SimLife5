/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: '#05070d', soft: '#0a0e17', card: '#0d1220', elevated: '#131a2b', sunken: '#080b12' },
        line: { DEFAULT: '#1e2739', soft: '#151d2c' },
        ink: { DEFAULT: '#eef2f9', muted: '#9aa7bc', dim: '#71809c' },
        brand: { 50: '#eef4ff', 100: '#d9e6ff', 400: '#7c9cff', 500: '#4a74f0', 600: '#3558c9', 700: '#27417f' },
        accent: 'rgb(var(--acc) / <alpha-value>)',
        'accent-deep': 'rgb(var(--acc-deep) / <alpha-value>)',
        ok: { DEFAULT: '#22c55e', soft: '#16a34a' },
        warn: { DEFAULT: '#f59e0b', soft: '#d97706' },
        bad: { DEFAULT: '#ef4444', soft: '#dc2626' },
        info: { DEFAULT: '#38bdf8', soft: '#0ea5e9' },
        gold: '#f5c451',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', '"Arial Narrow"', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.04), 0 12px 32px -16px rgba(0,0,0,0.7)',
        'acc-glow': '0 10px 28px -10px rgb(var(--acc) / 0.55)',
      },
      borderRadius: { xl2: '1rem', xl3: '1.25rem' },
    },
  },
  plugins: [],
};
