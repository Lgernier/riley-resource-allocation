/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Charcoal Ink workbench (21st-inspired) — keep discord-* aliases for legacy pages
        riley: {
          ink: '#0c0f12',
          panel: '#14191f',
          raised: '#1a2129',
          line: 'rgba(232, 238, 244, 0.08)',
          fog: '#9aa7b5',
          mist: '#c5d0db',
          chalk: '#e8eef4',
          signal: '#2dd4bf',
          'signal-dim': '#14b8a6',
          warn: '#e8b86d',
          danger: '#f07178',
          ok: '#7fd99a',
        },
        'discord-dark': '#1a2129',
        'discord-darker': '#14191f',
        'discord-darkest': '#0c0f12',
        'discord-light': '#24303a',
        'discord-hover': '#1e2832',
        'discord-purple': '#2dd4bf',
        'discord-green': '#7fd99a',
        'discord-red': '#f07178',
        'gpt-gray': '#10151a',
        'gpt-dark': '#0c0f12',
        'gpt-border': '#24303a',
        'gpt-text': '#c5d0db',
        'gpt-green': '#2dd4bf',
        'jira-blue': '#5b9fd4',
        'jira-purple': '#2dd4bf',
        'jira-green': '#7fd99a',
        'jira-yellow': '#e8b86d',
        'jira-red': '#f07178',
        brand: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['Sora', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      animation: {
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'fade-in': 'fadeIn 0.2s ease-in',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: 0 },
          '100%': { transform: 'translateY(0)', opacity: 1 },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: 0 },
          '100%': { transform: 'translateY(0)', opacity: 1 },
        },
        fadeIn: {
          '0%': { opacity: 0 },
          '100%': { opacity: 1 },
        },
      },
      boxShadow: {
        soft: '0 8px 30px rgba(0, 0, 0, 0.28)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.04)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
