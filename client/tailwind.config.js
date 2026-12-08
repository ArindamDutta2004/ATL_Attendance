/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#0B1020',
          900: '#10192B',
          850: '#131E33',
          800: '#17243A',
          750: '#1D2D47',
          700: '#243757',
        },
        electric: {
          DEFAULT: '#176BC0',
          hover: '#1D7CE0',
          soft: 'rgba(23, 107, 192, 0.16)',
        },
      },
      borderRadius: {
        card: '16px',
        btn: '12px',
      },
      boxShadow: {
        glow: '0 0 24px rgba(23, 107, 192, 0.35)',
        card: '0 10px 30px -10px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
