import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import {
  applyBlockRule,
  parseBlockRule,
  parseHourBlock,
  ruleForDate,
  toggleHourBlock,
  validateHourBlock,
  type BlockRuleInput,
} from './blockRules.js';

const barber = { shift: 'afternoon' as const, workDays: [1, 2, 3, 4, 5, 6] };
const input = (over: Partial<BlockRuleInput> = {}): BlockRuleInput => ({
  reason: 'Almuerzo',
  weekdays: [1, 2, 3, 4, 5],
  times: ['14:00'],
  previousReason: null,
  ...over,
});

describe('parseBlockRule', () => {
  it('normaliza motivo, días y horas', () => {
    expect(
      parseBlockRule({
        reason: '  Almuerzo  largo ',
        weekdays: [2, 1, 1],
        times: ['15:00', '14:00'],
      }),
    ).toEqual({
      reason: 'Almuerzo largo',
      weekdays: [1, 2],
      times: ['14:00', '15:00'],
      previousReason: null,
    });
  });
  it('rechaza datos inválidos', () => {
    expect(parseBlockRule({ reason: 'Al', weekdays: [1], times: ['14:00'] })).toBeNull();
    expect(parseBlockRule({ reason: 'Almuerzo', weekdays: [7], times: ['14:00'] })).toBeNull();
    expect(parseBlockRule({ reason: 'Almuerzo', weekdays: [1], times: ['14:30'] })).toBeNull();
    expect(parseBlockRule(null)).toBeNull();
  });
});

describe('applyBlockRule', () => {
  it('agrega y reemplaza el motivo', () => {
    const first = applyBlockRule(barber, input());
    expect(first).toEqual({
      rules: [{ reason: 'Almuerzo', weekdays: [1, 2, 3, 4, 5], times: ['14:00'] }],
    });
    const rules = 'rules' in first ? first.rules : [];
    const edited = applyBlockRule(
      { ...barber, blockRules: rules },
      input({ reason: 'almuerzo', times: ['15:00'] }),
    );
    expect(edited).toEqual({
      rules: [{ reason: 'almuerzo', weekdays: [1, 2, 3, 4, 5], times: ['15:00'] }],
    });
  });
  it('sin horas o sin días elimina el motivo', () => {
    const blockRules = [{ reason: 'Almuerzo', weekdays: [1], times: ['14:00'] }];
    expect(applyBlockRule({ ...barber, blockRules }, input({ times: [] }))).toEqual({ rules: [] });
  });
  it('renombra con previousReason', () => {
    const blockRules = [{ reason: 'Almuerzo', weekdays: [1], times: ['14:00'] }];
    expect(
      applyBlockRule(
        { ...barber, blockRules },
        input({ reason: 'Comida', previousReason: 'Almuerzo' }),
      ),
    ).toEqual({ rules: [{ reason: 'Comida', weekdays: [1, 2, 3, 4, 5], times: ['14:00'] }] });
  });
  it('con horario por día: domingo permitido y horas de alguno de los días elegidos', () => {
    const weekly = {
      schedule: {
        '0': { start: 14, end: 19 },
        '1': { start: 10, end: 14 },
        '2': { start: 10, end: 20 },
      },
    };
    expect(applyBlockRule(weekly, input({ weekdays: [0, 1], times: ['10:00', '18:00'] }))).toEqual({
      rules: [{ reason: 'Almuerzo', weekdays: [0, 1], times: ['10:00', '18:00'] }],
    });
    expect(applyBlockRule(weekly, input({ weekdays: [1], times: ['18:00'] }))).toEqual({
      error: 'Esa hora no es de tu horario.',
    });
    expect(applyBlockRule(weekly, input({ weekdays: [3], times: ['14:00'] }))).toEqual({
      error: 'Elegiste un día que no trabajas.',
    });
  });
  it('rechaza cruces, días no trabajados, horas fuera de turno y más de 10', () => {
    const blockRules = [{ reason: 'Médico', weekdays: [3], times: ['14:00'] }];
    expect(applyBlockRule({ ...barber, blockRules }, input())).toEqual({
      error: 'Las 14:00 ya las bloqueaste para Médico.',
    });
    expect(applyBlockRule({ ...barber, workDays: [1, 2] }, input())).toMatchObject({
      error: /no trabajas/,
    });
    expect(applyBlockRule(barber, input({ times: ['10:00'] }))).toEqual({
      error: 'Esa hora no es de tu horario.',
    });
    const many = Array.from({ length: 10 }, (_, i) => ({
      reason: `Motivo ${i}`,
      weekdays: [i < 7 ? 6 : 5],
      times: [`${14 + (i % 7)}:00`],
    }));
    expect(applyBlockRule({ ...barber, blockRules: many }, input({ weekdays: [1] }))).toMatchObject(
      {
        error: /hasta 10/,
      },
    );
  });
});

