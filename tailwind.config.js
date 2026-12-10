/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        canvas: '#050505',
        surface: '#0D0D0D',
        subtle: '#151515',
        line: '#2A2A2A',
        ink: '#FAFAFA',
        muted: '#9A9A9A',
        gold: {
          50: '#FBF6EF',
          100: '#F3E7D5',
          200: '#E8D2B0',
          300: '#D7AF7C',
          400: '#C8975C',
          500: '#A87A43',
          600: '#7A5223',
          700: '#5A3C1A',
        },
        sky: { 300: '#7DD3FC', 400: '#38BDF8', 900: '#0C2A3B' },
        pass: { 300: '#34D399', 900: '#0F3027' },
        warn: { 300: '#FBBF24', 900: '#3A2A0A' },
        block: { 300: '#F87171', 900: '#3B181C' },
      },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { rise: 'rise 320ms ease-out both' },
    },
  },
  plugins: [],
};
