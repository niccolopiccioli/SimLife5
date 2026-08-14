/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: '#070a11', soft: '#0b0f18', card: '#0e121d', elevated: '#151a28' },
        line: { DEFAULT: '#232b3e', soft: '#191f2e' },
        ink: { DEFAULT: '#eef1f9', muted: '#98a2b8', dim: '#5f6a80' },
        brand: { 50: '#eef4ff', 100: '#d9e6ff', 400: '#7c9cff', 500: '#4a74f0', 600: '#3558c9', 700: '#27417f' },
        accent: 'rgb(var(--acc) / <alpha-value>)',
        'accent-deep': 'rgb(var(--acc-deep) / <alpha-value>)',
        ok: { DEFAULT: '#22c55e', soft: '#16a34a' },
        warn: { DEFAULT: '#f59e0b', soft: '#d97706' },
        bad: { DEFAULT: '#ef4444', soft: '#dc2626' },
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