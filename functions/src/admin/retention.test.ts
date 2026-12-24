import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase-functions', () => ({ logger: { warn: vi.fn(), info: vi.fn() } }));

const {
  RETENTION_DAILY,
  buildRetention,
  correctedSnapshot,
  getRetention,
  retentionFromTotals,
  snapshotsFromVisits,
  totalsAsOf,
  visitFields,
  writeRecentSnapshots,
} = await import('./retention.js');
const { addDays } = await import('../booking/time.js');

const TODAY = '2026-12-24';

// ── Datos: visitas variadas ────────────────────────────────────────────────

/** Fechas de visita (citas completadas) por cliente. */
const VISITS: Record<string, string[]> = {
  ana: ['2026-09-01', '2026-10-15', '2026-12-20'], // recurrente
  beto: ['2026-08-01', '2026-08-20'], // sin volver
  caro: ['2026-12-10'], // nueva en diciembre
  dani: ['2026-12-23', '2026-12-23', '2026-12-24'], // dos citas el mismo día
  eva: ['2026-11-01', '2026-12-18', '2026-12-22'], // visitas en la última semana
  fede: ['2026-06-10', '2026-11-09'], // recurrente al borde de los 45 días
  gabi: ['2026-12-16'], // nueva, visita dentro de los 8 días del trabajo nocturno
  hugo: ['2026-07-01', '2026-07-02', '2026-07-03'],
};
const visitsList = Object.entries(VISITS).flatMap(([clientId, dates]) =>
  dates.map((date) => ({ clientId, date })),
);
// Un walk-in sin cliente no cuenta.
visitsList.push({ clientId: '', date: '2026-12-20' });
/** Fechas distintas y ordenadas por cliente, como `visitDates` de `adminClients`. */
const clients = Object.values(VISITS).map((d) => [...new Set(d)].sort());

const range = (from: string, to: string) => ({ from, to });
/** Períodos de día, semana y mes, pasados y hasta hoy. */
const PERIODS = [
  range('2026-12-24', '2026-12-24'),
  range('2026-12-22', '2026-12-24'),
  range('2026-12-01', '2026-12-24'),
  range('2026-12-20', '2026-12-20'),
  range('2026-12-14', '2026-12-20'),
  range('2026-11-01', '2026-11-30'),
  range('2026-08-01', '2026-08-31'),
  range('2026-07-01', '2026-07-07'),
  range('2026-12-16', '2026-12-16'),
];

/** Fila de `adminClients` con lo que usa la retención. */
const row = (dates: string[]) => {
  const v = visitFields(dates.map((date) => ({ status: 'completed', date })));
  return { ...v, lastVisit: v.visitDates.at(-1) ?? '' };
};

// ── Firestore en memoria con rangos, conteos y sumas ───────────────────────

type Data = Record<string, unknown>;
type Filter = [string, string, unknown];

function fakeDb(seed: Record<string, Data>) {
  const store = new Map(Object.entries(seed));
  const stats = { docReads: 0, aggregates: 0, collectionsRead: new Set<string>() };
  const snap = (path: string) => {
    const data = store.get(path);
    return {
      id: path.split('/').pop()!,
      exists: data !== undefined,
      data: () => data,
      get: (f: string) => data?.[f],
    };
  };
  const match = (d: Data, [f, op, v]: Filter) => {
    const x = d[f] as string;
    if (x === undefined) return false;
    if (op === '==') return x === v;
    if (op === '>') return x > (v as string);
    if (op === '>=') return x >= (v as string);
    if (op === '<=') return x <= (v as string);
    throw new Error(`op ${op}`);
  };
  const query = (col: string, filters: Filter[] = []) => {
    const run = () =>
      [...store.keys()]
        .filter((p) => p.startsWith(`${col}/`) && p.split('/').length === 2)
        .filter((p) => filters.every((f) => match(store.get(p)!, f)));
    return {
      where: (f: string, op: string, v: unknown) => query(col, [...filters, [f, op, v]]),
      count: () => ({
        get: () => {
          stats.aggregates += 1;
          return Promise.resolve({ data: () => ({ count: run().length }) });
        },
      }),
      aggregate: (spec: Record<string, { aggregateType: string; _field?: string }>) => ({
        get: () => {
          stats.aggregates += 1;
          const paths = run();
          const out: Record<string, number> = {};
          for (const [k, a] of Object.entries(spec)) {
            out[k] =
              a.aggregateType === 'count'
                ? paths.length
                : paths.reduce((n, p) => n + Number(store.get(p)![a._field!] ?? 0), 0);
          }
          return Promise.resolve({ data: () => out });
        },
      }),
      get: () => {
        const docs = run().map(snap);
        stats.docReads += docs.length;
        stats.collectionsRead.add(col);
        return Promise.resolve({ docs, size: docs.length });
      },
    };
  };
  const db = {
    doc: (path: string) => ({
      get: () => {
        stats.docReads += 1;
        stats.collectionsRead.add(path.split('/')[0]);
        return Promise.resolve(snap(path));
      },
      set: (data: Data) => {
        const clean = { ...data };
        delete clean.updatedAt;
        store.set(path, clean);
        return Promise.resolve();
      },
    }),
    collection: (col: string) => query(col),
  } as unknown as Firestore;
  return { db, store, stats };
}

