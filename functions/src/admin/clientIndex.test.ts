import type { Auth, UserRecord } from 'firebase-admin/auth';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  activeRewards,
  appointmentChangeUids,
  buildClientRow,
  listAdminClients,
  normalizeClientQuery,
  profileChanged,
  rebuildClientRow,
  refreshExpiredRewards,
  rewardChangeUids,
  rewardFields,
  searchKeysFor,
  setClientRole,
  type ClientIndexRow,
  type IndexUser,
} from './clientIndex.js';

const now = new Date('2026-12-21T16:00:00Z'); // 12:00 en Bolivia
const DAY = 86_400_000;

const authUser = (uid: string, over: Partial<IndexUser> = {}): IndexUser =>
  ({
    uid,
    email: `${uid}@correo.com`,
    displayName: undefined,
    providerData: [{ providerId: 'password' }],
    metadata: { creationTime: '2026-10-01T15:00:00Z' },
    customClaims: undefined,
    ...over,
  }) as unknown as IndexUser;

// ── Firestore en memoria con consultas, orden, cursor, límite y conteos ─────

type Data = Record<string, unknown>;
type Filter = [string, string, unknown];
type Order = [string, 'asc' | 'desc'];

function fakeDb(seed: Record<string, Data>) {
  const store = new Map(Object.entries(seed));
  const stats = { docReads: 0, countQueries: 0, collectionsRead: new Set<string>() };

  const snap = (path: string) => {
    const data = store.get(path);
    return {
      id: path.split('/').pop()!,
      ref: { path },
      exists: data !== undefined,
      data: () => data,
      get: (f: string) => data?.[f],
    };
  };
  const match = (d: Data, [f, op, v]: Filter) => {
    const x = d[f];
    switch (op) {
      case '==':
        return x === v;
      case 'in':
        return (v as unknown[]).includes(x);
      case 'array-contains':
        return Array.isArray(x) && x.includes(v);
      case '>=':
        return typeof x === typeof v && (x as number) >= (v as number);
      case '<=':
        return typeof x === typeof v && x !== null && (x as number) <= (v as number);
      default:
        throw new Error(`op ${op}`);
    }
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
        return Promise.resolve(snap(path));
      },
      set: (data: Data, opts?: { merge?: boolean }) => {
        const clean = Object.fromEntries(Object.entries(data).filter(([k]) => k !== 'updatedAt'));
        store.set(path, opts?.merge ? { ...store.get(path), ...clean } : clean);
        return Promise.resolve();
      },
      delete: () => {
        store.delete(path);
        return Promise.resolve();
      },
    }),
    collection: (col: string) => query(col),
  } as unknown as Firestore;
  return { db, store, stats };
}

const authOf = (users: IndexUser[]): Pick<Auth, 'getUser'> => ({
  getUser: (uid: string) => {
    const u = users.find((x) => x.uid === uid);
    return u
      ? Promise.resolve(u as UserRecord)
      : Promise.reject(Object.assign(new Error('no'), { code: 'auth/user-not-found' }));
  },
});

const row = (over: Partial<ClientIndexRow> = {}): Data => ({
  role: 'client',
  name: 'Cliente',
  email: 'c@correo.com',
  phone: null,
  memberCode: null,
  provider: 'password',
  createdAt: '2026-10-01',
  incomplete: false,
  stamps: 0,
  cuts: 0,
  spent: 0,
  cancelled: 0,
  lastVisit: '',
  frequent: false,
  rewardExpiries: [],
  rewardsNextExpiry: null,
  hasReward: false,
  nameKey: 'cliente',
  searchKeys: [],
  ...over,
});

// ── Pura ───────────────────────────────────────────────────────────────────

describe('búsqueda por inicio de palabra (D4)', () => {
  const keys = searchKeysFor({
    name: 'Carlos Méndez',
    email: 'carlos.mz@correo.com',
    phone: '+59171234567',
    memberCode: '#GZ-0412',
  });
  const finds = (q: string) => keys.includes(normalizeClientQuery(q));

  it('nombre: inicio del nombre o de cada palabra, sin tildes ni mayúsculas', () => {
    expect(finds('carl')).toBe(true);
    expect(finds('MENDEZ')).toBe(true);
    expect(finds('carlos me')).toBe(true);
    expect(finds('arlos')).toBe(false);
  });
  it('correo: inicio del correo o de cada parte', () => {
    expect(finds('carlos.m')).toBe(true);
    expect(finds('mz')).toBe(true);
    expect(finds('correo')).toBe(true);
    expect(finds('orreo')).toBe(false);
  });
  it('celular: primeros dígitos con o sin 591', () => {
    expect(finds('7123')).toBe(true);
    expect(finds('+591 7123')).toBe(true);
    expect(finds('2345')).toBe(false);
  });
  it('código exacto, con o sin #GZ-', () => {
    expect(finds('#GZ-0412')).toBe(true);
    expect(finds('gz-0412')).toBe(true);
    expect(finds('0412')).toBe(true);
    expect(finds('#GZ-041')).toBe(false);
  });
  it('vacío no filtra; las claves miden como máximo 30', () => {
    expect(normalizeClientQuery('   ')).toBe('');
    const long = searchKeysFor({ name: 'a'.repeat(50), email: '', phone: null, memberCode: null });
    expect(Math.max(...long.map((k) => k.length))).toBe(30);
    expect(normalizeClientQuery('b'.repeat(50))).toHaveLength(30);
  });
});

