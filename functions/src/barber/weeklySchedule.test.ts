import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  parseWeeklySchedule,
  setWeeklySchedule,
  type WeeklyScheduleMap,
} from './weeklySchedule.js';

function memoryDb(seed: Record<string, Record<string, unknown>>) {
  const docs = new Map(Object.entries(seed));
  const snap = (path: string) => {
    const data = docs.get(path);
    return {
      id: path.split('/').pop()!,
      ref: { path },
      exists: data !== undefined,
      data: () => data,
    };
  };
  const tx = {
    get: (r: { path: string }) => Promise.resolve(snap(r.path)),
    update: (r: { path: string }, data: Record<string, unknown>) => {
      docs.set(r.path, { ...docs.get(r.path), ...data });
    },
  };
  const db = {
    doc: (path: string) => ({ path }),
    runTransaction: <T>(fn: (t: typeof tx) => Promise<T>) => fn(tx),
  } as unknown as Firestore;
  return { db, docs };
}

const VALID: WeeklyScheduleMap = {
  '0': null,
  '1': null,
  '2': { start: 10, end: 20 },
  '3': { start: 10, end: 20 },
  '4': { start: 10, end: 20 },
  '5': { start: 10, end: 20 },
  '6': { start: 9, end: 19 },
};

describe('parseWeeklySchedule', () => {
  it('acepta un mapa semanal válido con días en descanso (null) y laborables', () => {
    expect(parseWeeklySchedule({ schedule: VALID })).toEqual(VALID);
  });

  it('rechaza horas fuera de rango o invertidas', () => {
    expect(parseWeeklySchedule(null)).toBeNull();
    expect(parseWeeklySchedule({ schedule: { ...VALID, '2': { start: 20, end: 10 } } })).toBeNull();
    expect(parseWeeklySchedule({ schedule: { ...VALID, '2': { start: 5, end: 12 } } })).toBeNull();
    expect(parseWeeklySchedule({ schedule: { ...VALID, '2': { start: 10, end: 24 } } })).toBeNull();
    expect(
      parseWeeklySchedule({ schedule: { ...VALID, '2': { start: 10.5, end: 18 } } }),
    ).toBeNull();
  });
});

describe('setWeeklySchedule', () => {
  it('guarda schedule y sincroniza workDays en barbers/{id}', async () => {
    const mem = memoryDb({ 'barbers/marco': { name: 'Marco', active: true } });
    const res = await setWeeklySchedule(mem.db, 'marco', VALID);
    expect(res).toEqual({ schedule: VALID });
    expect(mem.docs.get('barbers/marco')).toMatchObject({
      schedule: VALID,
      workDays: [2, 3, 4, 5, 6],
    });
  });

  it('lanza not-found si el barbero no existe', async () => {
    const mem = memoryDb({});
    await expect(setWeeklySchedule(mem.db, 'nadie', VALID)).rejects.toThrow(
      'Tu perfil de barbero no existe.',
    );
  });
});
