/** Shared design tokens. Navy + teal: calm, trustworthy, high contrast (WCAG AA on white/neutral surfaces). */
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eaf6f5', 100: '#cdeceb', 200: '#9bd9d6', 300: '#5fbfba', 400: '#2fa29c', 500: '#0e8a84', 600: '#0b6f6b', 700: '#0a5956', 800: '#0a4745', 900: '#093b3a' },
        ink: { 50: '#f5f7fa', 100: '#e8edf3', 200: '#d3dce7', 300: '#aebdcf', 400: '#7f93ab', 500: '#5b7089', 600: '#43556c', 700: '#334357', 800: '#1f2c3d', 900: '#0b1f3a' },
        ok: { 50: '#ecfdf3', 600: '#15803d', 700: '#166534' }, warn: { 50: '#fffbeb', 600: '#b45309', 700: '#92400e' }, bad: { 50: '#fef2f2', 600: '#b91c1c', 700: '#991b1b' },
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(11,31,58,.06), 0 4px 16px rgba(11,31,58,.06)' },
      borderRadius: { xl2: '1rem' },
    },
  },
  plugins: [],
};
