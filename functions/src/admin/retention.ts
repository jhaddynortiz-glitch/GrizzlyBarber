/**
 * Retención de clientes de Resumen · Demanda (resumen-demanda D3; demanda-sin-leer-historial).
 *
 * `buildRetention` es el cálculo original sobre todas las visitas. Se conserva como referencia
 * (test de comparación) y como respaldo si falta una foto diaria. El cálculo normal usa cinco
 * totales (D1): `total(R)`, `total(from − 1)`, `active(R)`, `span(R)` y `gaps(R)`, que salen de
 * agregados sobre `adminClients` (período hasta hoy, D3) o de las fotos `retention_daily`
 * (período pasado, D4). Las funciones de este archivo, salvo las `async`, son puras.
 */
import { AggregateField, FieldValue, type Firestore, type Query } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { addDays } from '../booking/time.js';
import type { DateRange } from './summary.js';

export const RETURN_DAYS = 45;
export const RETENTION_DAILY = 'retention_daily';
/** Días que rehace el trabajo nocturno: ayer y los 7 anteriores (D4). */
export const SNAPSHOT_DAYS = 8;

export interface Retention {
  total: number;
  recurring: number;
  lapsed: number;
  newClients: number;
  /** Días promedio entre visitas; `null` si nadie tiene dos. */
  frequencyDays: number | null;
  /** Clientes a un sello del premio (hoy). */
  almostReward: number;
  cutsRequired: number;
}

const dayNumber = (date: string) =>
  Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86_400_000;

/** Cálculo original sobre todas las visitas (`completed` con cliente). */
export function buildRetention(
  visits: { clientId?: string; date: string }[],
  period: DateRange,
  reference: string,
  almostReward: number,
  cutsRequired: number,
): Retention {
  const byClient = new Map<string, string[]>();
  for (const v of visits) {
    if (!v.clientId || v.date > reference) continue;
    byClient.set(v.clientId, [...(byClient.get(v.clientId) ?? []), v.date]);
  }
  let recurring = 0;
  let lapsed = 0;
  let newClients = 0;
  const gaps: number[] = [];
  for (const list of byClient.values()) {
    const dates = [...new Set(list)].sort();
    for (let i = 1; i < dates.length; i++) gaps.push(dayNumber(dates[i]) - dayNumber(dates[i - 1]));
    if (dates[0] >= period.from) newClients++;
    else if (dayNumber(reference) - dayNumber(dates.at(-1)!) < RETURN_DAYS) recurring++;
    else lapsed++;
  }
  return {
    total: byClient.size,
    recurring,
    lapsed,
    newClients,
    frequencyDays: gaps.length ? Math.round(gaps.reduce((n, g) => n + g, 0) / gaps.length) : null,
    almostReward,
    cutsRequired,
  };
}

// ── Totales (D1) ───────────────────────────────────────────────────────────

/** Foto de un día: totales al cierre, sin datos personales. */
export interface RetentionTotals {
  /** Clientes con alguna visita. */
  total: number;
  /** Clientes con su última visita a menos de 45 días. */
  active: number;
  /** Suma de días entre la primera y la última visita de cada cliente. */
  span: number;
  /** Cantidad de intervalos entre visitas (Σ días con visita − 1). */
  gaps: number;
}

export const ZERO_TOTALS: RetentionTotals = { total: 0, active: 0, span: 0, gaps: 0 };

/** Primer día de la ventana de "activo" para la referencia `day`. */
export const activeFrom = (day: string) => addDays(day, -(RETURN_DAYS - 1));

/** Retención a partir de los totales en la referencia y del total antes del período (D1). */
export function retentionFromTotals(
  atReference: RetentionTotals,
  totalBeforePeriod: number,
  almostReward: number,
  cutsRequired: number,
): Retention {
  const newClients = atReference.total - totalBeforePeriod;
  return {
    total: atReference.total,
    recurring: atReference.active - newClients,
    lapsed: atReference.total - atReference.active,
    newClients,
    frequencyDays: atReference.gaps > 0 ? Math.round(atReference.span / atReference.gaps) : null,
    almostReward,
    cutsRequired,
  };
}

// ── Campos de visitas de `adminClients` (D2) ───────────────────────────────