describe('fila del índice', () => {
  it('perfil completo: datos, contadores, premios y claves', () => {
    const r = buildClientRow(
      authUser('carlos', { providerData: [{ providerId: 'google.com' }] } as never),
      {
        displayName: 'Carlos',
        email: 'carlos@correo.com',
        phone: '+59171234567',
        memberCode: '#GZ-0412',
        createdAt: Timestamp.fromDate(new Date('2026-12-03T15:00:00Z')),
        loyalty: { stamps: 2 },
      },
      [
        { ...appt('completed', 50, '2026-12-10') },
        { ...appt('completed', 70, '2026-12-15') },
        { ...appt('completed', 60, '2026-12-01') },
        { ...appt('cancelled', 50, '2026-12-18'), cancelledBy: 'client' },
        { ...appt('cancelled', 50, '2026-12-19'), cancelledBy: 'barber' },
      ],
      [{ status: 'available', expiresAt: null }],
      now,
    );
    expect(r).toMatchObject({
      role: 'client',
      name: 'Carlos',
      provider: 'google',
      createdAt: '2026-12-03',
      incomplete: false,
      stamps: 2,
      cuts: 3,
      spent: 180,
      cancelled: 1,
      lastVisit: '2026-12-15',
      frequent: true,
      rewardExpiries: [0],
      rewardsNextExpiry: null,
      hasReward: true,
      nameKey: 'carlos',
      // Visitas para la retención de Demanda (demanda-sin-leer-historial D2).
      firstVisit: '2026-12-01',
      visitDays: 3,
      visitSpan: 14,
      visitDates: ['2026-12-01', '2026-12-10', '2026-12-15'],
    });
    expect(r.searchKeys).toContain('gz-0412');
  });

  it('cuenta sin perfil: incompleta, con datos de Auth y fechas vacías en vez de null', () => {
    const r = buildClientRow(
      authUser('nuevo', { displayName: 'Nuevo', metadata: {} } as never),
      undefined,
      [],
      [],
      now,
    );
    expect(r).toMatchObject({
      incomplete: true,
      name: 'Nuevo',
      createdAt: '',
      lastVisit: '',
      firstVisit: '',
      visitDays: 0,
      visitDates: [],
    });
    expect(
      buildClientRow(authUser('b', { customClaims: { role: 'barber' } }), undefined, [], [], now)
        .role,
    ).toBe('barber');
  });

  it('premios: solo vigentes, el vencimiento más próximo y los que vencen después', () => {
    const at = (ms: number) => Timestamp.fromDate(new Date(now.getTime() + ms));
    const f = rewardFields(
      [
        { status: 'available', expiresAt: at(3 * DAY) },
        { status: 'available', expiresAt: at(DAY) },
        { status: 'available', expiresAt: at(-DAY) },
        { status: 'used', expiresAt: null },
      ],
      now,
    );
    expect(f.rewardExpiries).toHaveLength(2);
    expect(f.rewardsNextExpiry).toBe(now.getTime() + DAY);
    expect(activeRewards(f, new Date(now.getTime() + 2 * DAY))).toBe(1);
    expect(activeRewards({ rewardExpiries: [0] }, now)).toBe(1);
  });
});

function appt(status: string, price: number, date: string) {
  return {
    clientId: 'carlos',
    status,
    price,
    date,
    startTime: '10:00',
    serviceName: 'Corte',
    barberName: 'Luis',
    stars: null,
    cancelledBy: null as string | null,
    released: false,
  };
}

