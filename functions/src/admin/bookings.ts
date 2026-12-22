/**
 * Reservas del panel (reservas-y-cancelaciones D1): citas de todos los barberos con búsqueda,
 * filtros e incidencias. Solo lectura. Reglas puras: `toBookingRow`, `isListable`, `isIncident`,
 * `matchesBooking`, `pageBookings` e `incidentCounts`.
 */
import { Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';

export const PAGE_SIZE = 20;
export type BookingFilter = 'incidents' | 'all' | 'cancelled' | 'no_show';

/** Estados que se listan (sin `awaiting_payment` ni `expired`). */
const LISTABLE = ['confirmed', 'payment_review', 'completed', 'cancelled', 'no_show'];
/** Se leen también las vencidas: un pago tardío deja un adelanto por devolver (flujo-qr D4). */
const QUERIED = [...LISTABLE, 'expired'];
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
  nextCursor: number | null;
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

export function incidentCounts(rows: AdminBookingRow[]): IncidentCounts {
  return {
    paymentReview: rows.filter((r) => r.status === 'payment_review').length,
    refundPending: rows.filter((r) => r.depositStatus === 'refund_pending').length,
  };
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const bareCode = (s: string) => fold(s).replace(/^#?gb-?/, '');

/** Código `#GB-` (con o sin prefijo, completo o el comienzo), cliente o barbero. */
export function matchesBooking(row: AdminBookingRow, query: string): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  if (fold(row.clientName).includes(q) || fold(row.barberName).includes(q)) return true;
  const code = bareCode(q);
  return Boolean(code && row.code && bareCode(row.code).startsWith(code));
}

const matchesFilter = (row: AdminBookingRow, filter: BookingFilter) =>
  filter === 'all' ||
  (filter === 'incidents' && isIncident(row)) ||
  (filter === 'cancelled' && row.status === 'cancelled') ||
  (filter === 'no_show' && row.status === 'no_show');

const byRecency = (a: AdminBookingRow, b: AdminBookingRow) =>
  `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`) || a.id.localeCompare(b.id);

/** Filtra, busca, ordena y corta una página. Los conteos son de todas las incidencias. */
export function pageBookings(
  rows: AdminBookingRow[],
  input: AdminBookingsInput,
): AdminBookingsPage {
  const listable = rows.filter(isListable);
  const matching = listable
    .filter((r) => matchesFilter(r, input.filter))
    .filter((r) => matchesBooking(r, input.query))
    .sort(byRecency);
  const items = matching.slice(input.cursor, input.cursor + PAGE_SIZE);
  const end = input.cursor + items.length;
  return {
    items,
    nextCursor: end < matching.length ? end : null,
    counts: incidentCounts(listable),
  };
}

const bookingsSchema = z.object({
  query: z.string().max(60).optional().default(''),
  filter: z.enum(['incidents', 'all', 'cancelled', 'no_show']).optional().default('incidents'),
  cursor: z.number().int().min(0).optional().default(0),
});
export type AdminBookingsInput = z.infer<typeof bookingsSchema>;

export function parseAdminBookingsInput(data: unknown): AdminBookingsInput {
  const parsed = bookingsSchema.safeParse(data ?? {});
  if (!parsed.success) throw new BookingError('invalid', 'Búsqueda inválida.');
  return parsed.data;
}

export async function listAdminBookings(
  db: Pick<Firestore, 'collection'>,
  input: AdminBookingsInput,
): Promise<AdminBookingsPage> {
  const snap = await db.collection('appointments').where('status', 'in', QUERIED).get();
  return pageBookings(
    snap.docs.map((doc) => toBookingRow(doc.id, doc.data())),
    input,
  );
}
