import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
  it('combina clases condicionales', () => {
    const hidden = false;
    expect(cn('px-2', hidden && 'hidden', ['py-1'])).toBe('px-2 py-1');
  });

  it('resuelve conflictos de Tailwind dejando la última clase', () => {
    expect(cn('px-2 bg-primary', 'px-4')).toBe('bg-primary px-4');
  });
});
