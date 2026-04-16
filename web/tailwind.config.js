/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'just-bg': '#0A0A0F',
        'just-card': '#13131A',
        'just-blue': '#1B4F8A',
        'just-green': '#30D158',
        'just-amber': '#FF9F0A',
        'just-red': '#FF453A',
        'just-text': '#F5F5F7',
        'just-subtle': '#86868B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
