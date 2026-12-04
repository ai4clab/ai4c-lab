/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-body)'],
        display: ['var(--font-display)'],
        pretendard: ['var(--font-pretendard)'],
      },
      // All colors come from the CSS variables in app/globals.css.
      colors: {
        ink: 'var(--ink)',
        paper: 'var(--paper)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        highlight: 'var(--highlight)',
        'highlight-soft': 'var(--highlight-soft)',
        'highlight-tint': 'var(--highlight-tint)',
        'hover-tint': 'var(--hover-tint)',
        muted: 'var(--muted)',
        border: 'var(--border)',
        surface: 'var(--surface)',
      },
    },
  },
  plugins: [],
}
