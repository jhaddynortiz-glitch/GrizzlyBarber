import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  buildSummary,
  monthWeeks,
  parseSummaryInput,
  periodRanges,
  type SummaryAppointment,
  type SummaryBarber,
} from './summary.js';

const done = (
  date: string,
  price: number,
  extra: Partial<SummaryAppointment> = {},
): SummaryAppointment => ({
  barberId: 'luis',
  date,
  status: 'completed',
  price,
  depositAmount: 10,
  depositStatus: 'paid',
  balancePaymentMethod: 'cash',
  source: 'booking',
  ...extra,
});

const barbers: SummaryBarber[] = [
  { id: 'luis', name: 'Luis', rating: 4.9, active: true },
  { id: 'mateo', name: 'Mateo', rating: 4.8, active: true },
  { id: 'nuevo', name: 'Ana', rating: 0, active: true },
  { id: 'baja', name: 'Zoe', rating: 4.5, active: false },
];

describe('parseSummaryInput', () => {
  it('acepta modo, día y mes válidos', () => {
    expect(parseSummaryInput({ mode: 'week', anchor: '2026-12-16', month: '2026-12' })).toEqual({
      mode: 'week',
      anchor: '2026-12-16',
      month: '2026-12',
    });
  });

  it('rechaza un periodo inválido', () => {
    expect(() =>
      parseSummaryInput({ mode: 'year', anchor: '2026-12-16', month: '2026-12' }),
    ).toThrow(BookingError);
    expect(() =>
      parseSummaryInput({ mode: 'day', anchor: '16/12/2026', month: '2026-12' }),
    ).toThrow('Periodo inválido.');
  });
});

