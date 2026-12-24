/**
 * Reservas del panel (reservas-y-cancelaciones D1, D2, D5): lista de citas de todos los
 * barberos y registro de devoluciones, en Cloud Functions solo para admin. Las páginas se
 * guardan 2 minutos en memoria (reservas-paginacion-con-cursor D6).
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import { createSessionCache } from '@/lib/sessionCache';
import type { PaymentReport } from '@/types';

/** Vigencia de una página de Reservas en el caché. */
export const BOOKINGS_CACHE_MS = 2 * 60_000;

export type BookingFilter = 'incidents' | 'all' | 'cancelled' | 'no_show';

export interface IncidentCounts {
  paymentReview: number;
  refundPending: number;
}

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
  paymentReport: PaymentReport | null;
  cancellation: {
    reason: string;
    by: 'client' | 'barber';
    hoursBefore: number | null;
    released: boolean;
  } | null;
}

export interface AdminBookingsPage {
  items: AdminBookingRow[];
  /** Id de la última cita de la página; `null` si no hay más. */
  nextCursor: string | null;
  counts: IncidentCounts;
}

export interface AdminBookingsQuery {
  query: string;
  filter: BookingFilter;
  /** `nextCursor` de la página anterior; "" para la primera. */
  cursor: string;
}

type RawRow = Omit<AdminBookingRow, 'paymentReport'> & {
  paymentReport: {
    reference: string;
    receiptPath: string | null;
    reportedAt: string | null;
  } | null;
};

function userError(error: unknown, fallback: string): Error {
  if (
    error instanceof FirebaseError &&
    [
      'functions/permission-denied',
      'functions/invalid-argument',
      'functions/failed-precondition',
      'functions/not-found',
    ].includes(error.code)
  ) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

const bookingsCache = createSessionCache<AdminBookingsPage>(BOOKINGS_CACHE_MS);

/** Una página de Reservas; repetir filtro, búsqueda y cursor dentro de 2 minutos no llama. */
export function fetchAdminBookings(input: AdminBookingsQuery): Promise<AdminBookingsPage> {
  const key = JSON.stringify([input.filter, input.query.trim().toLowerCase(), input.cursor]);
  return bookingsCache.get(key, () => callAdminBookings(input));
}

/** Descarta las páginas guardadas (Actualizar, revisar un pago o registrar una devolución). */
export function invalidateAdminBookings(): void {
  bookingsCache.clear();
}

async function callAdminBookings(input: AdminBookingsQuery): Promise<AdminBookingsPage> {
  try {
    const call = httpsCallable<
      AdminBookingsQuery,
      Omit<AdminBookingsPage, 'items'> & { items: RawRow[] }
    >(functions, 'getAdminBookings');
    const { items, ...rest } = (await call(input)).data;
    return {
      ...rest,
      items: items.map((row) => ({
        ...row,
        paymentReport: row.paymentReport
          ? {
              ...row.paymentReport,
              reportedAt: row.paymentReport.reportedAt
                ? new Date(row.paymentReport.reportedAt)
                : null,
            }
          : null,
      })),
    };
  } catch (error) {
    throw userError(error, 'No pudimos cargar las reservas. Intenta de nuevo.');
  }
}

/**
 * Solo los conteos de incidencias (Acciones pendientes del Resumen). Usa la misma página en
 * caché que la primera de Incidencias en Reservas.
 */
export async function fetchIncidentCounts(): Promise<IncidentCounts> {
  return (await fetchAdminBookings({ query: '', filter: 'incidents', cursor: '' })).counts;
}

/** Registra que la barbería devolvió el adelanto (idempotente). */
export async function markRefundDone(appointmentId: string): Promise<void> {
  try {
    await httpsCallable(functions, 'markRefundDone')({ appointmentId });
    invalidateAdminBookings();
  } catch (error) {
    throw userError(error, 'No pudimos registrar la devolución. Intenta de nuevo.');
  }
}
