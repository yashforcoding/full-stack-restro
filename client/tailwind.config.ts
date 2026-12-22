import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#080706',
        coal: '#0D0B09',
        charcoal: '#14110D',
        espresso: '#1C1712',
        cream: '#F2E9DA',
        parchment: '#D9CCB8',
        smoke: '#9C8F7D',
        copper: '#C56B3D',
        ember: '#E2632D',
        gold: '#C8A46A',
        clay: '#8B4A2B',
        error: '#E58C74',
        sage: '#7F8B6A',
      },
      fontFamily: {
        serif: [
          '"Cormorant Garamond Variable"',
          '"Cormorant Garamond"',
          'Georgia',
          'serif',
        ],
        sans: ['"Jost Variable"', '"Jost"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        ultra: '0.34em',
        wider2: '0.22em',
      },
      maxWidth: {
        '8xl': '90rem',
      },
      screens: {
        xs: '420px',
      },
      transitionTimingFunction: {
        luxe: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translate3d(0, 0, 0)' },
          '100%': { transform: 'translate3d(-50%, 0, 0)' },
        },
        'scroll-pulse': {
          '0%': { transform: 'scaleY(0)', transformOrigin: 'top' },
          '45%': { transform: 'scaleY(1)', transformOrigin: 'top' },
          '55%': { transform: 'scaleY(1)', transformOrigin: 'bottom' },
          '100%': { transform: 'scaleY(0)', transformOrigin: 'bottom' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
        'soft-pulse': {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        marquee: 'marquee 42s linear infinite',
        'scroll-pulse': 'scroll-pulse 2.4s cubic-bezier(0.65, 0, 0.35, 1) infinite',
        'spin-slow': 'spin-slow 28s linear infinite',
        'soft-pulse': 'soft-pulse 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