describe('qué escrituras recalculan (D2)', () => {
  const base = { clientId: 'u1', status: 'confirmed', price: 50, date: '2026-12-10' };
  it('cita: solo si cambia algo que cuenta', () => {
    expect(appointmentChangeUids(base, { ...base, status: 'completed' })).toEqual(['u1']);
    expect(appointmentChangeUids(undefined, base)).toEqual([]);
    expect(appointmentChangeUids(base, { ...base, startTime: '11:00' })).toEqual([]);
    expect(appointmentChangeUids(base, { ...base, status: 'cancelled' })).toEqual(['u1']);
    expect(
      appointmentChangeUids(base, {
        ...base,
        status: 'cancelled',
        cancellation: { released: true },
      }),
    ).toEqual([]);
    const done = { ...base, status: 'completed' };
    expect(appointmentChangeUids(done, { ...done, price: 60 })).toEqual(['u1']);
    expect(appointmentChangeUids(done, { ...done, clientName: 'Otro' })).toEqual([]);
    expect(appointmentChangeUids(done, undefined)).toEqual(['u1']);
    expect(appointmentChangeUids(done, { ...done, clientId: 'u2' })).toEqual(['u1', 'u2']);
    expect(
      appointmentChangeUids({ status: 'completed' }, { status: 'completed', price: 9 }),
    ).toEqual([]);
  });

  it('perfil: solo los datos que se copian a la fila', () => {
    const p = { displayName: 'Ana', loyalty: { stamps: 1 }, haircutProfile: { style: 'fade' } };
    expect(profileChanged(p, { ...p, haircutProfile: { style: 'mid' } })).toBe(false);
    expect(profileChanged(p, { ...p, loyalty: { stamps: 2 } })).toBe(true);
    expect(profileChanged(undefined, p)).toBe(true);
    expect(profileChanged(p, undefined)).toBe(true);
  });

  it('premio: dueño antes y después', () => {
    expect(rewardChangeUids({ userId: 'a' }, { userId: 'a' })).toEqual(['a']);
    expect(rewardChangeUids(undefined, { userId: 'b' })).toEqual(['b']);
    expect(rewardChangeUids({ userId: 'a' }, { userId: 'b' })).toEqual(['a', 'b']);
  });
});

// ── Con Firestore ──────────────────────────────────────────────────────────

describe('rebuildClientRow, setClientRole y premios vencidos', () => {
  const users = [authUser('carlos'), authUser('ana')];
  const seed = {
    'users/carlos': { displayName: 'Carlos', loyalty: { stamps: 1 } },
    'appointments/a1': { clientId: 'carlos', status: 'completed', price: 50, date: '2026-12-10' },
    'appointments/a2': { clientId: 'otro', status: 'completed', price: 90, date: '2026-12-11' },
    'rewards/r1': { userId: 'carlos', status: 'available', expiresAt: null },
  };

  it('recalcula desde la fuente y es idempotente', async () => {
    const { db, store } = fakeDb(seed);
    await rebuildClientRow(db, authOf(users), 'carlos', now);
    const first = store.get('adminClients/carlos');
    await rebuildClientRow(db, authOf(users), 'carlos', now);
    expect(store.get('adminClients/carlos')).toEqual(first);
    expect(first).toMatchObject({ name: 'Carlos', cuts: 1, spent: 50, hasReward: true });
  });

  it('cuenta borrada: borra la fila', async () => {
    const { db, store } = fakeDb({ 'adminClients/ido': row() });
    expect(await rebuildClientRow(db, authOf(users), 'ido', now)).toBe('deleted');
    expect(store.has('adminClients/ido')).toBe(false);
  });

  it('otro error de Auth no borra la fila', async () => {
    const { db, store } = fakeDb({ 'adminClients/x': row() });
    const auth = { getUser: () => Promise.reject(new Error('timeout')) };
    await expect(rebuildClientRow(db, auth, 'x', now)).rejects.toThrow('timeout');
    expect(store.has('adminClients/x')).toBe(true);
  });

  it('setClientRole cambia el rol solo si la fila existe', async () => {
    const { db, store } = fakeDb({ 'adminClients/ana': row() });
    await setClientRole(db, 'ana', 'barber');
    await setClientRole(db, 'nadie', 'barber');
    expect(store.get('adminClients/ana')).toMatchObject({ role: 'barber', name: 'Cliente' });
    expect(store.has('adminClients/nadie')).toBe(false);
  });

  it('el trabajo diario recalcula solo las filas con premios vencidos', async () => {
    const { db, store } = fakeDb({
      ...seed,
      'rewards/r1': {
        userId: 'carlos',
        status: 'available',
        expiresAt: Timestamp.fromDate(new Date(now.getTime() - DAY)),
      },
      'adminClients/carlos': row({
        hasReward: true,
        rewardExpiries: [now.getTime() - DAY],
        rewardsNextExpiry: now.getTime() - DAY,
      }),
      'adminClients/ana': row({ hasReward: true, rewardExpiries: [0] }),
    });
    expect(await refreshExpiredRewards(db, authOf(users), now)).toBe(1);
    expect(store.get('adminClients/carlos')).toMatchObject({
      hasReward: false,
      rewardsNextExpiry: null,
    });
    expect(store.get('adminClients/ana')).toMatchObject({ hasReward: true });
  });
});

