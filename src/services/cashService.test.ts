import { describe, expect, it, vi } from 'vitest';
import type { Appointment } from '@/types';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { cashSummary, monthRange, periodRange, queryRange, activeDates } =
  await import('./cashService');

const appt = (over: Partial<Appointment>) =>
  ({
    id: 'a',
    status: 'completed',
    date: '2026-11-24',
    startTime: '15:00',
    serviceName: 'Fade',
    price: 100,
    depositAmount: 20,
    depositStatus: 'paid',
    balancePaymentMethod: 'qr',
    ...over,
  }) as Appointment;

describe('periodos', () => {
  it('día, semana de lunes a domingo y mes', () => {
    expect(periodRange('day', '2026-11-24')).toEqual({ from: '2026-11-24', to: '2026-11-24' });
    expect(periodRange('week', '2026-11-24')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(periodRange('week', '2026-11-29')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(periodRange('week', '2026-12-01')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodRange('month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
  it('el rango leído une el mes visible y la semana que lo cruza', () => {
    expect(queryRange('2026-12', periodRange('week', '2026-12-01'))).toEqual({
      from: '2026-11-30',
      to: '2026-12-31',
    });
  });
});

describe('cashSummary', () => {
  const list = [
    appt({ id: '1' }),
    appt({
      id: '2',
      balancePaymentMethod: 'caja',
      serviceName: 'Barba',
      price: 50,
      depositAmount: 10,
    }),
    appt({
      id: '3',
      date: '2026-11-23',
      source: 'walk_in',
      depositAmount: 0,
      depositStatus: 'waived',
      balancePaymentMethod: 'caja',
    }),
    appt({ id: '4', status: 'cancelled' }),
    appt({ id: '5', status: 'confirmed' }),
    appt({ id: '6', date: '2026-11-30' }),
  ];
  it('suma solo completadas del periodo y separa QR y efectivo', () => {
    const s = cashSummary(list, periodRange('week', '2026-11-24'), 70);
    expect(s).toMatchObject({
      total: 250,
      cuts: 3,
      qr: 110,
      cash: 140,
      qrPercent: 44,
      cashPercent: 56,
    });
    expect(s.days).toEqual([
      { date: '2026-11-24', count: 2, services: ['Fade', 'Barba'], total: 150, net: 105 },
      { date: '2026-11-23', count: 1, services: ['Fade'], total: 100, net: 70 },
    ]);
  });
  it('sin cortes: ceros', () => {
    expect(cashSummary([], periodRange('day', '2026-11-24'), 70)).toMatchObject({
      total: 0,
      cuts: 0,
      qrPercent: 0,
      cashPercent: 0,
      days: [],
    });
  });
  it('días activos', () => {
    expect([...activeDates(list)].sort()).toEqual(['2026-11-23', '2026-11-24', '2026-11-30']);
  });
});
