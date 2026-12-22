import { describe, expect, it, vi } from 'vitest';
import type { Appointment } from '@/types';

vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
const { agendaDay, agendaDefaultDays, agendaRangeDays } = await import('./agendaService');

const now = new Date(2026, 10, 24, 15, 30); // martes 24, 15:30
const barber = { shift: 'afternoon' as const, workDays: [1, 2, 3, 4, 5, 6] };
const appt = (over: Partial<Appointment>): Appointment =>
  ({
    id: over.startTime ?? 'a',
    date: '2026-11-24',
    startTime: '16:00',
    durationMinutes: 45,
    status: 'confirmed',
    paymentDeadline: null,
    ...over,
  }) as Appointment;

describe('agendaDay con cita para 2 personas (cupones-y-promociones)', () => {
  it('la cita ocupa también la hora siguiente como "continúa"', () => {
    const pair = appt({
      id: 'dos',
      startTime: '15:00',
      coupon: { code: 'GRIZZLY2X70', type: 'pair', label: '2 personas', price: 70 },
      extraSlots: ['16:00'],
    });
    const day = agendaDay(barber, '2026-11-24', [pair], now);
    const at = (t: string) => day.blocks.find((b) => b.startTime === t)!;
    expect(at('15:00')).toMatchObject({ state: 'booked', continues: null });
    expect(at('15:00').appointment?.id).toBe('dos');
    expect(at('16:00')).toMatchObject({ state: 'booked', appointment: null });
    expect(at('16:00').continues?.id).toBe('dos');
    expect(at('17:00').state).toBe('free');
  });
});

describe('agendaDay con horario por día (horario-por-dia)', () => {
  it('bloques del horario de ese día; día de descanso sin bloques libres', () => {
    const weekly = { schedule: { '2': { start: 10, end: 13 }, '0': { start: 14, end: 16 } } };
    const tuesday = agendaDay(weekly, '2026-11-24', [], now);
    expect(tuesday.blocks.map((b) => `${b.startTime}:${b.state}`)).toEqual([
      '10:00:free',
      '11:00:free',
      '12:00:free',
    ]);
    expect(tuesday.workable).toBe(true);
    expect(agendaDay(weekly, '2026-11-29', [], now).blocks).toHaveLength(2);
    const wednesday = agendaDay(weekly, '2026-11-25', [], now);
    expect(wednesday.workable).toBe(false);
    expect(wednesday.blocks).toEqual([]);
  });
});

