import { Timestamp } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  isIncident,
  isListable,
  parseAdminBookingsInput,
  toBookingRow,
  type AdminBookingRow,
} from './bookings.js';

const row = (over: Partial<AdminBookingRow> = {}): AdminBookingRow => ({
  id: 'a1',
  code: '#GB-K7P2Q',
  date: '2026-12-20',
  startTime: '10:00',
  serviceName: 'Corte clásico',
  price: 50,
  depositAmount: 10,
  depositStatus: 'paid',
  status: 'confirmed',
  clientName: 'Carlos Méndez',
  barberName: 'Luis Peña',
  source: 'booking',
  coupon: null,
  paymentReport: null,
  cancellation: null,
  ...over,
});

describe('toBookingRow', () => {
  it('toma solo lo que muestra la tarjeta', () => {
    const r = toBookingRow('a9', {
      code: '#GB-AAAAA',
      date: '2026-12-21',
      startTime: '15:00',
      serviceName: 'Fade',
      price: 60,
      depositAmount: 10,
      depositStatus: 'pending',
      status: 'payment_review',
      clientName: 'Ana',
      clientPhone: '+59171234567',
      barberName: 'Luis',
      coupon: { code: 'PAR', label: '2 personas', type: 'pair' },
      paymentReport: {
        reference: 'OP-1',
        receiptPath: 'receipts/u1/a9',
        reportedAt: Timestamp.fromDate(new Date('2026-12-21T12:00:00Z')),
      },
      payment: { qrPayload: 'secreto' },
    });
    expect(r).toEqual({
      id: 'a9',
      code: '#GB-AAAAA',
      date: '2026-12-21',
      startTime: '15:00',
      serviceName: 'Fade',
      price: 60,
      depositAmount: 10,
      depositStatus: 'pending',
      status: 'payment_review',
      clientName: 'Ana',
      barberName: 'Luis',
      source: 'booking',
      coupon: { code: 'PAR', label: '2 personas' },
      paymentReport: {
        reference: 'OP-1',
        receiptPath: 'receipts/u1/a9',
        reportedAt: '2026-12-21T12:00:00.000Z',
      },
      cancellation: null,
    });
  });

  it('cancelación con quién y si fue liberada; walk-in', () => {
    const r = toBookingRow('a2', {
      status: 'cancelled',
      source: 'walk_in',
      cancellation: { reason: 'Salud', by: 'barber', hoursBefore: 5 },
    });
    expect(r.source).toBe('walk_in');
    expect(r.cancellation).toEqual({
      reason: 'Salud',
      by: 'barber',
      hoursBefore: 5,
      released: false,
    });
  });
});

describe('isListable con pago tardío', () => {
  it('lista vencidas y liberadas con un adelanto por devolver o devuelto', () => {
    expect(isListable(row({ status: 'expired', depositStatus: 'refund_pending' }))).toBe(true);
    expect(isListable(row({ status: 'expired', depositStatus: 'refunded' }))).toBe(true);
    const released = { reason: 'x', by: 'client' as const, hoursBefore: 1, released: true };
    expect(
      isListable(
        row({ status: 'cancelled', cancellation: released, depositStatus: 'refund_pending' }),
      ),
    ).toBe(true);
    expect(isIncident(row({ status: 'expired', depositStatus: 'refund_pending' }))).toBe(true);
  });
});

describe('isListable / isIncident', () => {
  it('excluye en espera de pago, vencidas y liberadas', () => {
    expect(isListable(row({ status: 'awaiting_payment' }))).toBe(false);
    expect(isListable(row({ status: 'expired' }))).toBe(false);
    expect(
      isListable(
        row({
          status: 'cancelled',
          cancellation: { reason: 'x', by: 'client', hoursBefore: 1, released: true },
        }),
      ),
    ).toBe(false);
    for (const status of ['confirmed', 'payment_review', 'completed', 'cancelled', 'no_show']) {
      expect(isListable(row({ status }))).toBe(true);
    }
  });

  it('incidencias: por verificar o devolución pendiente', () => {
    expect(isIncident(row({ status: 'payment_review' }))).toBe(true);
    expect(isIncident(row({ status: 'cancelled', depositStatus: 'refund_pending' }))).toBe(true);
    expect(isIncident(row({ status: 'cancelled', depositStatus: 'refunded' }))).toBe(false);
    expect(isIncident(row())).toBe(false);
  });
});

describe('parseAdminBookingsInput', () => {
  it('valores por defecto: Incidencias, sin búsqueda', () => {
    expect(parseAdminBookingsInput(undefined)).toEqual({
      query: '',
      filter: 'incidents',
      cursor: '',
    });
  });
  it('rechaza un filtro o un cursor inválido', () => {
    expect(() => parseAdminBookingsInput({ filter: 'todo' })).toThrow(BookingError);
    expect(() => parseAdminBookingsInput({ cursor: 20 })).toThrow(BookingError);
  });
});
