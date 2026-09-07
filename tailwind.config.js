/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        imperial: {
          gold: '#c9a14a',
          goldDark: '#8b6a28',
          goldLight: '#f0d98b',
          black: '#0a0a0a',
          steel: '#1a1a1a',
          blood: '#6b0a0a',
          bloodBright: '#8b0000',
          parchment: '#e8dcc4',
          parchmentDark: '#c4b896',
        },
        chaos: {
          khorne: '#8b0000',
          tzeentch: '#0a4b8c',
          nurgle: '#4a5d2c',
          slaanesh: '#c586c0',
          undivided: '#1a0a1a',
        },
        warp: {
          void: '#0d0518',
          shimmer: '#6a2ea8',
          corruption: '#7a2a7a',
        },
      },
      fontFamily: {
        gothic: ['Cinzel', 'Times New Roman', 'serif'],
        imperial: ['"Cinzel Decorative"', 'Cinzel', 'serif'],
        body: ['"IM Fell English"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'Courier New', 'monospace'],
      },
      animation: {
        'flicker': 'flicker 3s infinite',
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'warp-shimmer': 'warpShimmer 8s ease-in-out infinite',
        'heartbeat': 'heartbeat 1.2s ease-in-out infinite',
        'blood-drip': 'bloodDrip 3s ease-in-out infinite',
        'scan-line': 'scanLine 6s linear infinite',
      },
      keyframes: {
        flicker: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.85' },
          '52%': { opacity: '0.95' },
        },
        warpShimmer: {
          '0%, 100%': { filter: 'hue-rotate(0deg)' },
          '50%': { filter: 'hue-rotate(30deg)' },
        },
        heartbeat: {
          '0%, 100%': { transform: 'scale(1)' },
          '10%': { transform: 'scale(1.03)' },
          '20%': { transform: 'scale(1)' },
          '30%': { transform: 'scale(1.03)' },
        },
        bloodDrip: {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '50%': { opacity: '1' },
          '100%': { transform: 'translateY(100vh)', opacity: '0' },
        },
        scanLine: {
          '0%': { top: '0%' },
          '100%': { top: '100%' },
        },
      },
      boxShadow: {
        'imperial-glow': '0 0 30px rgba(201, 161, 74, 0.3)',
        'blood-glow': '0 0 40px rgba(139, 0, 0, 0.5)',
        'warp-glow': '0 0 50px rgba(122, 42, 122, 0.6)',
        'inset-gothic': 'inset 0 0 40px rgba(0, 0, 0, 0.8)',
      },
      backgroundImage: {
        'imperial-gradient':
          'radial-gradient(ellipse at center, #1a1208 0%, #0a0605 60%, #000000 100%)',
        'chaos-gradient':
          'radial-gradient(ellipse at center, #2a0a0a 0%, #0a0000 60%, #000000 100%)',
        'warp-gradient':
          'radial-gradient(ellipse at center, #2a0a3a 0%, #0a0118 60%, #000000 100%)',
      },
    },
  },
  plugins: [],
};
