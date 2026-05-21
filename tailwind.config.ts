import type { Config } from 'tailwindcss';

// Conduit — light "blueprint" aesthetic.
// Off-white paper, deep indigo primary, cyan connections. Distinct from all
// prior projects' palettes.
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper:  { 50: '#fafaf9', 100: '#f5f5f4', 200: '#e7e5e4' },
        ink:    { 700: '#3f3f46', 800: '#27272a', 900: '#18181b' },
        line:   '#e7e5e4',
        muted:  '#71717a',
        indigo: { 400: '#818cf8', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca' },
        cyan:   { 400: '#22d3ee', 500: '#06b6d4', 600: '#0891b2' },
        // Node category colors (top stripe on each node card)
        trigger:   '#16a34a',
        action:    '#0284c7',
        ai:        '#9333ea',
        transform: '#d97706',
        success:   '#10b981',
        warn:      '#f59e0b',
        danger:    '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      backgroundImage: {
        // The signature dot-grid of the canvas.
        'dot-grid': 'radial-gradient(circle, #d6d3d1 1px, transparent 1px)',
      },
      backgroundSize: { 'dot-grid': '24px 24px' },
      boxShadow: {
        soft: '0 1px 2px rgba(0,0,0,0.04), 0 8px 24px -10px rgba(0,0,0,0.10)',
        glow: '0 0 0 1px rgba(99,102,241,0.45), 0 8px 24px -8px rgba(99,102,241,0.35)',
      },
      animation: {
        'fade-in':  'fadeIn 140ms ease-out',
        'pop-in':   'popIn 160ms cubic-bezier(.2,.7,.2,1)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        popIn:  { from: { opacity: '0', transform: 'scale(.96)' }, to: { opacity: '1', transform: 'scale(1)' } },
      },
    },
  },
  plugins: [],
};
export default config;
