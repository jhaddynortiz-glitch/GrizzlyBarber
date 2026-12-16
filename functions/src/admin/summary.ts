/**
 * Resumen · Caja del panel de administración (resumen-caja D1–D2).
 * La lógica es pura (`periodRanges`, `buildSummary`); `getAdminSummary` solo lee y llama a ellas.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';
import { addDays, weekdayOf } from '../booking/time.js';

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
const inRange = (date: string, r: DateRange) => date >= r.from && date <= r.to;

/** Lo cobrado por QR (adelanto pagado + saldo por QR) y en efectivo (resto). */
function split(a: SummaryAppointment): { qr: number; cash: number } {
  const deposit = a.depositStatus === 'paid' ? (a.depositAmount ?? 0) : 0;
  const balance = Math.max(a.price - deposit, 0);
  return a.balancePaymentMethod === 'qr'
    ? { qr: deposit + balance, cash: 0 }
    : { qr: deposit, cash: balance };
}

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

export function buildSummary(
  ranges: SummaryRanges,
  appointments: SummaryAppointment[],
  barbers: SummaryBarber[],
): AdminSummary {
  const completed = appointments.filter((a) => a.status === 'completed');
  const current = completed.filter((a) => inRange(a.date, ranges.period));
  const sum = (list: SummaryAppointment[]) => round2(list.reduce((n, a) => n + a.price, 0));

  const total = sum(current);
  const previousTotal = sum(completed.filter((a) => inRange(a.date, ranges.previous)));
  const change =
    previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null;

  let qr = 0;
  let cash = 0;
  for (const a of current) {
    const s = split(a);
    qr += s.qr;
    cash += s.cash;
  }
  const qrPercent = total > 0 ? Math.round((qr / total) * 100) : 0;
  const walkInCuts = current.filter((a) => a.source === 'walk_in').length;

  const inPeriod = appointments.filter((a) => inRange(a.date, ranges.period));
  const noShows = inPeriod.filter((a) => a.status === 'no_show').length;
  const cancelled =
    inPeriod.filter((a) => a.status === 'cancelled' && !a.cancellation?.released).length + noShows;

  const weeks = monthWeeks(ranges.periodMonth).map((w, i): WeekIncome => {
    const list = completed.filter((a) => inRange(a.date, w));
    return { label: `Sem ${i + 1}`, from: w.from, to: w.to, total: sum(list), cuts: list.length };
  });
  let best: number | null = null;
  weeks.forEach((w, i) => {
    if (w.total > (best === null ? 0 : weeks[best].total)) best = i;
  });

  const byBarber = new Map<string, SummaryAppointment[]>();
  for (const a of current) byBarber.set(a.barberId, [...(byBarber.get(a.barberId) ?? []), a]);
  const known = new Map(barbers.map((b) => [b.id, b]));
  const ids = new Set([...barbers.filter((b) => b.active).map((b) => b.id), ...byBarber.keys()]);
  const barberRows = [...ids]
    .map((id): BarberIncome => {
      const list = byBarber.get(id) ?? [];
      const income = sum(list);
      return {
        barberId: id,
        name: known.get(id)?.name ?? list[0]?.barberName ?? 'Barbero',
        total: income,
        percent: total > 0 ? Math.round((income / total) * 100) : 0,
        cuts: list.length,
        rating: known.get(id)?.rating ?? 0,
        averagePrice: list.length ? Math.round(income / list.length) : 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'));

  return {
    period: ranges.period,
    previous: ranges.previous,
    total,
    previousTotal,
    change,
    cuts: current.length,
    appCuts: current.length - walkInCuts,
    walkInCuts,
    averageTicket: current.length ? Math.round(total / current.length) : 0,
    qr: round2(qr),
    cash: round2(cash),
    qrPercent,
    cashPercent: total > 0 ? 100 - qrPercent : 0,
    cancelled,
    noShows,
    weeks,
    bestWeek: best,
    barbers: barberRows,
    activeDates: [
      ...new Set(completed.filter((a) => inRange(a.date, ranges.calendar)).map((a) => a.date)),
    ].sort(),
  };
}

/** Lee las citas del rango y los barberos, y arma el resumen. */
export async function getAdminSummary(db: Firestore, input: SummaryInput): Promise<AdminSummary> {
  const ranges = periodRanges(input);
  const [appointments, barbers] = await Promise.all([
    db
      .collection('appointments')
      .where('date', '>=', ranges.query.from)
      .where('date', '<=', ranges.query.to)
      .get(),
    db.collection('barbers').get(),
  ]);
  return buildSummary(
    ranges,
    appointments.docs.map((d) => d.data() as SummaryAppointment),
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
