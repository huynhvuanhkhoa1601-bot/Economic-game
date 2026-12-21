/** @type {import('tailwindcss').Config} */
export default {
  content: ['./client/index.html', './client/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F3EA',
        card: '#FCF9F2',
        ink: '#24201C',
        muted: '#61594F',
        brick: '#A62626',
        leaf: '#2D6A4F',
        lantern: '#D99B26',
        chalkboard: '#2B463C',
        indigo: '#2A4D7C',
        cinnamon: '#8C532A',
        plum: '#6E2C59',
        sticky: '#EFE3A8',
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