describe('ruleForDate', () => {
  it('encuentra el motivo por día de la semana', () => {
    const rules = [{ reason: 'Almuerzo', weekdays: [2], times: ['14:00'] }];
    expect(ruleForDate(rules, '2026-11-24', '14:00')?.reason).toBe('Almuerzo'); // martes
    expect(ruleForDate(rules, '2026-11-25', '14:00')).toBeNull();
    expect(ruleForDate(undefined, '2026-11-24', '14:00')).toBeNull();
  });
});

describe('bloqueo puntual de horarios (bloquear-horarios-otros-dias)', () => {
  // Lunes 23 nov 2026, 15:30 en Bolivia (UTC−4) = 19:30 UTC.
  const now = new Date(Date.UTC(2026, 10, 23, 19, 30));

  it('parseHourBlock valida fecha, hora en punto y flag block', () => {
    expect(parseHourBlock({ date: '2026-11-25', startTime: '16:00', block: true })).toEqual({
      date: '2026-11-25',
      startTime: '16:00',
      block: true,
    });
    expect(parseHourBlock({ date: '25/11/2026', startTime: '16:00', block: true })).toBeNull();
    expect(parseHourBlock({ date: '2026-11-25', startTime: '16:30', block: true })).toBeNull();
    expect(parseHourBlock({ date: '2026-11-25', startTime: '16:00', block: 'yes' })).toBeNull();
  });

  it('validateHourBlock acepta hoy y días futuros hasta el día 10; rechaza pasados y día 11', () => {
    // Hoy hora futura
    expect(
      validateHourBlock(barber, { date: '2026-11-23', startTime: '16:00', block: true }, now),
    ).toBeNull();
    // Día 10 (hoy 23 nov + 9 = 2 dic, miércoles)
    expect(
      validateHourBlock(barber, { date: '2026-12-02', startTime: '16:00', block: true }, now),
    ).toBeNull();
    // Fecha pasada
    expect(
      validateHourBlock(barber, { date: '2026-11-22', startTime: '16:00', block: true }, now),
    ).toMatch(/hoy o los 9 días/);
    // Día 11 (fuera de ventana)
    expect(
      validateHourBlock(barber, { date: '2026-12-03', startTime: '16:00', block: true }, now),
    ).toMatch(/hoy o los 9 días/);
    // Hora de hoy que ya terminó
    expect(
      validateHourBlock(barber, { date: '2026-11-23', startTime: '14:00', block: true }, now),
    ).toMatch(/ya pasó/);
  });

  function fakeDb(slotDoc: Record<string, unknown> | null) {
    const writes: Record<string, unknown>[] = [];
    const deleted: string[] = [];
    const tx = {
      get: vi.fn((ref: { path: string }) => {
        if (ref.path.startsWith('barbers/')) {
          return Promise.resolve({ exists: true, data: () => barber });
        }
        return Promise.resolve(
          slotDoc
            ? { exists: true, get: (k: string) => slotDoc[k] }
            : { exists: false, get: () => undefined },
        );
      }),
      set: vi.fn((_ref: { path: string }, data: Record<string, unknown>) => {
        writes.push(data);
      }),
      delete: vi.fn((ref: { path: string }) => {
        deleted.push(ref.path);
      }),
    };
    const db = {
      doc: (path: string) => ({ path }),
      runTransaction: (fn: (t: typeof tx) => Promise<void>) => fn(tx),
    } as unknown as Firestore;
    return { db, writes, deleted };
  }

  it('toggleHourBlock bloquea un día futuro libre y desbloquea uno bloqueado', async () => {
    const free = fakeDb(null);
    await expect(
      toggleHourBlock(
        free.db,
        'mateo',
        { date: '2026-11-26', startTime: '16:00', block: true },
        now,
      ),
    ).resolves.toEqual({ blocked: true });
    expect(free.writes).toEqual([
      {
        barberId: 'mateo',
        date: '2026-11-26',
        startTime: '16:00',
        status: 'blocked',
        heldUntil: null,
        appointmentId: '',
      },
    ]);

    const blocked = fakeDb({ status: 'blocked' });
    await expect(
      toggleHourBlock(
        blocked.db,
        'mateo',
        { date: '2026-11-26', startTime: '16:00', block: false },
        now,
      ),
    ).resolves.toEqual({ blocked: false });
    expect(blocked.deleted).toEqual(['slots/mateo_2026-11-26_1600']);
  });

  it('toggleHourBlock rechaza con motivo si hay cita activa o retención vigente', async () => {
    const booked = fakeDb({ status: 'booked', heldUntil: null });
    await expect(
      toggleHourBlock(
        booked.db,
        'mateo',
        { date: '2026-11-26', startTime: '16:00', block: true },
        now,
      ),
    ).rejects.toThrow(/cita activa/);

    const held = fakeDb({
      status: 'held',
      heldUntil: Timestamp.fromDate(new Date(now.getTime() + 5 * 60_000)),
    });
    await expect(
      toggleHourBlock(
        held.db,
        'mateo',
        { date: '2026-11-26', startTime: '16:00', block: true },
        now,
      ),
    ).rejects.toThrow(/retenido/);
  });
});
