import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  PAGE_SIZE,
  incidentCounts,
  isIncident,
  isListable,
  listAdminBookings,
  matchesBooking,
  pageBookings,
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

const input = (over: Partial<ReturnType<typeof parseAdminBookingsInput>> = {}) => ({
  query: '',
  filter: 'all' as const,
  cursor: 0,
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

  it('cuenta cada tipo de incidencia', () => {
    expect(
      incidentCounts([
        row({ status: 'payment_review' }),
        row({ status: 'payment_review' }),
        row({ status: 'cancelled', depositStatus: 'refund_pending' }),
        row(),
      ]),
    ).toEqual({ paymentReview: 2, refundPending: 1 });
  });
});

describe('matchesBooking', () => {
  const r = row();
  it.each([
    '#GB-K7P2Q',
    'gb-k7p2q',
    'K7P2Q',
    'k7p',
    'carlos',
    'mendez',
    'MÉNDEZ',
    'luis peña',
    'pena',
    '',
  ])('coincide con "%s"', (q) => expect(matchesBooking(r, q)).toBe(true));
  it.each(['ana', 'XYZ', '#GB-ZZZ'])('no coincide con "%s"', (q) => {
    expect(matchesBooking(r, q)).toBe(false);
  });
  it('sin código no coincide por código', () => {
    expect(matchesBooking(row({ code: null }), 'K7P')).toBe(false);
  });
});

describe('pageBookings', () => {
  const rows = [
    row({ id: 'old', date: '2026-12-01', status: 'completed' }),
    row({ id: 'review', date: '2026-12-20', startTime: '09:00', status: 'payment_review' }),
    row({ id: 'refund', date: '2026-12-18', status: 'cancelled', depositStatus: 'refund_pending' }),
    row({ id: 'cancel', date: '2026-12-19', status: 'cancelled', depositStatus: 'forfeited' }),
    row({ id: 'noshow', date: '2026-12-17', status: 'no_show' }),
    row({ id: 'late', date: '2026-12-20', startTime: '16:00' }),
    row({ id: 'hold', date: '2026-12-22', status: 'awaiting_payment' }),
  ];
  const ids = (f: Parameters<typeof input>[0]) =>
    pageBookings(rows, input(f)).items.map((r) => r.id);

  it('Todas: listables, de la más reciente a la más antigua', () => {
    expect(ids({})).toEqual(['late', 'review', 'cancel', 'refund', 'noshow', 'old']);
  });

  it('cada filtro', () => {
    expect(ids({ filter: 'incidents' })).toEqual(['review', 'refund']);
    expect(ids({ filter: 'cancelled' })).toEqual(['cancel', 'refund']);
    expect(ids({ filter: 'no_show' })).toEqual(['noshow']);
  });

  it('búsqueda dentro del filtro y conteos de todas las incidencias', () => {
    const many = rows.map((r) => ({ ...r, clientName: r.id === 'refund' ? 'Ana' : 'Carlos' }));
    const page = pageBookings(many, input({ filter: 'incidents', query: 'ana' }));
    expect(page.items.map((r) => r.id)).toEqual(['refund']);
    expect(page.counts).toEqual({ paymentReview: 1, refundPending: 1 });
  });

  it('pagina sin repetir', () => {
    const lots = Array.from({ length: PAGE_SIZE + 5 }, (_, i) =>
      row({ id: `a${String(i).padStart(2, '0')}`, date: '2026-12-01' }),
    );
    const first = pageBookings(lots, input());
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(first.nextCursor).toBe(PAGE_SIZE);
    const second = pageBookings(lots, input({ cursor: PAGE_SIZE }));
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    const seen = new Set([...first.items, ...second.items].map((r) => r.id));
    expect(seen.size).toBe(PAGE_SIZE + 5);
  });
});

describe('parseAdminBookingsInput', () => {
  it('valores por defecto: Incidencias, sin búsqueda', () => {
    expect(parseAdminBookingsInput(undefined)).toEqual({
      query: '',
      filter: 'incidents',
      cursor: 0,
    });
  });
  it('rechaza un filtro o un cursor inválido', () => {
    expect(() => parseAdminBookingsInput({ filter: 'todo' })).toThrow(BookingError);
    expect(() => parseAdminBookingsInput({ cursor: -1 })).toThrow(BookingError);
  });
});

describe('listAdminBookings', () => {
  it('consulta solo estados listables y arma la página', async () => {
    const calls: unknown[] = [];
    const db = {
      collection: (col: string) => ({
        where: (f: string, op: string, v: unknown) => {
          calls.push([col, f, op, v]);
          return {
            get: () =>
              Promise.resolve({
                docs: [
                  { id: 'a1', data: () => ({ status: 'payment_review', date: '2026-12-20' }) },
                  { id: 'a2', data: () => ({ status: 'completed', date: '2026-12-19' }) },
                ],
              }),
          };
        },
      }),
    } as unknown as Firestore;
    const page = await listAdminBookings(db, input({ filter: 'incidents' }));
    expect(calls).toEqual([
      [
        'appointments',
        'status',
        'in',
        ['confirmed', 'payment_review', 'completed', 'cancelled', 'no_show', 'expired'],
      ],
    ]);
    expect(page.items.map((r) => r.id)).toEqual(['a1']);
    expect(page.counts).toEqual({ paymentReview: 1, refundPending: 0 });
  });
});
