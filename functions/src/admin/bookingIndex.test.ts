import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  bookingRowChanged,
  bookingSearchKeys,
  buildBookingRow,
  listAdminBookings,
  normalizeBookingQuery,
  rebuildBookingRow,
} from './bookingIndex.js';
import { PAGE_SIZE, type AdminBookingsInput } from './bookings.js';

// ── Firestore en memoria con consultas, orden, cursor, límite y conteos ─────

type Data = Record<string, unknown>;
type Filter = [string, string, unknown];
type Order = [string, 'asc' | 'desc'];

function fakeDb(seed: Record<string, Data>) {
  const store = new Map(Object.entries(seed));
  const stats = { docReads: 0, countQueries: 0, writes: 0, collectionsRead: new Set<string>() };

  const snap = (path: string) => {
    const data = store.get(path);
    return {
      id: path.split('/').pop()!,
      ref: { path },
      exists: data !== undefined,
      data: () => data,
    };
  };
  const match = (d: Data, [f, op, v]: Filter) => {
    const x = d[f];
    if (op === '==') return x === v;
    if (op === 'array-contains') return Array.isArray(x) && x.includes(v);
    throw new Error(`op ${op}`);
  };
  const query = (
    col: string,
    filters: Filter[] = [],
    orders: Order[] = [],
    after: string | null = null,
    max = Infinity,
  ) => {
    const run = () => {
      let paths = [...store.keys()]
        .filter((p) => p.startsWith(`${col}/`) && p.split('/').length === 2)
        .filter((p) => filters.every((f) => match(store.get(p)!, f)));
      paths.sort((a, b) => {
        for (const [f, dir] of orders) {
          const x = store.get(a)![f] as string;
          const y = store.get(b)![f] as string;
          if (x !== y) return (x < y ? -1 : 1) * (dir === 'desc' ? -1 : 1);
        }
        return a < b ? -1 : a > b ? 1 : 0;
      });
      if (after) paths = paths.slice(paths.indexOf(after) + 1);
      return paths.slice(0, max);
    };
    return {
      where: (f: string, op: string, v: unknown) =>
        query(col, [...filters, [f, op, v]], orders, after, max),
      orderBy: (f: string, dir: 'asc' | 'desc' = 'asc') =>
        query(col, filters, [...orders, [f, dir]], after, max),
      startAfter: (s: { ref: { path: string } }) => query(col, filters, orders, s.ref.path, max),
      limit: (n: number) => query(col, filters, orders, after, n),
      count: () => ({
        get: () => {
          stats.countQueries += 1;
          return Promise.resolve({ data: () => ({ count: run().length }) });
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
      path,
      get: () => {
        stats.docReads += 1;
        stats.collectionsRead.add(path.split('/')[0]);
        return Promise.resolve(snap(path));
      },
      set: (data: Data) => {
        stats.writes += 1;
        store.set(
          path,
          Object.fromEntries(Object.entries(data).filter(([k]) => k !== 'updatedAt')),
        );
        return Promise.resolve();
      },
      delete: () => {
        stats.writes += 1;
        store.delete(path);
        return Promise.resolve();
      },
    }),
    collection: (col: string) => query(col),
  } as unknown as Firestore;
  return { db, store, stats };
}

const appt = (over: Data = {}): Data => ({
  code: '#GB-K7P2Q',
  date: '2026-12-20',
  startTime: '10:00',
  serviceName: 'Corte clásico',
  price: 50,
  depositAmount: 10,
  depositStatus: 'paid',
  status: 'confirmed',
  clientName: 'Carlos Méndez',
  barberName: 'Luis Peña',
  ...over,
});

const input = (over: Partial<AdminBookingsInput> = {}): AdminBookingsInput => ({
  query: '',
  filter: 'all',
  cursor: '',
  ...over,
});

/** Índice con las filas de estas citas (como lo dejaría el disparador). */
function indexOf(appointments: Record<string, Data>) {
  const seed: Record<string, Data> = {};
  for (const [id, data] of Object.entries(appointments)) {
    const row = buildBookingRow(id, data);
    if (row) seed[`adminBookings/${id}`] = row;
  }
  return fakeDb(seed);
}

describe('bookingSearchKeys / normalizeBookingQuery', () => {
  const keys = bookingSearchKeys({
    clientName: 'Carlos Méndez',
    barberName: 'Luis Peña',
    code: '#GB-K7P2Q',
  });
  const finds = (q: string) => keys.includes(normalizeBookingQuery(q));

  it.each(['carlos', 'Car', 'MÉNDEZ', 'mendez', 'carlos me', 'luis peña', 'pena', 'Luis'])(
    'encuentra por inicio de palabra "%s"',
    (q) => expect(finds(q)).toBe(true),
  );
  it.each(['#GB-K7P2Q', 'gb-k7p2q', 'GB-K7', 'K7P2Q', 'k7p', '#gb'])(
    'encuentra por el comienzo del código "%s"',
    (q) => expect(finds(q)).toBe(true),
  );
  it.each(['ende', 'arlos', 'p2q', 'ana'])('no encuentra en medio de una palabra "%s"', (q) => {
    expect(finds(q)).toBe(false);
  });

  it('sin código ni claves vacías; recorta a 30 caracteres', () => {
    const k = bookingSearchKeys({ clientName: 'A'.repeat(40), barberName: '', code: null });
    expect(k).not.toContain('');
    expect(Math.max(...k.map((x) => x.length))).toBe(30);
    expect(normalizeBookingQuery('  Ánà   Pérez ')).toBe('ana perez');
    expect(normalizeBookingQuery('x'.repeat(40))).toHaveLength(30);
  });
});

describe('buildBookingRow', () => {
  it('fila de la tarjeta con incidencia y claves, sin id', () => {
    const row = buildBookingRow('a1', appt({ status: 'payment_review' }))!;
    expect(row).not.toHaveProperty('id');
    expect(row.incident).toBe(true);
    expect(row.clientName).toBe('Carlos Méndez');
    expect(row.searchKeys).toContain('carlos');
  });

  it('null si no se lista o no existe', () => {
    expect(buildBookingRow('a1', appt({ status: 'awaiting_payment' }))).toBeNull();
    expect(buildBookingRow('a1', appt({ status: 'expired' }))).toBeNull();
    expect(buildBookingRow('a1', undefined)).toBeNull();
  });

  it('vencida con adelanto por devolver sí se lista y es incidencia', () => {
    const row = buildBookingRow('a1', appt({ status: 'expired', depositStatus: 'refund_pending' }));
    expect(row?.incident).toBe(true);
  });
});

describe('bookingRowChanged', () => {
  it('solo si cambia lo que muestra la fila', () => {
    expect(bookingRowChanged('a', appt(), appt({ status: 'completed' }))).toBe(true);
    expect(bookingRowChanged('a', undefined, appt())).toBe(true);
    expect(bookingRowChanged('a', appt(), undefined)).toBe(true);
    expect(bookingRowChanged('a', appt(), appt({ clientPhone: '+591', holdUntil: 1 }))).toBe(false);
    // Una reserva en espera de pago que sigue sin listarse no escribe.
    expect(
      bookingRowChanged(
        'a',
        appt({ status: 'awaiting_payment' }),
        appt({ status: 'awaiting_payment', price: 60 }),
      ),
    ).toBe(false);
  });
});

describe('rebuildBookingRow', () => {
  it('crea, reemplaza y borra según la cita actual', async () => {
    const { db, store } = fakeDb({ 'appointments/a1': appt() });
    expect(await rebuildBookingRow(db, 'a1')).toBe('written');
    expect(store.get('adminBookings/a1')?.status).toBe('confirmed');

    store.set('appointments/a1', appt({ status: 'completed' }));
    await rebuildBookingRow(db, 'a1');
    expect(store.get('adminBookings/a1')?.status).toBe('completed');

    store.set('appointments/a1', appt({ status: 'expired' }));
    expect(await rebuildBookingRow(db, 'a1')).toBe('deleted');
    expect(store.has('adminBookings/a1')).toBe(false);
  });

  it('cita borrada → borra la fila; repetir el evento deja lo mismo', async () => {
    const { db, store } = fakeDb({ 'adminBookings/a1': { status: 'confirmed' } });
    await rebuildBookingRow(db, 'a1');
    await rebuildBookingRow(db, 'a1');
    expect(store.has('adminBookings/a1')).toBe(false);
  });

  it('un evento viejo que llega tarde escribe el estado actual', async () => {
    const { db, store } = fakeDb({ 'appointments/a1': appt({ status: 'cancelled' }) });
    await rebuildBookingRow(db, 'a1'); // evento de cuando estaba "confirmed"
    expect(store.get('adminBookings/a1')?.status).toBe('cancelled');
  });
});

describe('listAdminBookings', () => {
  const sample = {
    old: appt({ date: '2026-12-01', status: 'completed' }),
    review: appt({ date: '2026-12-20', startTime: '09:00', status: 'payment_review' }),
    refund: appt({
      date: '2026-12-18',
      status: 'cancelled',
      depositStatus: 'refund_pending',
      clientName: 'Ana Rojas',
    }),
    cancel: appt({ date: '2026-12-19', status: 'cancelled', depositStatus: 'forfeited' }),
    noshow: appt({ date: '2026-12-17', status: 'no_show' }),
    late: appt({ date: '2026-12-20', startTime: '16:00' }),
    hold: appt({ date: '2026-12-22', status: 'awaiting_payment' }),
  };
  const ids = async (over: Partial<AdminBookingsInput>) =>
    (await listAdminBookings(indexOf(sample).db, input(over))).items.map((r) => r.id);

  it('Todas: listables, de la más reciente a la más antigua', async () => {
    expect(await ids({})).toEqual(['late', 'review', 'cancel', 'refund', 'noshow', 'old']);
  });

  it('cada filtro', async () => {
    expect(await ids({ filter: 'incidents' })).toEqual(['review', 'refund']);
    expect(await ids({ filter: 'cancelled' })).toEqual(['cancel', 'refund']);
    expect(await ids({ filter: 'no_show' })).toEqual(['noshow']);
  });

  it('búsqueda combinada con el filtro y conteos de todas las incidencias', async () => {
    const page = await listAdminBookings(
      indexOf(sample).db,
      input({ filter: 'incidents', query: 'ROJ' }),
    );
    expect(page.items.map((r) => r.id)).toEqual(['refund']);
    expect(page.counts).toEqual({ paymentReview: 1, refundPending: 1 });
    expect(await ids({ filter: 'cancelled', query: 'luis' })).toEqual(['cancel', 'refund']);
    expect(await ids({ query: 'K7P' })).toHaveLength(6);
  });

  it('devuelve la fila de la tarjeta, sin los campos del índice', async () => {
    const [item] = (await listAdminBookings(indexOf(sample).db, input({ filter: 'no_show' })))
      .items;
    expect(item).toMatchObject({ id: 'noshow', status: 'no_show', clientName: 'Carlos Méndez' });
    expect(item).not.toHaveProperty('searchKeys');
    expect(item).not.toHaveProperty('incident');
  });

  it('pagina con cursor sin repetir y lee como máximo 21 + 1 documentos', async () => {
    const lots: Record<string, Data> = {};
    for (let i = 0; i < PAGE_SIZE + 5; i++) {
      lots[`a${String(i).padStart(2, '0')}`] = appt({ date: '2026-12-01' });
    }
    const { db, stats } = indexOf(lots);
    const first = await listAdminBookings(db, input());
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(first.nextCursor).toBe(first.items[PAGE_SIZE - 1].id);
    expect(stats.docReads).toBe(PAGE_SIZE + 1);
    expect(stats.countQueries).toBe(2);

    stats.docReads = 0;
    const second = await listAdminBookings(db, input({ cursor: first.nextCursor! }));
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    expect(stats.docReads).toBe(1 + 5);
    expect([...stats.collectionsRead]).toEqual(['adminBookings']);

    const seen = new Set([...first.items, ...second.items].map((r) => r.id));
    expect(seen.size).toBe(PAGE_SIZE + 5);
  });

  it('cursor que ya no existe → precondition', async () => {
    const { db } = indexOf(sample);
    await expect(listAdminBookings(db, input({ cursor: 'borrada' }))).rejects.toThrow(BookingError);
    await expect(listAdminBookings(db, input({ cursor: 'borrada' }))).rejects.toMatchObject({
      code: 'precondition',
    });
  });

  it('lista vacía', async () => {
    const page = await listAdminBookings(fakeDb({}).db, input({ filter: 'incidents' }));
    expect(page).toEqual({
      items: [],
      nextCursor: null,
      counts: { paymentReview: 0, refundPending: 0 },
    });
  });
});
