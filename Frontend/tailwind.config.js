/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Discord-inspired dark theme
        'discord-dark': '#36393f',
        'discord-darker': '#2f3136',
        'discord-darkest': '#202225',
        'discord-light': '#40444b',
        'discord-hover': '#32353b',
        'discord-purple': '#5865F2',
        'discord-green': '#3ba55d',
        'discord-red': '#ed4245',
        
        // ChatGPT-inspired colors
        'gpt-gray': '#343541',
        'gpt-dark': '#202123',
        'gpt-border': '#4e4f60',
        'gpt-text': '#d1d5db',
        'gpt-green': '#10a37f',
        
        // Jira-inspired colors
        'jira-blue': '#0052CC',
        'jira-purple': '#5243AA',
        'jira-green': '#00875A',
        'jira-yellow': '#FFAB00',
        'jira-red': '#DE350B',
        
        // Custom brand colors
        'brand': {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        }
      },
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
        'mono': ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'fade-in': 'fadeIn 0.2s ease-in',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'typing': 'typing 1.5s steps(30, end), blink 0.5s step-end infinite alternate',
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
        typing: {
          'from': { width: '0' },
          'to': { width: '100%' },
        },
        blink: {
          '50%': { borderColor: 'transparent' },
        }
      },
      boxShadow: {
        'glow': '0 0 20px rgba(88, 101, 242, 0.3)',
        'glow-green': '0 0 20px rgba(16, 163, 127, 0.3)',
      },
      backdropBlur: {
        'xs': '2px',
      }
    },
  },
  plugins: [],
}