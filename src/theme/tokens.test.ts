import { describe, expect, it } from 'vitest';
import { colors, contrastPairs, contrastRatio, fontFamily } from './tokens';

describe('tokens de diseño', () => {
  it('calcula el contraste WCAG correctamente', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it.each(contrastPairs)('%s sobre %s cumple contraste AA (≥ 4.5:1)', (text, background) => {
    expect(contrastRatio(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it('no conserva los tokens provisionales grizzly-*', () => {
    expect(Object.keys(colors).some((name) => name.startsWith('grizzly'))).toBe(false);
  });

  it('usa las tipografías del Figma', () => {
    expect(fontFamily.sans[0]).toContain('Plus Jakarta Sans');
    expect(fontFamily.display[0]).toContain('Space Grotesk');
  });
});
