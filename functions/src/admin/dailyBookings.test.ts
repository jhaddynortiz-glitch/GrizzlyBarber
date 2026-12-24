import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { addDays } from '../booking/time.js';
import { listAdminBarbers } from './barbers.js';
import {
  type AdminConversion,
  type ConversionAppointment,
  type DailyMetrics,
  type FunnelStep,
  getAdminConversion,
} from './conversion.js';
import {
  aggregateByDay,
  aggregateDay,
  bookingFieldsChanged,
  closeRecentDays,
  contiguous,
  emptyDay,
  loadBookingDays,
  rebuildBookingDay,
  type DailyAppointment,
} from './dailyBookings.js';
import {
  getAdminSummary,
  monthWeeks,
  periodRanges,
  type AdminSummary,
  type BarberIncome,
  type DateRange,
  type SummaryAppointment,
  type SummaryBarber,
  type SummaryInput,
  type SummaryRanges,
  type WeekIncome,
} from './summary.js';

// ── Cálculo ANTERIOR sobre todas las citas (copia de antes del cambio), como referencia ──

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

function legacySummary(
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

const STEP_LABELS = [
  'Visitan la web',
  'Eligen servicio',
  'Eligen barbero',
  'Eligen día y hora',
  'Confirmadas',
];
const MAX_SERVICES = 6;

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const isReleased = (a: ConversionAppointment) =>
  a.status === 'cancelled' && a.cancellation?.released === true;

function legacyConversion(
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

// ── Datos de prueba ────────────────────────────────────────────────────────

const now = new Date('2026-12-24T16:00:00Z'); // 12:00 en Bolivia
const TODAY = '2026-12-24';

const BARBERS: SummaryBarber[] = [
  { id: 'luis', name: 'Luis', rating: 4.9, active: true },
  { id: 'ana', name: 'Ana', rating: 4.7, active: true },
  { id: 'beto', name: 'Beto', rating: 4.1, active: false },
];
const REASONS = ['Viaje', '  Salud ', '', 'Viaje', 'Trabajo'];
const STATUSES = ['completed', 'completed', 'cancelled', 'no_show', 'expired', 'confirmed'];

/** Citas variadas del 2026-10-20 al 2026-12-31 (incluye días futuros y un barbero borrado). */
function sampleAppointments(): (DailyAppointment & { id: string })[] {
  const out: (DailyAppointment & { id: string })[] = [];
  let n = 0;
  for (let date = '2026-10-20'; date <= '2026-12-31'; date = addDays(date, 1)) {
    const k = Number(date.slice(8)) + Number(date.slice(5, 7));
    if (k % 7 === 0) continue; // algunos días sin citas
    const count = (k % 4) + 1;
    for (let i = 0; i < count; i++) {
      n += 1;
      const status = date > TODAY ? (n % 3 === 0 ? 'cancelled' : 'confirmed') : STATUSES[n % 6];
      const barberId = ['luis', 'ana', 'beto', 'pepe'][n % 4];
      const released = status === 'cancelled' && n % 5 === 0;
      out.push({
        id: `a${String(n).padStart(4, '0')}`,
        date,
        status,
        barberId,
        barberName: barberId === 'pepe' ? 'Pepe (ya no está)' : barberId,
        price: 40 + (n % 5) * 10 + (n % 3) * 0.5,
        depositAmount: n % 4 === 0 ? 0 : 10,
        depositStatus: n % 3 === 0 ? 'paid' : 'pending',
        balancePaymentMethod: n % 2 === 0 ? 'qr' : 'cash',
        source: n % 6 === 1 ? 'walk_in' : 'booking',
        cancellation:
          status === 'cancelled'
            ? { reason: REASONS[n % 5], by: n % 2 ? 'barber' : 'client', released }
            : null,
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
const APPTS = sampleAppointments();

// ── Firestore en memoria ───────────────────────────────────────────────────

type Data = Record<string, unknown>;

function fakeDb(seed: Record<string, Data>) {
  const store = new Map(Object.entries(seed));
  const reads = { appointmentQueries: [] as string[], appointmentDocs: 0, metricsDocs: 0 };
  const snap = (path: string) => {
    const data = store.get(path);
    return {
      id: path.split('/').pop()!,
      exists: data !== undefined,
      data: () => data,
      get: (f: string) => data?.[f],
    };
  };
  const query = (col: string, filters: [unknown, string, unknown][] = []) => ({
    where: (f: unknown, op: string, v: unknown) => query(col, [...filters, [f, op, v]]),
    get: () => {
      const paths = [...store.keys()]
        .filter((p) => p.startsWith(`${col}/`) && p.split('/').length === 2)
        .filter((p) =>
          filters.every(([f, op, v]) => {
            const x = (typeof f === 'string' ? store.get(p)![f] : p.split('/')[1]) as string;
            if (op === '==') return x === v;
            if (op === '>=') return x >= (v as string);
            if (op === '<=') return x <= (v as string);
            throw new Error(`op ${op}`);
          }),
        )
        .sort((a, b) => {
          const da = (store.get(a)!.date as string | undefined) ?? '';
          const dbb = (store.get(b)!.date as string | undefined) ?? '';
          return da.localeCompare(dbb) || a.localeCompare(b);
        });
      if (col === 'appointments') {
        reads.appointmentQueries.push(filters.map(([, op, v]) => `${op}${String(v)}`).join(' '));
        reads.appointmentDocs += paths.length;
      }
      if (col === 'metrics_daily') reads.metricsDocs += paths.length;
      return Promise.resolve({ docs: paths.map(snap), size: paths.length });
    },
  });
  const db = {
    doc: (path: string) => ({
      get: () => Promise.resolve(snap(path)),
      set: (data: Data, opts?: { mergeFields?: string[] }) => {
        const prev = store.get(path) ?? {};
        const next = opts?.mergeFields
          ? { ...prev, ...Object.fromEntries(opts.mergeFields.map((f) => [f, data[f]])) }
          : data;
        delete next.bookingsUpdatedAt;
        store.set(path, next);
        return Promise.resolve();
      },
    }),
    collection: (col: string) => query(col),
  } as unknown as Firestore;
  return { db, store, reads };
}

const FUNNEL: Record<string, DailyMetrics> = {
  '2026-11-10': { homeVisits: 30, serviceChosen: 20, confirmed: 4, serviceViews: { corte: 9 } },
  '2026-12-20': { homeVisits: 12, serviceChosen: 7, confirmed: 2, servicesBooked: { corte: 2 } },
  [TODAY]: { homeVisits: 5, serviceChosen: 3, confirmed: 1 },
};

/**
 * Base con las citas, barberos, servicios, el embudo y los agregados de los días cerrados
 * según `stored` (todos, ninguno o algunos).
 */
function seedDb(stored: (date: string) => boolean) {
  const seed: Record<string, Data> = {};
  for (const a of APPTS) seed[`appointments/${a.id}`] = { ...a };
  for (const b of BARBERS)
    seed[`barbers/${b.id}`] = { name: b.name, rating: b.rating, active: b.active };
  seed['services/corte'] = { name: 'Corte' };
  for (const [date, m] of Object.entries(FUNNEL)) seed[`metrics_daily/${date}`] = { ...m };
  const byDay = aggregateByDay(APPTS);
  for (let date = '2026-10-01'; date < TODAY; date = addDays(date, 1)) {
    if (!stored(date)) continue;
    const path = `metrics_daily/${date}`;
    seed[path] = { ...(seed[path] ?? {}), bookings: byDay.get(date) ?? emptyDay() };
  }
  return fakeDb(seed);
}

const SCENARIOS: [string, (d: string) => boolean][] = [
  ['todos los días cerrados con agregado', () => true],
  ['sin agregados (antes de la carga)', () => false],
  ['mezclados', (d) => Number(d.slice(8)) % 3 !== 0],
];

const INPUTS: SummaryInput[] = [
  { mode: 'day', anchor: TODAY, month: '2026-12' },
  { mode: 'week', anchor: TODAY, month: '2026-12' },
  { mode: 'month', anchor: TODAY, month: '2026-12' },
  { mode: 'month', anchor: '2026-11-15', month: '2026-11' },
  { mode: 'week', anchor: '2026-12-02', month: '2026-12' },
  { mode: 'day', anchor: '2026-12-21', month: '2026-11' },
  { mode: 'week', anchor: '2026-12-29', month: '2027-01' },
];

const inRangeOf = (r: DateRange) => APPTS.filter((a) => a.date >= r.from && a.date <= r.to);

// ── Tests ──────────────────────────────────────────────────────────────────

describe('aggregateDay (D1)', () => {
  it('totales de cobros, barberos, cancelaciones y pagos QR', () => {
    const day = aggregateDay([
      {
        date: 'd',
        status: 'completed',
        barberId: 'luis',
        barberName: 'Luis',
        price: 60,
        depositAmount: 10,
        depositStatus: 'paid',
        balancePaymentMethod: 'qr',
      },
      {
        date: 'd',
        status: 'completed',
        barberId: 'luis',
        barberName: 'Otro',
        price: 40,
        source: 'walk_in',
      },
      {
        date: 'd',
        status: 'cancelled',
        depositAmount: 10,
        cancellation: { reason: ' Viaje ', by: 'barber' },
      },
      {
        date: 'd',
        status: 'cancelled',
        depositAmount: 10,
        cancellation: { reason: 'x', released: true },
      },
      { date: 'd', status: 'cancelled', cancellation: { by: 'client' } },
      { date: 'd', status: 'no_show', depositAmount: 10 },
      { date: 'd', status: 'expired', depositAmount: 10 },
    ]);
    expect(day).toMatchObject({
      cuts: 2,
      income: 100,
      qr: 60,
      cash: 40,
      walkIns: 1,
      barbers: { luis: { cuts: 2, income: 100, name: 'Luis' } },
      cancelled: 2,
      noShows: 1,
      cancelledByBarber: 1,
      qrConfirmed: 3, // cobrada con adelanto, cancelada sin liberar y no-show
      qrUnpaid: 1,
      qrExpired: 1,
      valid: 5,
    });
    expect(day.reasons).toEqual([
      { reason: 'Sin motivo', count: 1 },
      { reason: 'Viaje', count: 1 },
    ]);
  });

  it('día sin citas', () => {
    expect(aggregateDay([])).toEqual(emptyDay());
  });
});

describe('bookingFieldsChanged (D4)', () => {
  const past = { date: '2026-12-20', status: 'confirmed', price: 50 };
  it('una cita pasada que cambia recalcula su día', () => {
    expect(bookingFieldsChanged(past, { ...past, status: 'completed' }, TODAY)).toEqual([
      '2026-12-20',
    ]);
  });
  it('cambio de fecha: los dos días si son pasados', () => {
    expect(bookingFieldsChanged(past, { ...past, date: '2026-12-21' }, TODAY)).toEqual([
      '2026-12-20',
      '2026-12-21',
    ]);
    expect(bookingFieldsChanged(past, { ...past, date: '2026-12-26' }, TODAY)).toEqual([
      '2026-12-20',
    ]);
  });
  it('citas de hoy o futuras y cambios irrelevantes no recalculan', () => {
    const today = { ...past, date: TODAY };
    expect(bookingFieldsChanged(today, { ...today, status: 'completed' }, TODAY)).toEqual([]);
    expect(bookingFieldsChanged(undefined, { ...past, date: '2026-12-30' }, TODAY)).toEqual([]);
    expect(bookingFieldsChanged(past, { ...past, clientPhone: '+591', rating: 5 }, TODAY)).toEqual(
      [],
    );
  });
  it('alta y borrado de una cita pasada', () => {
    expect(bookingFieldsChanged(undefined, past, TODAY)).toEqual(['2026-12-20']);
    expect(bookingFieldsChanged(past, undefined, TODAY)).toEqual(['2026-12-20']);
  });
});

describe('contiguous', () => {
  it('agrupa días seguidos', () => {
    expect(
      contiguous(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-31', '2027-01-01']),
    ).toEqual([
      { from: '2026-12-01', to: '2026-12-02' },
      { from: '2026-12-04', to: '2026-12-04' },
      { from: '2026-12-31', to: '2027-01-01' },
    ]);
  });
});

describe('loadBookingDays (D3)', () => {
  it('con agregados: solo lee en vivo las citas de hoy en adelante', async () => {
    const { db, reads } = seedDb(() => true);
    await loadBookingDays(db, '2026-11-01', '2026-12-31', TODAY);
    expect(reads.appointmentQueries).toEqual([`>=${TODAY} <=2026-12-31`]);
    expect(reads.appointmentDocs).toBe(APPTS.filter((a) => a.date >= TODAY).length);
  });

  it('período pasado con agregados: no lee citas', async () => {
    const { db, reads } = seedDb(() => true);
    await loadBookingDays(db, '2026-11-01', '2026-11-30', TODAY);
    expect(reads.appointmentQueries).toEqual([]);
  });

  it('días sin agregado: lee sus citas agrupando días seguidos', async () => {
    const { db, reads } = seedDb(
      (d) => d !== '2026-11-10' && d !== '2026-11-11' && d !== '2026-11-20',
    );
    await loadBookingDays(db, '2026-11-01', '2026-11-30', TODAY);
    expect(reads.appointmentQueries).toEqual(['>=2026-11-10 <=2026-11-11', '==2026-11-20']);
  });
});

describe.each(SCENARIOS)('mismas cifras que el cálculo anterior: %s', (_name, stored) => {
  it.each(INPUTS)('Caja $mode $anchor (calendario $month)', async (input) => {
    const { db } = seedDb(stored);
    const ranges: SummaryRanges = periodRanges(input);
    const expected = legacySummary(
      ranges,
      inRangeOf(ranges.query) as SummaryAppointment[],
      BARBERS,
    );
    expect(await getAdminSummary(db, input, now)).toEqual(expected);
  });

  it.each(INPUTS)('Conversión $mode $anchor', async (input) => {
    const { db } = seedDb(stored);
    const { period } = periodRanges(input);
    const metrics = Object.entries(FUNNEL)
      .filter(([d]) => d >= period.from && d <= period.to)
      .map(([, m]) => m);
    const expected = legacyConversion(period, metrics, inRangeOf(period), { corte: 'Corte' });
    expect(await getAdminConversion(db, input, now)).toEqual(expected);
  });

  it('Barberos: cortes e ingresos del mes', async () => {
    const { db } = seedDb(stored);
    const list = await listAdminBarbers(
      db,
      { getUsers: () => Promise.resolve({ users: [] }) } as never,
      now,
    );
    for (const b of BARBERS) {
      const done = APPTS.filter(
        (a) => a.barberId === b.id && a.status === 'completed' && a.date.startsWith('2026-12'),
      );
      const row = list.find((r) => r.id === b.id)!;
      expect(row.monthCuts).toBe(done.length);
      expect(row.monthIncome).toBe(
        Math.round(done.reduce((n, a) => n + (a.price ?? 0), 0) * 100) / 100,
      );
    }
  });
});

describe('rebuildBookingDay y closeRecentDays (D4)', () => {
  it('escribe solo `bookings` y conserva los contadores del embudo', async () => {
    const { db, store } = seedDb(() => false);
    const day = '2026-12-20';
    const bookings = await rebuildBookingDay(db, day);
    expect(bookings).toEqual(aggregateByDay(APPTS).get(day));
    expect(store.get(`metrics_daily/${day}`)).toMatchObject({
      homeVisits: 12,
      confirmed: 2,
      bookings,
    });
  });

  it('el cierre nocturno rehace ayer y los 7 días anteriores', async () => {
    const { db, store } = seedDb(() => false);
    const days = await closeRecentDays(db, TODAY);
    expect(days).toEqual(Array.from({ length: 8 }, (_, i) => addDays(TODAY, -(i + 1))));
    const byDay = aggregateByDay(APPTS);
    for (const d of days) {
      expect(store.get(`metrics_daily/${d}`)?.bookings).toEqual(byDay.get(d) ?? emptyDay());
    }
  });
});
