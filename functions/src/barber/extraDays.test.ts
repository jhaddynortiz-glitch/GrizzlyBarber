import { describe, expect, it } from 'vitest';
import { applyExtraDay, parseExtraDay } from './extraDays.js';

// Lunes 30 nov 2026. Marco descansa los martes.
const today = '2026-11-30';
const marco = {
  schedule: {
    '0': { start: 14, end: 19 },
    '1': { start: 15, end: 20 },
    '3': { start: 10, end: 20 },
  },
};

describe('parseExtraDay', () => {
  it('acepta un horario en punto o null para desactivar', () => {
    expect(parseExtraDay({ date: '2026-12-01', hours: { start: 10, end: 18 } })).toEqual({
      date: '2026-12-01',
      hours: { start: 10, end: 18 },
    });
    expect(parseExtraDay({ date: '2026-12-01', hours: null })).toEqual({
      date: '2026-12-01',
      hours: null,
    });
  });
  it('rechaza datos inválidos', () => {
    expect(parseExtraDay({ date: '1/12', hours: null })).toBeNull();
    expect(parseExtraDay({ date: '2026-12-01' })).toBeNull();
    expect(parseExtraDay({ date: '2026-12-01', hours: { start: 18, end: 10 } })).toBeNull();
    expect(parseExtraDay({ date: '2026-12-01', hours: { start: 9.5, end: 12 } })).toBeNull();
    expect(parseExtraDay({ date: '2026-12-01', hours: { start: '9', end: 12 } })).toBeNull();
  });
});

describe('applyExtraDay', () => {
  const tuesday = { date: '2026-12-01', hours: { start: 10, end: 18 } };

  it('habilita un día de descanso y limpia fechas pasadas', () => {
    const barber = { ...marco, extraDays: { '2026-11-24': { start: 10, end: 12 } } };
    expect(applyExtraDay(barber, tuesday, today)).toEqual({
      extraDays: { '2026-12-01': { start: 10, end: 18 } },
    });
  });
  it('lo desactiva', () => {
    const barber = { ...marco, extraDays: { '2026-12-01': { start: 10, end: 18 } } };
    expect(applyExtraDay(barber, { date: '2026-12-01', hours: null }, today)).toEqual({
      extraDays: {},
    });
  });
  it('acepta hasta el día 10 y rechaza días que ya trabaja o desde el día 11', () => {
    expect(applyExtraDay(marco, { ...tuesday, date: '2026-12-02' }, today)).toEqual({
      error: 'Ese día ya trabajas según tu horario.',
    });
    // Día 10 (29 nov + 9 = 8 dic, martes de descanso): permitido.
    expect(applyExtraDay(marco, { ...tuesday, date: '2026-12-08' }, '2026-11-29')).toEqual({
      extraDays: { '2026-12-08': { start: 10, end: 18 } },
    });
    // Día 11 (30 nov + 10 = 10 dic): rechazado.
    expect(applyExtraDay(marco, { ...tuesday, date: '2026-12-10' }, today)).toMatchObject({
      error: /hoy o los 9 días/,
    });
    expect(applyExtraDay(marco, { ...tuesday, date: '2026-11-24' }, today)).toMatchObject({
      error: /hoy o los 9 días/,
    });
  });
});
