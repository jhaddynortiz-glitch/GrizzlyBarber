import type { Config } from 'tailwindcss';
import { colors, fontFamily } from './src/theme/tokens';

// Radios y sombras del Figma coinciden con la escala por defecto de Tailwind
// (rounded 4px · lg 8px · xl 12px · 2xl 16px · full). Ver docs/componentes.md §0.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors,
      fontFamily,
    },
  },
  plugins: [],
} satisfies Config;