/** Base con `adminClients`, las citas completadas y, opcionalmente, las fotos. */
function seedDb(snapshots?: { from: string; to: string }) {
  const seed: Record<string, Data> = {};
  for (const [uid, dates] of Object.entries(VISITS)) seed[`adminClients/${uid}`] = row(dates);
  seed['adminClients/sinVisitas'] = row([]);
  visitsList.forEach((v, i) => {
    seed[`appointments/c${i}`] = { status: 'completed', clientId: v.clientId, date: v.date };
  });
  if (snapshots) {
    for (const [day, t] of snapshotsFromVisits(clients, snapshots.from, snapshots.to)) {
      seed[`${RETENTION_DAILY}/${day}`] = { ...t };
    }
    seed[`${RETENTION_DAILY}/meta`] = { since: snapshots.from };
  }
  return fakeDb(seed);
}

const reference = (p: { to: string }) => (p.to < TODAY ? p.to : TODAY);
const expected = (p: { from: string; to: string }) =>
  buildRetention(visitsList, p, reference(p), 3, 6);

// ── Tests ──────────────────────────────────────────────────────────────────

describe('visitFields (D2)', () => {
  it('fechas distintas de las citas completadas', () => {
    const v = visitFields([
      { status: 'completed', date: '2026-12-05' },
      { status: 'completed', date: '2026-12-01' },
      { status: 'completed', date: '2026-12-05' },
      { status: 'cancelled', date: '2026-12-10' },
    ]);
    expect(v).toEqual({
      firstVisit: '2026-12-01',
      visitDays: 2,
      visitSpan: 4,
      visitDates: ['2026-12-01', '2026-12-05'],
    });
  });

  it('sin visitas', () => {
    expect(visitFields([])).toEqual({ firstVisit: '', visitDays: 0, visitSpan: 0, visitDates: [] });
  });
});

describe('comparación con el cálculo sobre todas las citas (D1)', () => {
  it.each(PERIODS)('totales puros = buildRetention para $from…$to', (p) => {
    const ref = reference(p);
    const got = retentionFromTotals(
      totalsAsOf(clients, ref),
      totalsAsOf(clients, addDays(p.from, -1)).total,
      3,
      6,
    );
    expect(got).toEqual(expected(p));
  });

  it('frecuencia null si nadie volvió', () => {
    const r = retentionFromTotals({ total: 2, active: 2, span: 0, gaps: 0 }, 0, 0, 6);
    expect(r.frequencyDays).toBeNull();
  });
});

