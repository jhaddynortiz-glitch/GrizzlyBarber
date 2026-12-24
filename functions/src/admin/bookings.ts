/**
 * Reservas del panel (reservas-y-cancelaciones D1): citas de todos los barberos con búsqueda,
 * filtros e incidencias. Solo lectura. Reglas puras de la fila: `toBookingRow`, `isListable` e
 * `isIncident`. La lista paginada está en `bookingIndex.ts` (reservas-paginacion-con-cursor).
 */
import { Timestamp, type DocumentData } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';

export const PAGE_SIZE = 20;
export type BookingFilter = 'incidents' | 'all' | 'cancelled' | 'no_show';

/** Estados que se listan (sin `awaiting_payment` ni `expired`). */
const LISTABLE = ['confirmed', 'payment_review', 'completed', 'cancelled', 'no_show'];
const hasLateRefund = (row: AdminBookingRow) =>
  row.depositStatus === 'refund_pending' || row.depositStatus === 'refunded';

export interface AdminBookingRow {
  id: string;
  code: string | null;
  date: string;
  startTime: string;
  serviceName: string;
  price: number;
  depositAmount: number;
  depositStatus: string;
  status: string;
  clientName: string;
  barberName: string;
  source: 'booking' | 'walk_in';
  coupon: { code: string; label: string } | null;
  paymentReport: {
    reference: string;
    receiptPath: string | null;
    reportedAt: string | null;
  } | null;
  cancellation: {
    reason: string;
    by: 'client' | 'barber';
    hoursBefore: number | null;
    released: boolean;
  } | null;
}

export interface IncidentCounts {
  paymentReview: number;
  refundPending: number;
}

export interface AdminBookingsPage {
  items: AdminBookingRow[];
  /** Id de la última cita de la página; `null` si no hay más. */
  nextCursor: string | null;
  counts: IncidentCounts;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const iso = (v: unknown) => (v instanceof Timestamp ? v.toDate().toISOString() : null);

/** Documento de `appointments` → fila de la lista (solo lo que muestra la tarjeta). */
export function toBookingRow(id: string, d: DocumentData): AdminBookingRow {
  const coupon = d.coupon as { code?: unknown; label?: unknown } | null | undefined;
  const report = d.paymentReport as Record<string, unknown> | null | undefined;
  const c = d.cancellation as Record<string, unknown> | null | undefined;
  return {
    id,
    code: str(d.code) || null,
    date: str(d.date),
    startTime: str(d.startTime),
    serviceName: str(d.serviceName),
    price: num(d.price),
    depositAmount: num(d.depositAmount),
    depositStatus: str(d.depositStatus),
    status: str(d.status),
    clientName: str(d.clientName),
    barberName: str(d.barberName),
    source: d.source === 'walk_in' ? 'walk_in' : 'booking',
    coupon:
      coupon && str(coupon.code) ? { code: str(coupon.code), label: str(coupon.label) } : null,
    paymentReport: report
      ? {
          reference: str(report.reference),
          receiptPath: str(report.receiptPath) || null,
          reportedAt: iso(report.reportedAt),
        }
      : null,
    cancellation: c
      ? {
          reason: str(c.reason),
          by: c.by === 'barber' ? 'barber' : 'client',
          hoursBefore: typeof c.hoursBefore === 'number' ? c.hoursBefore : null,
          released: c.released === true,
        }
      : null,
  };
}

/** Se lista si el estado es listable y no es una reserva que el cliente soltó sin pagar. */
export const isListable = (row: AdminBookingRow) =>
  (LISTABLE.includes(row.status) && !row.cancellation?.released) ||
  ((row.status === 'expired' || Boolean(row.cancellation?.released)) && hasLateRefund(row));

export const isIncident = (row: AdminBookingRow) =>
  row.status === 'payment_review' || row.depositStatus === 'refund_pending';

const bookingsSchema = z.object({
  query: z.string().max(60).optional().default(''),
  filter: z.enum(['incidents', 'all', 'cancelled', 'no_show']).optional().default('incidents'),
  /** Id de la última cita mostrada; "" para la primera página. */
  cursor: z.string().max(128).optional().default(''),
});
export type AdminBookingsInput = z.infer<typeof bookingsSchema>;

export function parseAdminBookingsInput(data: unknown): AdminBookingsInput {
  const parsed = bookingsSchema.safeParse(data ?? {});
  if (!parsed.success) throw new BookingError('invalid', 'Búsqueda inválida.');
  return parsed.data;
}
