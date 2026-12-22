/**
 * Reservas del panel (reservas-y-cancelaciones D1, D2, D5): lista de citas de todos los
 * barberos y registro de devoluciones, en Cloud Functions solo para admin.
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import type { PaymentReport } from '@/types';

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
  nextCursor: number | null;
  counts: IncidentCounts;
}

export interface AdminBookingsQuery {
  query: string;
  filter: BookingFilter;
  cursor: number;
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

export async function fetchAdminBookings(input: AdminBookingsQuery): Promise<AdminBookingsPage> {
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

/** Solo los conteos de incidencias (Acciones pendientes del Resumen). */
export async function fetchIncidentCounts(): Promise<IncidentCounts> {
  return (await fetchAdminBookings({ query: '', filter: 'incidents', cursor: 0 })).counts;
}

/** Registra que la barbería devolvió el adelanto (idempotente). */
export async function markRefundDone(appointmentId: string): Promise<void> {
  try {
    await httpsCallable(functions, 'markRefundDone')({ appointmentId });
  } catch (error) {
    throw userError(error, 'No pudimos registrar la devolución. Intenta de nuevo.');
  }
}