describe('agendaDay', () => {
  const list = [
    appt({ id: 'p', startTime: '17:00' }),
    appt({ id: 'f', startTime: '14:00', status: 'completed' }),
    appt({ id: 'c', startTime: '18:00', status: 'cancelled' }),
    appt({ id: 'ns', startTime: '15:00', status: 'no_show' }),
    appt({
      id: 'h',
      startTime: '19:00',
      status: 'awaiting_payment',
      paymentDeadline: new Date(now.getTime() + 60_000),
    }),
    appt({ id: 'e', startTime: '20:00', status: 'expired' }),
    appt({ id: 'otro-dia', date: '2026-11-25' }),
  ];

  it('bloques del turno con su cita, retenidos y libres', () => {
    const day = agendaDay(barber, '2026-11-24', list, now);
    expect(day.blocks.map((b) => `${b.startTime}:${b.state}`)).toEqual([
      '14:00:booked',
      '15:00:free',
      '16:00:free',
      '17:00:booked',
      '18:00:free',
      '19:00:holding',
      '20:00:free',
    ]);
    expect(day.blocks[0].started).toBe(true);
    expect(day.blocks[5].appointment).toBeNull();
    // Libres que no empezaron: 16, 18, 20.
    expect(day.freeCount).toBe(3);
  });

  it('las canceladas y "no se presentó" van en el bloque de su hora', () => {
    const day = agendaDay(barber, '2026-11-24', list, now);
    const by = Object.fromEntries(day.blocks.map((b) => [b.startTime, b]));
    expect(by['15:00'].cancelled.map((a) => a.id)).toEqual(['ns']);
    expect(by['18:00'].cancelled.map((a) => a.id)).toEqual(['c']);
    expect(by['18:00'].state).toBe('free');
    expect(by['17:00'].cancelled).toEqual([]);
  });

  it('una finalizada que liberó su bloque se muestra aparte y el bloque queda libre', () => {
    const day = agendaDay(
      barber,
      '2026-11-24',
      [appt({ id: 'r', startTime: '15:00', status: 'completed', slotReleased: true })],
      now,
    );
    const block = day.blocks.find((b) => b.startTime === '15:00')!;
    expect(block.state).toBe('free');
    expect(block.released.map((a) => a.id)).toEqual(['r']);
    expect(block.walkInOpen).toBe(true);
    expect(day.counts.finished).toBe(1);
  });

  it('listas y contadores por estado', () => {
    const day = agendaDay(barber, '2026-11-24', list, now);
    expect(day.counts).toEqual({ all: 4, pending: 1, finished: 1, cancelled: 2 });
    expect(day.cancelled.map((a) => a.id)).toEqual(['ns', 'c']);
  });

  it('horas bloqueadas por el barbero', () => {
    const day = agendaDay(barber, '2026-11-24', [], now, new Set(['16:00']));
    expect(day.blocks.find((b) => b.startTime === '16:00')?.state).toBe('blocked');
    expect(day.freeCount).toBe(4);
  });

  it('bloqueo recurrente con su motivo; la cita gana', () => {
    const withRule = {
      ...barber,
      blockRules: [{ reason: 'Almuerzo', weekdays: [2], times: ['16:00', '17:00'] }],
    };
    const day = agendaDay(withRule, '2026-11-24', list, now);
    const by = Object.fromEntries(day.blocks.map((b) => [b.startTime, b]));
    expect(by['16:00']).toMatchObject({ state: 'blocked', reason: 'Almuerzo', walkInOpen: false });
    expect(by['17:00'].state).toBe('booked');
  });

  it('walk-in: solo bloques libres de hoy que no terminaron', () => {
    const today = agendaDay(barber, '2026-11-24', list, now, new Set(['16:00']));
    expect(today.blocks.filter((b) => b.walkInOpen).map((b) => b.startTime)).toEqual([
      '15:00',
      '18:00',
      '20:00',
    ]);
    const tomorrow = agendaDay(barber, '2026-11-25', [], now);
    expect(tomorrow.blocks.some((b) => b.walkInOpen)).toBe(false);
  });

  it('día no laborable sin bloques', () => {
    const day = agendaDay(barber, '2026-11-29', [], now);
    expect(day).toMatchObject({ workable: false, blocks: [], freeCount: 0 });
  });
});

describe('agendaDay con citas liberadas (liberar-horario-al-salir-del-pago)', () => {
  it('no aparecen en canceladas ni en contadores y el bloque queda libre', () => {
    const released = appt({
      id: 'lib',
      startTime: '17:00',
      status: 'cancelled',
      cancellation: {
        reason: 'Salió del pago',
        hoursBefore: 2,
        cancelledAt: null,
        by: 'client',
        released: true,
      },
    });
    const day = agendaDay(barber, '2026-11-24', [released], now);
    expect(day.cancelled).toEqual([]);
    expect(day.counts.cancelled).toBe(0);
    const block = day.blocks.find((b) => b.startTime === '17:00')!;
    expect(block.state).toBe('free');
    expect(block.cancelled).toEqual([]);
  });
});

describe('agendaDefaultDays y agendaRangeDays (agenda-dias-pasados)', () => {
  it('incluye 7 días anteriores, hoy y los próximos 9 días', () => {
    const days = agendaDefaultDays(now);
    expect(days).toHaveLength(17);
    expect(days[0]).toBe('2026-11-17');
    expect(days[7]).toBe('2026-11-24');
    expect(days[16]).toBe('2026-12-03');
  });

  it('arma un rango personalizado válido hasta 31 días', () => {
    expect(agendaRangeDays('2026-11-10', '2026-11-12')).toEqual([
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
    ]);
    expect(agendaRangeDays('2026-11-15', '2026-11-10')).toEqual([]);
    expect(agendaRangeDays('2026-10-01', '2026-11-20')).toHaveLength(31);
  });
});
