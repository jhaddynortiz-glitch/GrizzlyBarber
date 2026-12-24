/**
 * Resumen · Caja del panel de administración (resumen-caja D1–D2).
 * La lógica es pura (`periodRanges`, `buildSummary`); `getAdminSummary` solo lee y llama a ellas.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';
import { addDays, laPazDateKey, weekdayOf } from '../booking/time.js';
import {
  aggregateByDay,
  daysIn,
  loadBookingDays,
  sumDays,
  type DayBookings,
} from './dailyBookings.js';

export type SummaryMode = 'day' | 'week' | 'month';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

const inputSchema = z.object({
  mode: z.enum(['day', 'week', 'month']),
  anchor: z.string().regex(DATE_RE),
  month: z.string().regex(MONTH_RE),
});

export type SummaryInput = z.infer<typeof inputSchema>;

export function parseSummaryInput(data: unknown): SummaryInput {
  const parsed = inputSchema.safeParse(data);
  if (!parsed.success) throw new BookingError('invalid', 'Periodo inválido.');
  return parsed.data;
}

export interface DateRange {
  from: string;
  to: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export function monthRange(month: string): DateRange {
  const [y, m] = month.split('-').map(Number);
  return { from: `${month}-01`, to: `${month}-${pad(lastDay(y, m))}` };
}

const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/** Lunes de la semana que contiene `date`. */
const mondayOf = (date: string) => {
  const weekday = weekdayOf(date);
  return addDays(date, weekday === 0 ? -6 : 1 - weekday);
};

export function periodRange(mode: SummaryMode, anchor: string): DateRange {
  if (mode === 'day') return { from: anchor, to: anchor };
  if (mode === 'month') return monthRange(anchor.slice(0, 7));
  const from = mondayOf(anchor);
  return { from, to: addDays(from, 6) };
}

export function previousRange(mode: SummaryMode, anchor: string): DateRange {
  if (mode === 'day') return periodRange('day', addDays(anchor, -1));
  if (mode === 'week') return periodRange('week', addDays(anchor, -7));
  return monthRange(shiftMonth(anchor.slice(0, 7), -1));
}

export interface SummaryRanges {
  period: DateRange;
  previous: DateRange;
  /** Mes del periodo (semanas del gráfico). */
  periodMonth: DateRange;
  /** Mes visible del calendario (días con punto). */
  calendar: DateRange;
  /** Unión de todo lo anterior: lo que se consulta. */
  query: DateRange;
}

export function periodRanges({ mode, anchor, month }: SummaryInput): SummaryRanges {
  const period = periodRange(mode, anchor);
  const previous = previousRange(mode, anchor);
  const periodMonth = monthRange(anchor.slice(0, 7));
  const calendar = monthRange(month);
  const all = [period, previous, periodMonth, calendar];
  return {
    period,
    previous,
    periodMonth,
    calendar,
    query: {
      from: all.map((r) => r.from).sort()[0],
      to: all
        .map((r) => r.to)
        .sort()
        .at(-1)!,
    },
  };
}

/** Campos de una cita que usa el resumen. */
export interface SummaryAppointment {
  barberId: string;
  barberName?: string;
  date: string;
  status: string;
  price: number;
  depositAmount?: number;
  depositStatus?: string;
  balancePaymentMethod?: string | null;
  source?: string;
  cancellation?: { released?: boolean } | null;
}

export interface SummaryBarber {
  id: string;
  name: string;
  rating: number;
  active: boolean;
}

export interface WeekIncome {
  label: string;
  from: string;
  to: string;
  total: number;
  cuts: number;
}

export interface BarberIncome {
  barberId: string;
  name: string;
  total: number;
  percent: number;
  cuts: number;
  rating: number;
  averagePrice: number;
}

