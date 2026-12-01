import { describe, expect, it, vi } from 'vitest';
import type { Appointment } from '@/types';

vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
const { profileDay, slotDocId } = await import('./barberProfileService');

const now = new Date(2026, 10, 24, 15, 30); // martes 24, 15:30
const barber = { shift: 'afternoon' as const, workDays: [1, 2, 3, 4, 5, 6] };
const appt = (over: Partial<Appointment>) =>
  ({
    id: 'a',
    status: 'confirmed',
    date: '2026-11-24',
    startTime: '17:00',
    clientName: 'Juan Pepe',
    ...over,
  }) as Appointment;

describe('profileDay', () => {
  it('estados por hora: cita, bloqueado, en pago, libre, pasado y ahora', () => {
    const day = profileDay(
      barber,
      '2026-11-24',
      [appt({}), appt({ id: 'c', startTime: '18:00', status: 'cancelled' })],
      [
        { date: '2026-11-24', startTime: '19:00', status: 'blocked', heldUntil: null },
        {
          date: '2026-11-24',
          startTime: '20:00',
          status: 'held',
          heldUntil: new Date(now.getTime() + 60_000),
        },
      ],
      now,
    );
    const by = Object.fromEntries(day.hours.map((h) => [h.startTime, h]));
    expect(by['14:00']).toMatchObject({ state: 'free', past: true, current: false });
    expect(by['15:00']).toMatchObject({ state: 'free', current: true });
    expect(by['17:00']).toMatchObject({ state: 'booked', clientName: 'Juan Pepe' });
    expect(by['18:00'].state).toBe('free');
    expect(by['19:00'].state).toBe('blocked');
    expect(by['20:00'].state).toBe('holding');
    // Libres que no empezaron: 16 y 18.
    expect(day.free).toBe(2);
    expect(day.confirmed).toHaveLength(1);
  });

  it('bloqueo recurrente: muestra el motivo, salvo que haya cita', () => {
    const withRule = {
      ...barber,
      blockRules: [{ reason: 'Almuerzo', weekdays: [2], times: ['16:00', '17:00'] }],
    };
    const day = profileDay(withRule, '2026-11-24', [appt({})], [], now);
    const by = Object.fromEntries(day.hours.map((h) => [h.startTime, h]));
    expect(by['16:00']).toMatchObject({ state: 'blocked', reason: 'Almuerzo' });
    expect(by['17:00']).toMatchObject({ state: 'booked', reason: null });
  });

  it('día inactivo: 0 cupos; domingo: sin bloques', () => {
    expect(
      profileDay({ ...barber, blockedDates: ['2026-11-25'] }, '2026-11-25', [], [], now),
    ).toMatchObject({
      inactive: true,
      free: 0,
    });
    expect(profileDay(barber, '2026-11-29', [], [], now)).toMatchObject({
      workable: false,
      hours: [],
    });
  });

  it('horario por día: domingo con horario y día de descanso (horario-por-dia)', () => {
    const weekly = { schedule: { '0': { start: 14, end: 19 }, '2': { start: 10, end: 12 } } };
    expect(profileDay(weekly, '2026-11-29', [], [], now).hours.map((h) => h.startTime)).toEqual([
      '14:00',
      '15:00',
      '16:00',
      '17:00',
      '18:00',
    ]);
    expect(profileDay(weekly, '2026-11-24', [], [], now).hours).toHaveLength(2);
    expect(profileDay(weekly, '2026-11-25', [], [], now)).toMatchObject({
      workable: false,
      hours: [],
    });
  });

  it('día de descanso y día extra (dia-extra-barbero)', () => {
    const weekly = { schedule: { '2': { start: 10, end: 12 } } };
    expect(profileDay(weekly, '2026-11-25', [], [], now)).toMatchObject({
      restDay: true,
      extra: null,
      workable: false,
    });
    const extra = { ...weekly, extraDays: { '2026-11-25': { start: 15, end: 17 } } };
    const day = profileDay(extra, '2026-11-25', [], [], now);
    expect(day).toMatchObject({ restDay: true, extra: { start: 15, end: 17 }, workable: true });
    expect(day.hours.map((h) => h.startTime)).toEqual(['15:00', '16:00']);
    expect(profileDay(weekly, '2026-11-24', [], [], now)).toMatchObject({
      restDay: false,
      extra: null,
    });
  });

  it('id de slot', () => {
    expect(slotDocId('mateo-silva', '2026-11-24', '15:00')).toBe('mateo-silva_2026-11-24_1500');
  });
});