export interface VisitFields {
  /** "YYYY-MM-DD" de la primera visita; "" si no tiene. */
  firstVisit: string;
  visitDays: number;
  visitSpan: number;
  /** Fechas de visita distintas, ordenadas. */
  visitDates: string[];
}

export function visitFields(appointments: { status: string; date: string }[]): VisitFields {
  const visitDates = [
    ...new Set(appointments.filter((a) => a.status === 'completed' && a.date).map((a) => a.date)),
  ].sort();
  const first = visitDates[0] ?? '';
  const last = visitDates.at(-1) ?? '';
  return {
    firstVisit: first,
    visitDays: visitDates.length,
    visitSpan: first ? dayNumber(last) - dayNumber(first) : 0,
    visitDates,
  };
}

/** Lo que aporta un cliente (sus fechas de visita ordenadas) al cierre de `day`. */
function contribution(dates: string[], day: string) {
  let n = 0;
  while (n < dates.length && dates[n] <= day) n++;
  if (n === 0) return null;
  const last = dates[n - 1];
  return {
    active: last >= activeFrom(day),
    span: dayNumber(last) - dayNumber(dates[0]),
    gaps: n - 1,
  };
}

/** Totales al cierre de `day` desde las fechas de visita de cada cliente. */
export function totalsAsOf(clients: string[][], day: string): RetentionTotals {
  const t = { ...ZERO_TOTALS };
  for (const dates of clients) {
    const c = contribution(dates, day);
    if (!c) continue;
    t.total += 1;
    if (c.active) t.active += 1;
    t.span += c.span;
    t.gaps += c.gaps;
  }
  return t;
}

/** Fotos de todos los días de `from` a `to` (script de carga, D5). */
export function snapshotsFromVisits(
  clients: string[][],
  from: string,
  to: string,
): Map<string, RetentionTotals> {
  const sorted = clients.map((d) => [...new Set(d)].sort());
  const out = new Map<string, RetentionTotals>();
  for (let day = from; day <= to; day = addDays(day, 1)) out.set(day, totalsAsOf(sorted, day));
  return out;
}

/** Agregados actuales de `adminClients` que usa el trabajo nocturno para un día `D`. */
export interface CurrentAggregates {
  /** `count()` con `firstVisit` en ("", D]. Exacto: la primera visita es un dato histórico. */
  totalAsOfDay: number;
  /** `count()` con `lastVisit ≥ D − 44` (estado de hoy). */
  activeNow: number;
  /** `sum(visitSpan)` y `sum(visitDays)` y `count()` de las filas con visita (estado de hoy). */
  spanNow: number;
  daysNow: number;
  withVisitNow: number;
}

/**
 * Foto de un día `D` reciente: los agregados de hoy corregidos con las fechas de los clientes
 * que tuvieron visitas después de `D` (`recent`, D4). Los demás aportan hoy lo mismo que en `D`.
 */
export function correctedSnapshot(
  day: string,
  now: CurrentAggregates,
  recent: string[][],
): RetentionTotals {
  let span = now.spanNow;
  let gaps = now.daysNow - now.withVisitNow;
  let active = now.activeNow;
  const windowStart = activeFrom(day);
  for (const dates of recent) {
    const today = contribution(dates, '9999-12-31');
    const then = contribution(dates, day);
    if (!today) continue;
    span -= today.span - (then?.span ?? 0);
    gaps -= today.gaps - (then?.gaps ?? 0);
    const lastNow = dates.at(-1)!;
    if (lastNow >= windowStart && !then?.active) active -= 1;
  }
  return { total: now.totalAsOfDay, active, span, gaps };
}

// ── Lectura y escritura ────────────────────────────────────────────────────

const count = async (q: Query) => (await q.count().get()).data().count;

const withVisit = (db: Firestore) => db.collection('adminClients').where('firstVisit', '>', '');

async function sums(db: Firestore) {
  const snap = await withVisit(db)
    .aggregate({
      span: AggregateField.sum('visitSpan'),
      days: AggregateField.sum('visitDays'),
      rows: AggregateField.count(),
    })
    .get();
  const d = snap.data();
  return { span: d.span ?? 0, days: d.days ?? 0, rows: d.rows };
}

const totalUpTo = (db: Firestore, day: string) =>
  count(withVisit(db).where('firstVisit', '<=', day));