describe('correctedSnapshot (D4)', () => {
  it('los agregados de hoy corregidos = la foto real de cada uno de los últimos 8 días', () => {
    const rows = Object.values(VISITS).map(row);
    const withVisit = rows.filter((r) => r.firstVisit);
    for (let i = 1; i <= 8; i++) {
      const day = addDays(TODAY, -i);
      const recent = rows.filter((r) => r.lastVisit > addDays(TODAY, -8)).map((r) => r.visitDates);
      const got = correctedSnapshot(
        day,
        {
          totalAsOfDay: withVisit.filter((r) => r.firstVisit <= day).length,
          activeNow: rows.filter((r) => r.lastVisit && r.lastVisit >= addDays(day, -44)).length,
          spanNow: withVisit.reduce((n, r) => n + r.visitSpan, 0),
          daysNow: withVisit.reduce((n, r) => n + r.visitDays, 0),
          withVisitNow: withVisit.length,
        },
        recent,
      );
      expect(got).toEqual(totalsAsOf(clients, day));
    }
  });
});

describe('getRetention', () => {
  it.each(PERIODS)('$from…$to: mismos números que el cálculo de siempre', async (p) => {
    const { db } = seedDb({ from: '2026-06-01', to: addDays(TODAY, -1) });
    const ref = reference(p);
    expect(await getRetention(db, p, ref, TODAY, 3, 6)).toEqual(expected(p));
  });

  it('hasta hoy: solo agregados, sin leer documentos', async () => {
    const { db, stats } = seedDb();
    await getRetention(db, range('2026-12-01', TODAY), TODAY, TODAY, 3, 6);
    expect(stats.docReads).toBe(0);
    expect(stats.aggregates).toBe(4);
  });

  it('período pasado: dos fotos, sin leer appointments ni adminClients', async () => {
    const { db, stats } = seedDb({ from: '2026-06-01', to: addDays(TODAY, -1) });
    await getRetention(db, range('2026-11-01', '2026-11-30'), '2026-11-30', TODAY, 3, 6);
    expect(stats.docReads).toBe(2);
    expect([...stats.collectionsRead]).toEqual([RETENTION_DAILY]);
  });

  it('antes de la primera foto (primera visita) los totales son 0', async () => {
    const { db } = seedDb({ from: '2026-06-10', to: addDays(TODAY, -1) });
    const p = range('2026-06-01', '2026-06-30');
    expect(await getRetention(db, p, p.to, TODAY, 3, 6)).toEqual(expected(p));
  });

  it('falta una foto: usa el cálculo de siempre y avisa', async () => {
    const { db, store, stats } = seedDb({ from: '2026-06-01', to: addDays(TODAY, -1) });
    store.delete(`${RETENTION_DAILY}/2026-11-30`);
    const p = range('2026-11-01', '2026-11-30');
    expect(await getRetention(db, p, p.to, TODAY, 3, 6)).toEqual(expected(p));
    expect(stats.collectionsRead.has('appointments')).toBe(true);
  });

  it('sin fotos ni meta (antes de la carga): cálculo de siempre', async () => {
    const { db } = seedDb();
    const p = range('2026-11-01', '2026-11-30');
    expect(await getRetention(db, p, p.to, TODAY, 3, 6)).toEqual(expected(p));
  });

  it('período que empieza después de hoy: sin nuevos, referencia hoy', async () => {
    const { db } = seedDb();
    const p = range('2026-12-28', '2027-01-03');
    expect(await getRetention(db, p, TODAY, TODAY, 3, 6)).toEqual(
      buildRetention(visitsList, p, TODAY, 3, 6),
    );
  });
});

describe('writeRecentSnapshots (trabajo nocturno)', () => {
  it('escribe ayer y los 7 días anteriores con los totales reales', async () => {
    const { db, store } = seedDb();
    const days = await writeRecentSnapshots(db, TODAY);
    expect(days).toHaveLength(8);
    expect(days[0]).toBe('2026-12-23');
    for (const day of days) {
      expect(store.get(`${RETENTION_DAILY}/${day}`)).toEqual(totalsAsOf(clients, day));
    }
  });

  it('rehace una foto vieja que quedó mal (corte completado con atraso)', async () => {
    const { db, store } = seedDb({ from: '2026-06-01', to: addDays(TODAY, -1) });
    store.set(`${RETENTION_DAILY}/2026-12-20`, { total: 0, active: 0, span: 0, gaps: 0 });
    await writeRecentSnapshots(db, TODAY);
    expect(store.get(`${RETENTION_DAILY}/2026-12-20`)).toEqual(totalsAsOf(clients, '2026-12-20'));
  });
});
