/**
 * Tokens de diseño de Grizzly Barber, extraídos del Figma aprobado (2026-11-20).
 * Fuente única: los usa `tailwind.config.ts` y los tests de contraste.
 *
 * Spec: openspec/specs/frontend-foundation/spec.md
 */

/** Colores semánticos (estructura tipo Material 3: superficies por nivel, `on-*`, `outline`). */
export const colors = {
  background: '#131313',
  'surface-lowest': '#0E0E0E',
  'surface-low': '#1C1B1B',
  surface: '#201F1F',
  'surface-high': '#2A2A2A',
  'surface-highest': '#353534',
  'on-surface': '#E5E2E1',
  'on-surface-variant': '#D0C5AF',
  outline: '#99907C',
  'outline-variant': '#4D4635',
  primary: '#F2CA50',
  'primary-container': '#D4AF37',
  'on-primary': '#3C2F00',
  'primary-muted': '#6A4A01',
  'on-primary-muted': '#E9BC6C',
  tertiary: '#EDBF70',
  success: '#37D48B',
  error: '#FFB4AB',
} as const;

export type ColorToken = keyof typeof colors;

const systemSans = ['ui-sans-serif', 'system-ui', 'sans-serif'];

/** `font-sans` (cuerpo, por defecto) y `font-display` (títulos, etiquetas y botones). */
export const fontFamily = {
  sans: ['"Plus Jakarta Sans Variable"', ...systemSans],
  display: ['"Space Grotesk Variable"', ...systemSans],
};

/** Pares de texto/fondo que MUST cumplir WCAG AA (≥ 4.5:1). */
export const contrastPairs: ReadonlyArray<readonly [text: ColorToken, background: ColorToken]> = [
  ...(['background', 'surface-low', 'surface', 'surface-high', 'surface-highest'] as const).flatMap(
    (bg) =>
      (
        ['on-surface', 'on-surface-variant', 'primary', 'tertiary', 'success', 'error'] as const
      ).map((text) => [text, bg] as const),
  ),
  ...(['background', 'surface-low', 'surface', 'surface-high'] as const).map(
    (bg) => ['outline', bg] as const,
  ),
  ['on-primary', 'primary'],
  ['on-primary', 'primary-container'],
  ['on-primary-muted', 'primary-muted'],
];

/** Relación de contraste WCAG 2.x entre dos colores hexadecimales (#RRGGBB). */
export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