/** Período que llega hasta hoy: todo con agregados sobre `adminClients` (D3). */
async function liveTotals(db: Firestore, from: string, reference: string) {
  const [total, before, active, s] = await Promise.all([
    totalUpTo(db, reference),
    totalUpTo(db, addDays(from, -1)),
    count(
      db
        .collection('adminClients')
        .where('lastVisit', '>=', activeFrom(reference))
        .where('lastVisit', '<=', reference),
    ),
    sums(db),
  ]);
  return { atReference: { total, active, span: s.span, gaps: s.days - s.rows }, before };
}

const asTotals = (d: Record<string, unknown> | undefined): RetentionTotals => ({
  total: Number(d?.total) || 0,
  active: Number(d?.active) || 0,
  span: Number(d?.span) || 0,
  gaps: Number(d?.gaps) || 0,
});

/** Período pasado: dos fotos (D4). `null` si falta alguna posterior a `since`. */
async function snapshotTotals(db: Firestore, from: string, reference: string) {
  const dayBefore = addDays(from, -1);
  const [ref, prev] = await Promise.all([
    db.doc(`${RETENTION_DAILY}/${reference}`).get(),
    db.doc(`${RETENTION_DAILY}/${dayBefore}`).get(),
  ]);
  let since: string | null = null;
  if (!ref.exists || !prev.exists) {
    const meta = await db.doc(`${RETENTION_DAILY}/meta`).get();
    since = meta.exists ? String(meta.get('since') ?? '') || null : null;
    if (!since) return null;
  }
  const read = (snap: typeof ref, day: string): RetentionTotals | null => {
    if (snap.exists) return asTotals(snap.data());
    return since && day < since ? ZERO_TOTALS : null;
  };
  const atReference = read(ref, reference);
  const before = read(prev, dayBefore);
  if (!atReference || !before) return null;
  return { atReference, before: before.total };
}

/**
 * Retención de `getAdminDemand` sin leer el historial. `period` es el período contado (o el
 * elegido si empieza después de hoy) y `reference` su último día contado (o hoy).
 */
export async function getRetention(
  db: Firestore,
  period: DateRange,
  reference: string,
  today: string,
  almostReward: number,
  cutsRequired: number,
): Promise<Retention> {
  const totals =
    reference >= today
      ? await liveTotals(db, period.from, reference)
      : await snapshotTotals(db, period.from, reference);
  if (totals)
    return retentionFromTotals(totals.atReference, totals.before, almostReward, cutsRequired);

  logger.warn('Falta una foto de retention_daily: se calcula sobre todas las citas completadas', {
    from: period.from,
    reference,
  });
  const completed = await db.collection('appointments').where('status', '==', 'completed').get();
  return buildRetention(
    completed.docs.map((d) => ({
      clientId: d.get('clientId') as string | undefined,
      date: String(d.get('date')),
    })),
    period,
    reference,
    almostReward,
    cutsRequired,
  );
}

/**
 * Trabajo nocturno (D4): escribe la foto de ayer y rehace las de los 7 días anteriores, con los
 * agregados de hoy corregidos por los clientes que tuvieron visitas en esos días.
 */
export async function writeRecentSnapshots(db: Firestore, today: string): Promise<string[]> {
  const days = Array.from({ length: SNAPSHOT_DAYS }, (_, i) => addDays(today, -(i + 1)));
  const oldest = days.at(-1)!;
  const [s, recentSnap] = await Promise.all([
    sums(db),
    db.collection('adminClients').where('lastVisit', '>', oldest).get(),
  ]);
  const recent = recentSnap.docs.map((d) => {
    const dates = d.get('visitDates') as unknown;
    return Array.isArray(dates) ? (dates as string[]) : [];
  });
  for (const day of days) {
    const [totalAsOfDay, activeNow] = await Promise.all([
      totalUpTo(db, day),
      count(db.collection('adminClients').where('lastVisit', '>=', activeFrom(day))),
    ]);
    const snapshot = correctedSnapshot(
      day,
      { totalAsOfDay, activeNow, spanNow: s.span, daysNow: s.days, withVisitNow: s.rows },
      recent,
    );
    await db
      .doc(`${RETENTION_DAILY}/${day}`)
      .set({ ...snapshot, updatedAt: FieldValue.serverTimestamp() });
  }
  return days;
}
