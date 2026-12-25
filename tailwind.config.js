/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--c-canvas) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        elevated: 'rgb(var(--c-elevated) / <alpha-value>)',
        sunken: 'rgb(var(--c-sunken) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        subtle: 'rgb(var(--c-subtle) / <alpha-value>)',
        hairline: 'rgb(var(--c-hairline) / <alpha-value>)',
        signal: 'rgb(var(--c-signal) / <alpha-value>)',
        'signal-ink': 'rgb(var(--c-signal-ink) / <alpha-value>)',
        open: 'rgb(var(--c-open) / <alpha-value>)',
        recess: 'rgb(var(--c-recess) / <alpha-value>)',
        cobalt: 'rgb(var(--c-cobalt) / <alpha-value>)',
        crimson: 'rgb(var(--c-crimson) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Source Sans 3"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        xs: '4px',
        sm: '6px',
        md: '10px',
        lg: '14px',
        xl: '18px',
        '2xl': '24px',
      },
      spacing: {
        '15': '3.75rem',
        '18': '4.5rem',
      },
      boxShadow: {
        panel: 'var(--shadow-panel)',
        float: 'var(--shadow-float)',
        'signal-glow': '0 6px 18px -6px rgb(var(--c-signal) / 0.35)',
      },
    },
  },
  plugins: [],
};
