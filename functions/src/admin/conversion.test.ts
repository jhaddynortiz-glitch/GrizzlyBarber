import { describe, expect, it } from 'vitest';
import { buildConversion, MAX_SERVICES, type ConversionAppointment } from './conversion.js';

const period = { from: '2026-12-01', to: '2026-12-31' };
const appt = (
  status: string,
  extra: Partial<ConversionAppointment> = {},
): ConversionAppointment => ({
  date: '2026-12-10',
  status,
  source: 'booking',
  depositAmount: 10,
  ...extra,
});

describe('buildConversion', () => {
  it('embudo con %, caídas y "de cada 100"', () => {
    const c = buildConversion(
      period,
      [
        {
          homeVisits: 1000,
          serviceChosen: 200,
          barberChosen: 160,
          slotChosen: 128,
          confirmed: 100,
        },
        { homeVisits: 400, serviceChosen: 10 },
      ],
      [],
      {},
    );
    expect(c.funnel.map((s) => [s.label, s.count, s.percent, s.dropped])).toEqual([
      ['Visitan la web', 1400, 100, 0],
      ['Eligen servicio', 210, 15, 1190],
      ['Eligen barbero', 160, 76, 50],
      ['Eligen día y hora', 128, 80, 32],
      ['Confirmadas', 100, 78, 28],
    ]);
    expect(c.per100).toBe(7);
    expect(c.bookingRate).toBe(7.1);
  });

  it('sin visitas: todo en cero, sin dividir por cero', () => {
    const c = buildConversion(period, [], [], {});
    expect(c.funnel.every((s) => s.count === 0 && s.percent === 0)).toBe(true);
    expect(c.per100).toBe(0);
    expect(c.bookingRate).toBe(0);
    expect(c.cancellations.percentOfAppointments).toBe(0);
  });

  it('pagos QR: confirmados, sin pagar y expirados; sin walk-in ni gratis ni pendientes', () => {
    const c = buildConversion(
      period,
      [],
      [
        appt('confirmed'),
        appt('completed'),
        appt('no_show'),
        appt('cancelled', { cancellation: { reason: 'Imprevisto personal' } }),
        appt('cancelled', { cancellation: { released: true } }),
        appt('expired'),
        appt('awaiting_payment'),
        appt('completed', { source: 'walk_in' }),
        appt('confirmed', { depositAmount: 0 }),
        appt('confirmed', { date: '2026-11-30' }),
      ],
      {},
    );
    expect(c.qr).toEqual({ attempts: 6, confirmed: 4, unpaid: 1, expired: 1 });
  });

  it('servicios vistos vs reservados, ordenados por vistas y con nombre', () => {
    const c = buildConversion(
      period,
      [
        { serviceViews: { gold: 100, kids: 20 }, servicesBooked: { gold: 30 } },
        { serviceViews: { gold: 50, beard: 40 }, servicesBooked: { kids: 5, spa: 2 } },
      ],
      [],
      { gold: 'Gold Experience', kids: 'Kids Session', beard: 'Ritual Beard' },
    );
    expect(c.services).toEqual([
      { serviceId: 'gold', name: 'Gold Experience', views: 150, booked: 30, percent: 20 },
      { serviceId: 'beard', name: 'Ritual Beard', views: 40, booked: 0, percent: 0 },
      { serviceId: 'kids', name: 'Kids Session', views: 20, booked: 5, percent: 25 },
      { serviceId: 'spa', name: 'spa', views: 0, booked: 2, percent: 0 },
    ]);
    const many = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`s${i}`, i + 1]));
    expect(buildConversion(period, [{ serviceViews: many }], [], {}).services).toHaveLength(
      MAX_SERVICES,
    );
  });

  it('motivos de cancelación, quién canceló y % sobre las citas del periodo', () => {
    const cancel = (reason: string, by?: 'client' | 'barber') =>
      appt('cancelled', { cancellation: { reason, by } });
    const c = buildConversion(
      period,
      [],
      [
        cancel('Imprevisto personal'),
        cancel('Imprevisto personal', 'client'),
        cancel('Salud', 'barber'),
        cancel(''),
        appt('cancelled', { cancellation: { reason: 'x', released: true } }),
        appt('expired'),
        ...Array.from({ length: 6 }, () => appt('completed')),
      ],
      {},
    );
    expect(c.cancellations).toEqual({
      total: 4,
      percentOfAppointments: 40,
      byClient: 3,
      byBarber: 1,
      reasons: [
        { reason: 'Imprevisto personal', count: 2, percent: 50 },
        { reason: 'Salud', count: 1, percent: 25 },
        { reason: 'Sin motivo', count: 1, percent: 25 },
      ],
    });
  });
});