describe('listAdminClients (D3)', () => {
  const many: Record<string, Data> = {};
  for (let i = 0; i < 45; i++) {
    const id = `c${String(i).padStart(2, '0')}`;
    many[`adminClients/${id}`] = row({ name: id, nameKey: id, createdAt: '2026-11-01' });
  }
  const seed: Record<string, Data> = {
    ...many,
    'adminClients/ana': row({
      name: 'Ana',
      nameKey: 'ana',
      cuts: 3,
      spent: 150,
      frequent: true,
      lastVisit: '2026-12-01',
      searchKeys: ['a', 'an', 'ana'],
    }),
    'adminClients/beto': row({
      name: 'Beto',
      nameKey: 'beto',
      cuts: 1,
      lastVisit: '2026-12-20',
      hasReward: true,
      rewardExpiries: [0],
      searchKeys: ['b', 'be', 'bet', 'beto'],
    }),
    'adminClients/vencido': row({
      name: 'Vencido',
      nameKey: 'vencido',
      cuts: 2,
      lastVisit: '2026-12-05',
      hasReward: true,
      rewardExpiries: [now.getTime() - DAY],
      rewardsNextExpiry: now.getTime() - DAY,
    }),
    'adminClients/nuevo': row({
      name: 'Nuevo',
      nameKey: 'nuevo',
      createdAt: '2026-12-20',
      incomplete: true,
    }),
    'adminClients/luis': row({ role: 'barber', name: 'Luis', lastVisit: '2026-12-21' }),
    'business_config/loyalty': { cutsRequired: 6 },
  };
  const list = (
    input: Partial<{ query: string; filter: 'all' | 'frequent' | 'reward'; cursor: string }>,
  ) => {
    const f = fakeDb(seed);
    return listAdminClients(f.db, { query: '', filter: 'all', cursor: '', ...input }, now).then(
      (r) => ({ ...r, stats: f.stats }),
    );
  };

  it('primera página: orden, totales con count() y sin leer la fuente', async () => {
    const r = await list({});
    expect(r.clients.map((c) => c.uid).slice(0, 4)).toEqual(['beto', 'vencido', 'ana', 'nuevo']);
    expect(r.clients).toHaveLength(20);
    expect(r.totals).toEqual({ total: 49, newThisMonth: 1, returningPct: 67 });
    expect(r.cutsRequired).toBe(6);
    expect(r.nextCursor).toBe(r.clients[19].uid);
    expect(r.stats.docReads).toBeLessThanOrEqual(21 + 1);
    expect(r.stats.countQueries).toBe(4);
    expect([...r.stats.collectionsRead]).toEqual(['adminClients']);
  });

  it('páginas siguientes con cursor hasta el final', async () => {
    const p1 = await list({});
    const p2 = await list({ cursor: p1.nextCursor! });
    const p3 = await list({ cursor: p2.nextCursor! });
    expect(p2.clients[0].uid).not.toBe(p1.clients[19].uid);
    expect(p3.clients).toHaveLength(9);
    expect(p3.nextCursor).toBeNull();
    const all = [...p1.clients, ...p2.clients, ...p3.clients].map((c) => c.uid);
    expect(new Set(all).size).toBe(49);
    expect(all).not.toContain('luis');
    expect(p2.stats.docReads).toBeLessThanOrEqual(21 + 1 + 1);
  });

  it('filtros, búsqueda combinada e insignias', async () => {
    expect((await list({ filter: 'frequent' })).clients.map((c) => c.uid)).toEqual(['ana']);
    const reward = await list({ filter: 'reward' });
    expect(reward.clients.map((c) => c.uid)).toEqual(['beto']);
    expect(reward.clients[0]).toMatchObject({ rewards: 1, badge: 'rewards' });
    expect((await list({ query: 'BE' })).clients.map((c) => c.uid)).toEqual(['beto']);
    expect((await list({ query: 'an', filter: 'reward' })).clients).toEqual([]);
    const all = (await list({})).clients;
    expect(all.find((c) => c.uid === 'vencido')).toMatchObject({ rewards: 0, badge: 'stamps' });
    expect(all.find((c) => c.uid === 'nuevo')?.badge).toBe('incomplete');
  });
});
