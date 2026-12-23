import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { applyExtraDay, parseExtraDay, setExtraDay } from './extraDays.js';

function memoryDb(seed: Record<string, Record<string, unknown>>) {
  const docs = new Map(Object.entries(seed));
  const snap = (path: string) => {
    const data = docs.get(path);
    const id = path.split('/').pop()!;
    return {
      id,
      ref: { path },
      exists: data !== undefined,
      data: () => data,
      get: (f: string) => data?.[f],
    };
  };
  const run = (col: string, filters: [string, string, unknown][]) => ({
    docs: [...docs.keys()]
      .filter((p) => p.startsWith(`${col}/`) && p.split('/').length === 2)
      .filter((p) =>
        filters.every(([f, op, v]) => {
          const x = docs.get(p)![f];
          if (op === '==') return x === v;
          if (op === 'in') return (v as unknown[]).includes(x);
          return (x as string) >= (v as string);
        }),
      )
      .map(snap),
  });
  const query = (col: string, filters: [string, string, unknown][] = []) => ({
    where: (f: string, op: string, v: unknown) => query(col, [...filters, [f, op, v]]),
    get: () => Promise.resolve(run(col, filters)),
  });
  const tx = {
    get: (r: { path: string }) => Promise.resolve(snap(r.path)),
    update: (r: { path: string }, data: Record<string, unknown>) => {
      docs.set(r.path, { ...docs.get(r.path), ...data });
    },
  };
  const db = {
    doc: (path: string) => ({ path, get: () => Promise.resolve(snap(path)) }),
    collection: (col: string) => query(col),
    runTransaction: <T>(fn: (t: typeof tx) => Promise<T>) => fn(tx),
  } as unknown as Firestore;
  return { db };
}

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

  it('habilita un día de descanso, limpia fechas pasadas y quita la fecha de blockedDates', () => {
    const barber = {
      ...marco,
      extraDays: { '2026-11-24': { start: 10, end: 12 } },
      blockedDates: ['2026-11-20', '2026-12-01'],
    };
    expect(applyExtraDay(barber, tuesday, today)).toEqual({
      extraDays: { '2026-12-01': { start: 10, end: 18 } },
      blockedDates: [],
    });
  });

  it('lo desactiva / vuelve al horario habitual', () => {
    const barber = { ...marco, extraDays: { '2026-12-01': { start: 10, end: 18 } } };
    expect(applyExtraDay(barber, { date: '2026-12-01', hours: null }, today)).toEqual({
      extraDays: {},
      blockedDates: [],
    });
  });

  it('permite ajustar horario en días laborables y respeta ventanas de 5, 10 y 14 días', () => {
    // Día laboral (miércoles 2 dic): permitido ampliar o reducir.
    expect(
      applyExtraDay(marco, { date: '2026-12-02', hours: { start: 8, end: 22 } }, today),
    ).toEqual({
      extraDays: { '2026-12-02': { start: 8, end: 22 } },
      blockedDates: [],
    });
    // Ventana de 5 días: día 5 (4 dic) permitido, día 6 (5 dic) rechazado.
    expect(
      applyExtraDay(marco, { date: '2026-12-04', hours: { start: 10, end: 18 } }, today, 5),
    ).toEqual({
      extraDays: { '2026-12-04': { start: 10, end: 18 } },
      blockedDates: [],
    });
    expect(
      applyExtraDay(marco, { date: '2026-12-05', hours: { start: 10, end: 18 } }, today, 5),
    ).toMatchObject({
      error: /hoy o los 4 días/,
    });
    // Ventana de 14 días: día 14 (13 dic) permitido, día 15 (14 dic) rechazado.
    expect(
      applyExtraDay(marco, { date: '2026-12-13', hours: { start: 10, end: 18 } }, today, 14),
    ).toEqual({
      extraDays: { '2026-12-13': { start: 10, end: 18 } },
      blockedDates: [],
    });
    expect(
      applyExtraDay(marco, { date: '2026-12-14', hours: { start: 10, end: 18 } }, today, 14),
    ).toMatchObject({
      error: /hoy o los 13 días/,
    });
  });
});

describe('setExtraDay (Firestore)', () => {
  const now = new Date('2026-11-30T14:00:00Z'); // 10:00 en Bolivia

  it('recorta horario laboral y cuenta citas confirmed, awaiting_payment, payment_review y retenciones fuera del rango', async () => {
    const mem = memoryDb({
      'barbers/marco': { ...marco, blockedDates: ['2026-12-02'] },
      'business_config/shop': { bookingDays: 10 },
      'appointments/a1': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '10:00',
        status: 'confirmed',
      },
      'appointments/a2': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '11:00',
        status: 'awaiting_payment',
      },
      'appointments/a3': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '19:00',
        status: 'payment_review',
      },
      'appointments/a4': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '14:00',
        status: 'confirmed',
      },
      'slots/marco_2026-12-02_1800': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '18:00',
        status: 'held',
        heldUntil: Timestamp.fromDate(new Date('2026-11-30T14:15:00Z')),
      },
    });
    const res = await setExtraDay(
      mem.db,
      'marco',
      { date: '2026-12-02', hours: { start: 12, end: 18 } },
      now,
    );
    // 10:00, 11:00, 18:00 (held) y 19:00 quedan fuera de [12, 18); 14:00 queda dentro.
    expect(res).toEqual({ appointments: 4 });
  });

  it('volver al horario habitual (null) limpia extraDays[date] y solo cuenta lo que quede fuera del horario base', async () => {
    const mem = memoryDb({
      'barbers/marco': { ...marco, extraDays: { '2026-12-02': { start: 8, end: 22 } } },
      'business_config/shop': { bookingDays: 10 },
      'appointments/a1': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '08:00',
        status: 'confirmed',
      },
      'appointments/a2': {
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '12:00',
        status: 'confirmed',
      },
    });
    // Miércoles base de Marco es 10–20: 08:00 queda fuera, 12:00 queda dentro.
    const res = await setExtraDay(mem.db, 'marco', { date: '2026-12-02', hours: null }, now);
    expect(res).toEqual({ appointments: 1 });
  });
});
