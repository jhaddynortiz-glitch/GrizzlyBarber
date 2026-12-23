import { describe, expect, it } from 'vitest';
import {
  buildOccupancy,
  buildRetention,
  datesOf,
  GRID_HOURS,
  GRID_WEEKDAYS,
  levelOf,
  slowSlots,
  type DemandAppointment,
  type DemandBarber,
} from './demand.js';

// 2026-12-14 es lunes.
const MON = '2026-12-14';
const TUE = '2026-12-15';
const row = (time: string) => GRID_HOURS.indexOf(time);
const col = (weekday: number) => GRID_WEEKDAYS.indexOf(weekday);

const luis: DemandBarber = {
  id: 'luis',
  active: true,
  schedule: { '1': { start: 9, end: 12 }, '2': { start: 9, end: 11 } },
  blockRules: [{ reason: 'Almuerzo', weekdays: [1], times: ['11:00'] }],
};
const ana: DemandBarber = { id: 'ana', active: true, schedule: { '1': { start: 10, end: 12 } } };
const appt = (over: Partial<DemandAppointment>): DemandAppointment => ({
  barberId: 'luis',
  date: MON,
  startTime: '09:00',
  status: 'confirmed',
  ...over,
});

describe('buildOccupancy', () => {
  it('disponibles según jornada, sin bloqueos recurrentes ni sueltos', () => {
    const o = buildOccupancy(
      [MON],
      [luis, ana],
      [],
      [{ barberId: 'ana', date: MON, startTime: '10:00' }],
    );
    const monday = col(1);
    expect(o.grid[row('09:00')][monday].available).toBe(1); // solo Luis
    expect(o.grid[row('10:00')][monday].available).toBe(1); // Ana bloqueó 10:00
    expect(o.grid[row('11:00')][monday].available).toBe(1); // Luis almuerza; Ana sí
    expect(o.hours).toEqual(['09:00', '10:00', '11:00']);
    expect(o.available).toBe(3);
  });

  it('ocupan revisión, confirmada, completada y no-show; 2 personas ocupa dos bloques', () => {
    const o = buildOccupancy(
      [MON, TUE],
      [luis],
      [
        appt({ status: 'completed', extraSlots: ['10:00'] }),
        appt({ date: TUE, status: 'payment_review' }),
        appt({ date: TUE, startTime: '10:00', status: 'cancelled' }),
        appt({ date: TUE, startTime: '10:00', status: 'awaiting_payment' }),
        appt({ startTime: '15:00', status: 'completed' }), // fuera de jornada: no suma
      ],
      [],
    );
    expect(o.grid[row('09:00')][col(1)]).toEqual({ available: 1, occupied: 1, percent: 100 });
    expect(o.grid[row('10:00')][col(1)].occupied).toBe(1);
    expect(o.grid[row('09:00')][col(2)].percent).toBe(100);
    expect(o.grid[row('10:00')][col(2)].percent).toBe(0);
    const monday = o.weekdays[col(1)];
    expect(monday).toEqual({ weekday: 1, available: 2, occupied: 2, free: 0, percent: 100 });
  });

  it('día extra, día bloqueado completo e inactivos', () => {
    const o = buildOccupancy(
      [MON, TUE],
      [
        { ...luis, extraDays: { [TUE]: { start: 15, end: 17 } }, blockedDates: [MON] },
        { ...ana, active: false },
      ],
      [],
      [],
    );
    expect(o.weekdays[col(1)].available).toBe(0);
    expect(o.hours).toEqual(['15:00', '16:00']);
    expect(o.grid[o.hours.indexOf('15:00')][col(2)].available).toBe(1);
  });

  it('incluye horas fuera de 09:00–20:00 cuando un barbero atiende temprano o tarde', () => {
    const earlyLate: DemandBarber = {
      id: 'el',
      active: true,
      schedule: { '1': { start: 8, end: 22 } },
    };
    const o = buildOccupancy([MON], [earlyLate], [], []);
    expect(o.hours[0]).toBe('08:00');
    expect(o.hours[o.hours.length - 1]).toBe('21:00');
    expect(o.grid[0][col(1)].available).toBe(1);
    expect(o.grid[o.hours.length - 1][col(1)].available).toBe(1);
  });

  it('niveles y horas flojas para el cupón', () => {
    expect([levelOf(44), levelOf(45), levelOf(79), levelOf(80)]).toEqual([
      'low',
      'normal',
      'normal',
      'full',
    ]);
    const o = buildOccupancy([MON, TUE], [luis], [appt({ date: TUE })], []);
    // Lunes: 09 y 10 libres (0 %). Martes: 09 ocupada, 10 libre (50 %).
    expect(slowSlots(o)).toEqual({ weekdays: [1], hours: ['10:00'] });
  });

  it('datesOf incluye ambos extremos y cruza meses', () => {
    expect(datesOf({ from: '2026-11-30', to: '2026-12-02' })).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });
});

describe('buildRetention', () => {
  const period = { from: '2026-12-01', to: '2026-12-16' };
  it('nuevos, recurrentes y sin volver; frecuencia; sin walk-in anónimo ni visitas futuras', () => {
    const r = buildRetention(
      [
        { clientId: 'nuevo', date: '2026-12-05' },
        { clientId: 'fiel', date: '2026-10-20' },
        { clientId: 'fiel', date: '2026-11-19' },
        { clientId: 'fiel', date: '2026-12-09' },
        { clientId: 'perdido', date: '2026-09-01' },
        { clientId: 'perdido', date: '2026-11-01' }, // hace 45 días: sin volver
        { date: '2026-12-10' },
        { clientId: 'futuro', date: '2026-12-20' },
      ],
      period,
      '2026-12-16',
      3,
      5,
    );
    expect(r).toEqual({
      total: 3,
      recurring: 1,
      lapsed: 1,
      newClients: 1,
      frequencyDays: 37, // (30 + 20 + 61) / 3
      almostReward: 3,
      cutsRequired: 5,
    });
  });

  it('sin visitas repetidas no hay frecuencia', () => {
    expect(
      buildRetention([{ clientId: 'a', date: '2026-12-02' }], period, '2026-12-16', 0, 5),
    ).toMatchObject({ total: 1, newClients: 1, frequencyDays: null });
  });
});