export interface AdminSummary {
  period: DateRange;
  previous: DateRange;
  total: number;
  previousTotal: number;
  /** % contra el periodo anterior; `null` si el anterior no tuvo ingresos. */
  change: number | null;
  cuts: number;
  appCuts: number;
  walkInCuts: number;
  averageTicket: number;
  qr: number;
  cash: number;
  qrPercent: number;
  cashPercent: number;
  cancelled: number;
  noShows: number;
  weeks: WeekIncome[];
  /** Índice de la semana con más ingresos, o `null` si ninguna tuvo. */
  bestWeek: number | null;
  barbers: BarberIncome[];
  /** Fechas del mes del calendario con al menos un corte cobrado. */
  activeDates: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Semanas lunes–domingo del mes, recortadas a sus bordes. */
export function monthWeeks(month: DateRange): DateRange[] {
  const weeks: DateRange[] = [];
  let from = month.from;
  while (from <= month.to) {
    const sunday = addDays(mondayOf(from), 6);
    const to = sunday < month.to ? sunday : month.to;
    weeks.push({ from, to });
    from = addDays(to, 1);
  }
  return weeks;
}

/** Resumen desde las citas (referencia y tests): agrega por día y llama a `summaryFromDays`. */
export function buildSummary(
  ranges: SummaryRanges,
  appointments: SummaryAppointment[],
  barbers: SummaryBarber[],
): AdminSummary {
  return summaryFromDays(ranges, aggregateByDay(appointments), barbers);
}

/** Resumen desde los agregados diarios (metricas-con-agregados-diarios D2). */
export function summaryFromDays(
  ranges: SummaryRanges,
  days: Map<string, DayBookings>,
  barbers: SummaryBarber[],
): AdminSummary {
  const current = sumDays(days, ranges.period.from, ranges.period.to);
  const total = round2(current.income);
  const previousTotal = round2(sumDays(days, ranges.previous.from, ranges.previous.to).income);
  const change =
    previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null;
  const qrPercent = total > 0 ? Math.round((current.qr / total) * 100) : 0;

  const weeks = monthWeeks(ranges.periodMonth).map((w, i): WeekIncome => {
    const d = sumDays(days, w.from, w.to);
    return { label: `Sem ${i + 1}`, from: w.from, to: w.to, total: round2(d.income), cuts: d.cuts };
  });
  let best: number | null = null;
  weeks.forEach((w, i) => {
    if (w.total > (best === null ? 0 : weeks[best].total)) best = i;
  });

  const known = new Map(barbers.map((b) => [b.id, b]));
  const ids = new Set([
    ...barbers.filter((b) => b.active).map((b) => b.id),
    ...Object.keys(current.barbers),
  ]);
  const barberRows = [...ids]
    .map((id): BarberIncome => {
      const d = current.barbers[id];
      const income = round2(d?.income ?? 0);
      const cuts = d?.cuts ?? 0;
      return {
        barberId: id,
        name: known.get(id)?.name ?? (d?.name || 'Barbero'),
        total: income,
        percent: total > 0 ? Math.round((income / total) * 100) : 0,
        cuts,
        rating: known.get(id)?.rating ?? 0,
        averagePrice: cuts ? Math.round(income / cuts) : 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'));

  return {
    period: ranges.period,
    previous: ranges.previous,
    total,
    previousTotal,
    change,
    cuts: current.cuts,
    appCuts: current.cuts - current.walkIns,
    walkInCuts: current.walkIns,
    averageTicket: current.cuts ? Math.round(total / current.cuts) : 0,
    qr: round2(current.qr),
    cash: round2(current.cash),
    qrPercent,
    cashPercent: total > 0 ? 100 - qrPercent : 0,
    cancelled: current.cancelled + current.noShows,
    noShows: current.noShows,
    weeks,
    bestWeek: best,
    barbers: barberRows,
    activeDates: daysIn(ranges.calendar.from, ranges.calendar.to).filter(
      (d) => (days.get(d)?.cuts ?? 0) > 0,
    ),
  };
}

/** Lee los días del rango (agregados y en vivo) y los barberos, y arma el resumen. */
export async function getAdminSummary(
  db: Firestore,
  input: SummaryInput,
  now = new Date(),
): Promise<AdminSummary> {
  const ranges = periodRanges(input);
  const [{ days }, barbers] = await Promise.all([
    loadBookingDays(db, ranges.query.from, ranges.query.to, laPazDateKey(now)),
    db.collection('barbers').get(),
  ]);
  return summaryFromDays(
    ranges,
    days,
    barbers.docs.map((d) => {
      const b = d.data();
      return {
        id: d.id,
        name: typeof b.name === 'string' ? b.name : 'Barbero',
        rating: typeof b.rating === 'number' ? b.rating : 0,
        active: b.active !== false,
      };
    }),
  );
}
