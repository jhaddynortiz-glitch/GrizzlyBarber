/**
 * Caja y cuentas del barbero (caja-y-cuentas D1–D2): periodo, lectura en vivo y totales.
 */
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { Appointment } from '@/types';
import { localDateKey } from './appointmentService';
import { dateAt } from './availabilityService';
import { toAppointment } from './bookingService';

export type CashMode = 'day' | 'week' | 'month';

export interface DateRange {
  from: string;
  to: string;
}

const shift = (date: string, days: number) => {
  const d = dateAt(date);
  return localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};

/** "YYYY-MM" de una fecha. */
export const monthOf = (date: string) => date.slice(0, 7);

/** Primer y último día de un mes "YYYY-MM". */
export function monthRange(month: string): DateRange {
  const [y, m] = month.split('-').map(Number);
  return {
    from: localDateKey(new Date(y, m - 1, 1)),
    to: localDateKey(new Date(y, m, 0)),
  };
}

/** Día, semana de lunes a domingo, o mes que contiene a `anchor`. */
export function periodRange(mode: CashMode, anchor: string): DateRange {
  if (mode === 'day') return { from: anchor, to: anchor };
  if (mode === 'month') return monthRange(monthOf(anchor));
  const weekday = dateAt(anchor).getDay(); // 0 = domingo
  const from = shift(anchor, weekday === 0 ? -6 : 1 - weekday);
  return { from, to: shift(from, 6) };
}

/** Rango a leer: une el mes visible y el periodo (una semana puede cruzar meses). */
export function queryRange(month: string, period: DateRange): DateRange {
  const m = monthRange(month);
  return {
    from: period.from < m.from ? period.from : m.from,
    to: period.to > m.to ? period.to : m.to,
  };
}

/** Citas del barbero en un rango de fechas (índice `barberId` + `date`). */
export function watchBarberCash(
  barberId: string,
  range: DateRange,
  onChange: (list: Appointment[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(
      collection(db, 'appointments'),
      where('barberId', '==', barberId),
      where('date', '>=', range.from),
      where('date', '<=', range.to),
    ),
    (snapshot) => onChange(snapshot.docs.map((d) => toAppointment(d.id, d.data()))),
    onError,
  );
}

export interface CashDay {
  date: string;
  count: number;
  services: string[];
  total: number;
  net: number;
}

export interface CashSummary {
  total: number;
  cuts: number;
  qr: number;
  cash: number;
  qrPercent: number;
  cashPercent: number;
  days: CashDay[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Totales de las citas completadas del periodo (pura). */
export function cashSummary(
  appointments: Appointment[],
  period: DateRange,
  sharePercent: number,
): CashSummary {
  const done = appointments.filter(
    (a) => a.status === 'completed' && a.date >= period.from && a.date <= period.to,
  );
  let qr = 0;
  let cash = 0;
  const byDay = new Map<string, Appointment[]>();
  for (const a of done) {
    const deposit = a.depositStatus === 'paid' ? a.depositAmount : 0;
    const balance = Math.max(a.price - deposit, 0);
    qr += deposit;
    if (a.balancePaymentMethod === 'qr') qr += balance;
    else cash += balance;
    byDay.set(a.date, [...(byDay.get(a.date) ?? []), a]);
  }
  const total = round2(qr + cash);
  const percent = (part: number) => (total > 0 ? Math.round((part / total) * 100) : 0);
  const days = [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, list]): CashDay => {
      const dayTotal = round2(list.reduce((sum, a) => sum + a.price, 0));
      const dayBaseTotal = round2(list.reduce((sum, a) => sum + (a.basePrice ?? a.price), 0));
      return {
        date,
        count: list.length,
        services: [...new Set(list.map((a) => a.serviceName))],
        total: dayTotal,
        net: round2((dayBaseTotal * sharePercent) / 100),
      };
    });
  const qrPercent = percent(qr);
  return {
    total,
    cuts: done.length,
    qr: round2(qr),
    cash: round2(cash),
    qrPercent,
    cashPercent: total > 0 ? 100 - qrPercent : 0,
    days,
  };
}

/** Fechas con al menos un corte completado. */
export function activeDates(appointments: Appointment[]): Set<string> {
  return new Set(appointments.filter((a) => a.status === 'completed').map((a) => a.date));
}

const thousands = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
/** 10780 → "10.780" (es-BO). */
export const formatAmount = (n: number) => thousands.format(n);