describe('periodRanges', () => {
  it('día: el anterior es ayer, también entre años', () => {
    const r = periodRanges({ mode: 'day', anchor: '2027-01-01', month: '2027-01' });
    expect(r.period).toEqual({ from: '2027-01-01', to: '2027-01-01' });
    expect(r.previous).toEqual({ from: '2026-12-31', to: '2026-12-31' });
    expect(r.query).toEqual({ from: '2026-12-31', to: '2027-01-31' });
  });

  it('semana de lunes a domingo, aunque cruce el mes', () => {
    const r = periodRanges({ mode: 'week', anchor: '2026-12-03', month: '2026-12' });
    expect(r.period).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(r.previous).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(r.query).toEqual({ from: '2026-11-23', to: '2026-12-31' });
  });

  it('un domingo pertenece a la semana que empezó el lunes anterior', () => {
    const r = periodRanges({ mode: 'week', anchor: '2026-12-13', month: '2026-12' });
    expect(r.period).toEqual({ from: '2026-12-07', to: '2026-12-13' });
  });

  it('mes: el anterior es el mes previo (enero → diciembre)', () => {
    const r = periodRanges({ mode: 'month', anchor: '2027-01-20', month: '2027-01' });
    expect(r.period).toEqual({ from: '2027-01-01', to: '2027-01-31' });
    expect(r.previous).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
});

describe('monthWeeks', () => {
  it('semanas lunes–domingo recortadas al mes', () => {
    expect(monthWeeks({ from: '2026-12-01', to: '2026-12-31' })).toEqual([
      { from: '2026-12-01', to: '2026-12-06' },
      { from: '2026-12-07', to: '2026-12-13' },
      { from: '2026-12-14', to: '2026-12-20' },
      { from: '2026-12-21', to: '2026-12-27' },
      { from: '2026-12-28', to: '2026-12-31' },
    ]);
    expect(monthWeeks({ from: '2027-02-01', to: '2027-02-28' })).toHaveLength(4);
  });
});

describe('buildSummary', () => {
  const month = periodRanges({ mode: 'month', anchor: '2026-12-16', month: '2026-12' });

  it('entrada en bruto, cortes, ticket y QR vs efectivo', () => {
    const s = buildSummary(
      month,
      [
        done('2026-12-02', 60), // 10 QR + 50 efectivo
        done('2026-12-08', 50, { balancePaymentMethod: 'qr' }), // 50 QR
        done('2026-12-09', 40, { depositStatus: 'waived', source: 'walk_in' }), // 40 efectivo
      ],
      barbers,
    );
    expect(s).toMatchObject({
      total: 150,
      cuts: 3,
      appCuts: 2,
      walkInCuts: 1,
      averageTicket: 50,
      qr: 60,
      cash: 90,
      qrPercent: 40,
      cashPercent: 60,
    });
  });

  it('variación contra el periodo anterior; sin ingresos antes no hay variación', () => {
    const up = buildSummary(month, [done('2026-11-10', 100), done('2026-12-10', 114)], barbers);
    expect(up.previousTotal).toBe(100);
    expect(up.change).toBe(14);
    const down = buildSummary(month, [done('2026-11-10', 200), done('2026-12-10', 150)], barbers);
    expect(down.change).toBe(-25);
    expect(buildSummary(month, [done('2026-12-10', 50)], barbers).change).toBeNull();
  });

  it('canceladas: incluye no-show y excluye liberadas y vencidas', () => {
    const s = buildSummary(
      month,
      [
        done('2026-12-05', 50, { status: 'cancelled', cancellation: { released: false } }),
        done('2026-12-05', 50, { status: 'cancelled', cancellation: { released: true } }),
        done('2026-12-06', 50, { status: 'no_show' }),
        done('2026-12-06', 50, { status: 'expired' }),
        done('2026-11-06', 50, { status: 'no_show' }),
      ],
      barbers,
    );
    expect(s.cancelled).toBe(2);
    expect(s.noShows).toBe(1);
    expect(s.total).toBe(0);
  });

  it('ingresos por semana con la mejor resaltada', () => {
    const s = buildSummary(
      month,
      [done('2026-12-02', 50), done('2026-12-15', 60), done('2026-12-16', 60)],
      barbers,
    );
    expect(s.weeks.map((w) => [w.label, w.total, w.cuts])).toEqual([
      ['Sem 1', 50, 1],
      ['Sem 2', 0, 0],
      ['Sem 3', 120, 2],
      ['Sem 4', 0, 0],
      ['Sem 5', 0, 0],
    ]);
    expect(s.bestWeek).toBe(2);
    expect(buildSummary(month, [], barbers).bestWeek).toBeNull();
  });

  it('rendimiento por barbero: activos e inactivos con ingresos, ordenados', () => {
    const s = buildSummary(
      month,
      [
        done('2026-12-02', 60),
        done('2026-12-03', 40),
        done('2026-12-04', 150, { barberId: 'mateo' }),
        done('2026-12-04', 50, { barberId: 'baja' }),
      ],
      barbers,
    );
    expect(s.barbers).toEqual([
      {
        barberId: 'mateo',
        name: 'Mateo',
        total: 150,
        percent: 50,
        cuts: 1,
        rating: 4.8,
        averagePrice: 150,
      },
      {
        barberId: 'luis',
        name: 'Luis',
        total: 100,
        percent: 33,
        cuts: 2,
        rating: 4.9,
        averagePrice: 50,
      },
      {
        barberId: 'baja',
        name: 'Zoe',
        total: 50,
        percent: 17,
        cuts: 1,
        rating: 4.5,
        averagePrice: 50,
      },
      { barberId: 'nuevo', name: 'Ana', total: 0, percent: 0, cuts: 0, rating: 0, averagePrice: 0 },
    ]);
  });

  it('días con punto: solo cortes cobrados del mes del calendario', () => {
    const r = periodRanges({ mode: 'day', anchor: '2026-11-30', month: '2026-12' });
    const s = buildSummary(
      r,
      [
        done('2026-11-30', 50),
        done('2026-12-03', 50),
        done('2026-12-03', 50),
        done('2026-12-04', 50, { status: 'cancelled' }),
      ],
      barbers,
    );
    expect(s.activeDates).toEqual(['2026-12-03']);
    expect(s.total).toBe(50);
  });
});
