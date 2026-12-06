/** @type {import('tailwindcss').Config} */
const v = (n) => `var(--${n})`
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: v('ink'), sec: v('sec'), ter: v('ter'), hair: v('hair'), group: v('group'), page: v('page'),
        sel: v('sel'), btn: v('btn'), btnink: v('btn-ink'), link: v('link'), tint: v('tint'), track: v('track'),
        raised: v('raised'), glass: v('glass'), due: v('due'), duebg: v('due-bg'), chip: v('chip'), chipink: v('chip-ink'), icon: v('icon'), side: v('side'),
      },
      fontFamily: {
        sans: ['"SF Pro Text"', '"SF Pro"', '-apple-system', 'BlinkMacSystemFont', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['ui-serif', '"New York"', '"Source Serif 4"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}
