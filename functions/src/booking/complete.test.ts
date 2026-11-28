import { describe, expect, it } from 'vitest';
import { canClose, isBalanceMethod, nextLoyalty, releasesBlock } from './complete.js';

describe('cobro', () => {
  it('métodos válidos', () => {
    expect(isBalanceMethod('qr')).toBe(true);
    expect(isBalanceMethod('caja')).toBe(true);
    expect(isBalanceMethod('tarjeta')).toBe(false);
  });

  it('se puede cerrar desde la hora de inicio', () => {
    const start = new Date(Date.UTC(2026, 10, 24, 19));
    expect(canClose(start, new Date(start.getTime() - 1))).toBe(false);
    expect(canClose(start, start)).toBe(true);
  });
});

describe('nextLoyalty', () => {
  it('suma un sello y un corte total', () => {
    expect(nextLoyalty({ stamps: 2, totalCompletedCuts: 7 })).toEqual({
      stamps: 3,
      totalCompletedCuts: 8,
      rewardEarned: false,
    });
  });
  it('cliente nuevo empieza en 1', () => {
    expect(nextLoyalty(undefined)).toEqual({
      stamps: 1,
      totalCompletedCuts: 1,
      rewardEarned: false,
    });
  });
  it('el quinto corte genera el beneficio y reinicia', () => {
    expect(nextLoyalty({ stamps: 4, totalCompletedCuts: 4 })).toEqual({
      stamps: 0,
      totalCompletedCuts: 5,
      rewardEarned: true,
    });
  });
  it('respeta cutsRequired configurado', () => {
    expect(nextLoyalty({ stamps: 2, totalCompletedCuts: 2 }, 3).rewardEarned).toBe(true);
  });
});

describe('releasesBlock', () => {
  const start = new Date(Date.UTC(2026, 10, 24, 15));
  it('cobrar dentro de la hora libera el resto del bloque; después, no', () => {
    expect(releasesBlock(start, new Date(start.getTime() + 30 * 60_000))).toBe(true);
    expect(releasesBlock(start, new Date(start.getTime() + 60 * 60_000))).toBe(false);
  });
});
