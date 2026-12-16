/**
 * Resumen · Conversión del panel (resumen-conversion D5): embudo, pagos QR, servicios vistos
 * vs reservados y motivos de cancelación. `buildConversion` es pura.
 */
import { FieldPath, type Firestore } from 'firebase-admin/firestore';
import { periodRanges, type DateRange, type SummaryInput } from './summary.js';

export interface DailyMetrics {
  homeVisits?: number;
  serviceChosen?: number;
  barberChosen?: number;
  slotChosen?: number;
  confirmed?: number;
  serviceViews?: Record<string, number>;
  servicesBooked?: Record<string, number>;
}

export interface ConversionAppointment {
  date: string;
  status: string;
  source?: string;
  depositAmount?: number;
  cancellation?: { reason?: string; by?: string; released?: boolean } | null;
}

export interface FunnelStep {
  label: string;
  count: number;
  /** % sobre el paso anterior (el primero, 100). */
  percent: number;
  /** Personas que no siguieron desde el paso anterior. */
  dropped: number;
}

export interface ServiceConversion {
  serviceId: string;
  name: string;
  views: number;
  booked: number;
  percent: number;
}

export interface CancelReason {
  reason: string;
  count: number;
  percent: number;
}

export interface AdminConversion {
  period: DateRange;
  visits: number;
  confirmed: number;
  /** "De cada 100 visitas, N reservan". */
  per100: number;
  /** % de reserva con un decimal. */
  bookingRate: number;
  funnel: FunnelStep[];
  qr: { attempts: number; confirmed: number; unpaid: number; expired: number };
  services: ServiceConversion[];
  cancellations: {
    total: number;
    /** % sobre las citas del periodo. */
    percentOfAppointments: number;
    byClient: number;
    byBarber: number;
    reasons: CancelReason[];
  };
}

const STEP_LABELS = [
  'Visitan la web',
  'Eligen servicio',
  'Eligen barbero',
  'Eligen día y hora',
  'Confirmadas',
];
export const MAX_SERVICES = 6;

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const isReleased = (a: ConversionAppointment) =>
  a.status === 'cancelled' && a.cancellation?.released === true;

export function buildConversion(
  period: DateRange,
  days: DailyMetrics[],
  appointments: ConversionAppointment[],
  serviceNames: Record<string, string>,
): AdminConversion {
  const total = (key: keyof DailyMetrics) =>
    days.reduce((n, d) => n + (typeof d[key] === 'number' ? d[key] : 0), 0);
  const counts = [
    total('homeVisits'),
    total('serviceChosen'),
    total('barberChosen'),
    total('slotChosen'),
    total('confirmed'),
  ];
  const funnel = counts.map((count, i): FunnelStep => ({
    label: STEP_LABELS[i],
    count,
    percent: i === 0 ? (count > 0 ? 100 : 0) : pct(count, counts[i - 1]),
    dropped: i === 0 ? 0 : Math.max(counts[i - 1] - count, 0),
  }));
  const [visits, , , , confirmed] = counts;

  const inPeriod = appointments.filter((a) => a.date >= period.from && a.date <= period.to);

  const qrList = inPeriod.filter((a) => a.source !== 'walk_in' && (a.depositAmount ?? 0) > 0);
  const qrConfirmed = qrList.filter(
    (a) =>
      ['confirmed', 'completed', 'no_show'].includes(a.status) ||
      (a.status === 'cancelled' && !isReleased(a)),
  ).length;
  const unpaid = qrList.filter(isReleased).length;
  const expired = qrList.filter((a) => a.status === 'expired').length;

  const sumMap = (key: 'serviceViews' | 'servicesBooked') => {
    const out: Record<string, number> = {};
    for (const d of days) {
      for (const [id, n] of Object.entries(d[key] ?? {})) {
        if (typeof n === 'number') out[id] = (out[id] ?? 0) + n;
      }
    }
    return out;
  };
  const views = sumMap('serviceViews');
  const booked = sumMap('servicesBooked');
  const services = [...new Set([...Object.keys(views), ...Object.keys(booked)])]
    .map((id) => ({
      serviceId: id,
      name: serviceNames[id] ?? id,
      views: views[id] ?? 0,
      booked: booked[id] ?? 0,
      percent: pct(booked[id] ?? 0, views[id] ?? 0),
    }))
    .sort((a, b) => b.views - a.views || b.booked - a.booked || a.name.localeCompare(b.name, 'es'))
    .slice(0, MAX_SERVICES);

  const cancelled = inPeriod.filter((a) => a.status === 'cancelled' && !isReleased(a));
  const byReason = new Map<string, number>();
  for (const a of cancelled) {
    const reason = a.cancellation?.reason?.trim() || 'Sin motivo';
    byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
  }
  const byBarber = cancelled.filter((a) => a.cancellation?.by === 'barber').length;
  const base = inPeriod.filter((a) => !isReleased(a) && a.status !== 'expired').length;

  return {
    period,
    visits,
    confirmed,
    per100: pct(confirmed, visits),
    bookingRate: visits > 0 ? Math.round((confirmed / visits) * 1000) / 10 : 0,
    funnel,
    qr: { attempts: qrConfirmed + unpaid + expired, confirmed: qrConfirmed, unpaid, expired },
    services,
    cancellations: {
      total: cancelled.length,
      percentOfAppointments: base > 0 ? Math.round((cancelled.length / base) * 1000) / 10 : 0,
      byClient: cancelled.length - byBarber,
      byBarber,
      reasons: [...byReason.entries()]
        .map(([reason, count]) => ({ reason, count, percent: pct(count, cancelled.length) }))
        .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason, 'es')),
    },
  };
}

export async function getAdminConversion(
  db: Firestore,
  input: SummaryInput,
): Promise<AdminConversion> {
  const { period } = periodRanges(input);
  const [metrics, appointments, services] = await Promise.all([
    db
      .collection('metrics_daily')
      .where(FieldPath.documentId(), '>=', period.from)
      .where(FieldPath.documentId(), '<=', period.to)
      .get(),
    db
      .collection('appointments')
      .where('date', '>=', period.from)
      .where('date', '<=', period.to)
      .get(),
    db.collection('services').get(),
  ]);
  return buildConversion(
    period,
    metrics.docs.map((d) => d.data() as DailyMetrics),
    appointments.docs.map((d) => d.data() as ConversionAppointment),
    Object.fromEntries(
      services.docs.map((d) => [d.id, typeof d.get('name') === 'string' ? d.get('name') : d.id]),
    ),
  );
}
