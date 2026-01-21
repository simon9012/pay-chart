/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          bg: '#1a0d1a',
          card: '#2a1a2a',
          border: '#3a2a3a',
        },
        glow: {
          yellow: '#ffd700',
          'yellow-light': '#fff44f',
        }
      },
      boxShadow: {
        'glow': '0 0 20px rgba(255, 215, 0, 0.5)',
        'glow-strong': '0 0 30px rgba(255, 215, 0, 0.8)',
      }
    },
  },
  plugins: [],
}

