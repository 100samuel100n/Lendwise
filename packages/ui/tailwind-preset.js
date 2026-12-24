/**
 * Shared design tokens.
 *  - brand: deep verdigris (trust, calm, money without the cliché of bright fintech blue)
 *  - ink:   cool slate-navy neutrals (text, hairlines, surfaces)
 *  - accent: brass, used sparingly for marks of authenticity (seals, verified states, the rosette)
 * All text pairings used by the components meet WCAG AA on white / ink-50.
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        accent: { 50: '#faf5e8', 100: '#f2e7c8', 200: '#e6d08f', 300: '#d8b965', 400: '#c79f3f', 500: '#b08630', 600: '#8f6a22', 700: '#6e5019' },
        brand: { 50: '#edf6f4', 100: '#d3eae6', 200: '#a9d4ce', 300: '#78b8b0', 400: '#3f968d', 500: '#1f7a72', 600: '#0f625c', 700: '#0b4f4b', 800: '#093f3c', 900: '#072e2c', 950: '#041f1e' },
        ink: { 50: '#f6f8fa', 100: '#eceff3', 200: '#dae0e7', 300: '#b9c3cf', 400: '#8a98a9', 500: '#647488', 600: '#4a5a6e', 700: '#37465a', 800: '#222f42', 900: '#121d2e', 950: '#0a121e' },
        ok: { 50: '#ecfdf3', 600: '#15803d', 700: '#166534' }, warn: { 50: '#fffbeb', 600: '#b45309', 700: '#92400e' }, bad: { 50: '#fef2f2', 600: '#b91c1c', 700: '#991b1b' },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Newsreader', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: ['var(--font-sans)', 'Instrument Sans', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(18,29,46,.04), 0 1px 1px rgba(18,29,46,.03)',
        lift: '0 2px 4px rgba(18,29,46,.05), 0 14px 32px -14px rgba(18,29,46,.20)',
        premium: '0 2px 4px rgba(18,29,46,.06), 0 24px 48px -18px rgba(18,29,46,.26)',
        sheet: '-24px 0 64px -24px rgba(10,18,30,.45)',
        glow: '0 0 0 4px rgba(15,98,92,.14)',
      },
      borderRadius: { xl2: '1rem', xl3: '1.25rem' },
      transitionTimingFunction: { out: 'cubic-bezier(.22,.61,.36,1)', sheet: 'cubic-bezier(.32,.72,0,1)' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'slow-turn': { '100%': { transform: 'rotate(360deg)' } },
        'seal-in': { '0%': { opacity: '0', transform: 'scale(.92) rotate(-6deg)' }, '100%': { opacity: '1', transform: 'scale(1) rotate(0)' } },
      },
      animation: { 'fade-up': 'fade-up .4s cubic-bezier(.22,.61,.36,1) both', 'fade-in': 'fade-in .3s ease-out both', shimmer: 'shimmer 1.6s infinite', 'slow-turn': 'slow-turn 240s linear infinite', 'seal-in': 'seal-in 1.1s cubic-bezier(.22,.61,.36,1) both' },
    },
  },
  plugins: [],
};
