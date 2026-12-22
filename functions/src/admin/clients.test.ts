import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  clientBadge,
  clientStats,
  clientTotals,
  getAdminClientDetail,
  listAdminClients,
  matchesClient,
  pageClients,
  parseAdminClientsInput,
  parseClientUid,
  recentAppointments,
  rewardAvailable,
  type ClientAppointment,
  type ClientRecord,
} from './clients.js';

const now = new Date('2026-12-21T16:00:00Z'); // 12:00 en Bolivia
const MONTH = '2026-12';

const appt = (over: Partial<ClientAppointment> = {}): ClientAppointment => ({
  clientId: 'u1',
  status: 'completed',
  price: 50,
  date: '2026-12-10',
  startTime: '10:00',
  serviceName: 'Corte',
  barberName: 'Luis',
  stars: null,
  cancelledBy: null,
  released: false,
  ...over,
});

const client = (over: Partial<ClientRecord> = {}): ClientRecord => ({
  uid: 'u1',
  name: 'Carlos Méndez',
  email: 'carlos@correo.com',
  phone: '+59171234567',
  memberCode: '#GZ-0412',
  provider: 'google',
  createdAt: '2026-10-01',
  incomplete: false,
  stamps: 2,
  rewards: 0,
  haircutProfile: {},
  stats: { cuts: 0, spent: 0, cancelled: 0, lastVisit: null },
  ...over,
});

describe('clientStats', () => {
  it('cortes y gastado solo de completadas; última visita', () => {
    const s = clientStats([
      appt({ price: 50, date: '2026-12-01' }),
      appt({ price: 70.5, date: '2026-12-15' }),
      appt({ status: 'no_show', price: 50 }),
      appt({ status: 'expired', price: 50 }),
    ]);
    expect(s).toEqual({ cuts: 2, spent: 120.5, cancelled: 0, lastVisit: '2026-12-15' });
  });

  it('canceladas: solo las del cliente, sin barbero ni liberadas', () => {
    const s = clientStats([
      appt({ status: 'cancelled' }),
      appt({ status: 'cancelled', cancelledBy: 'client' }),
      appt({ status: 'cancelled', cancelledBy: 'barber' }),
      appt({ status: 'cancelled', cancelledBy: 'client', released: true }),
      appt({ status: 'no_show' }),
    ]);
    expect(s.cancelled).toBe(2);
    expect(s.spent).toBe(0);
  });
});

describe('clientBadge', () => {
  it('sigue la prioridad incompleto → premio → canceladas → nuevo → sellos', () => {
    const stats = { cuts: 1, spent: 50, cancelled: 1, lastVisit: null };
    expect(clientBadge(client({ incomplete: true, rewards: 1 }), MONTH)).toBe('incomplete');
    expect(clientBadge(client({ rewards: 1, stats }), MONTH)).toBe('rewards');
    expect(clientBadge(client({ stats, createdAt: '2026-12-05' }), MONTH)).toBe('cancelled');
    expect(clientBadge(client({ createdAt: '2026-12-05' }), MONTH)).toBe('new');
    expect(clientBadge(client(), MONTH)).toBe('stamps');
  });
});

describe('matchesClient', () => {
  const c = client();
  it('nombre y correo sin tildes ni mayúsculas', () => {
    expect(matchesClient(c, 'mendez')).toBe(true);
    expect(matchesClient(c, 'CARLOS@')).toBe(true);
    expect(matchesClient(c, 'diego')).toBe(false);
  });
  it('dígitos del celular, con o sin +591', () => {
    expect(matchesClient(c, '7123')).toBe(true);
    expect(matchesClient(c, '+591 7123')).toBe(true);
    expect(matchesClient(c, '6999')).toBe(false);
  });
  it('código con o sin #GZ-', () => {
    expect(matchesClient(c, '#GZ-0412')).toBe(true);
    expect(matchesClient(c, 'gz-0412')).toBe(true);
    expect(matchesClient(c, '0412')).toBe(true);
    expect(matchesClient(c, '#GZ-0413')).toBe(false);
  });
  it('vacío coincide con todos', () => {
    expect(matchesClient(c, '  ')).toBe(true);
  });
});

describe('clientTotals', () => {
  it('total, nuevos del mes y % que vuelven', () => {
    const cuts = (n: number) => ({ cuts: n, spent: 0, cancelled: 0, lastVisit: null });
    const t = clientTotals(
      [
        client({ uid: 'a', stats: cuts(1), createdAt: '2026-12-02' }),
        client({ uid: 'b', stats: cuts(2) }),
        client({ uid: 'c', stats: cuts(5) }),
        client({ uid: 'd', stats: cuts(0), createdAt: '2026-12-20' }),
      ],
      MONTH,
    );
    expect(t).toEqual({ total: 4, newThisMonth: 2, returningPct: 67 });
  });
  it('sin cortes, Vuelven es null', () => {
    expect(clientTotals([client()], MONTH).returningPct).toBeNull();
  });
});

describe('pageClients', () => {
  const visit = (cuts: number, lastVisit: string | null) => ({
    cuts,
    spent: cuts * 50,
    cancelled: 0,
    lastVisit,
  });
  const list = [
    client({ uid: 'a', name: 'Ana', stats: visit(3, '2026-12-01') }),
    client({ uid: 'b', name: 'Beto', stats: visit(1, '2026-12-20'), rewards: 1 }),
    client({ uid: 'c', name: 'Ciro', stats: visit(0, null), createdAt: '2026-12-10' }),
    client({ uid: 'd', name: 'Dani', stats: visit(0, null), createdAt: '2026-11-01' }),
  ];

  it('ordena por última visita y luego por alta', () => {
    const r = pageClients(list, { query: '', filter: 'all', cursor: 0 }, MONTH);
    expect(r.clients.map((c) => c.uid)).toEqual(['b', 'a', 'c', 'd']);
    expect(r.nextCursor).toBeNull();
  });

  it('filtros Frecuentes y Con premio, combinados con la búsqueda', () => {
    const ids = (filter: 'frequent' | 'reward', query = '') =>
      pageClients(list, { query, filter, cursor: 0 }, MONTH).clients.map((c) => c.uid);
    expect(ids('frequent')).toEqual(['a']);
    expect(ids('reward')).toEqual(['b']);
    expect(ids('reward', 'ana')).toEqual([]);
  });

  it('páginas de 20 con cursor', () => {
    const many = Array.from({ length: 45 }, (_, i) =>
      client({ uid: `u${i}`, name: `C${String(i).padStart(2, '0')}`, createdAt: null }),
    );
    const p1 = pageClients(many, { query: '', filter: 'all', cursor: 0 }, MONTH);
    const p3 = pageClients(many, { query: '', filter: 'all', cursor: 40 }, MONTH);
    expect(p1.clients).toHaveLength(20);
    expect(p1.nextCursor).toBe(20);
    expect(p3.clients).toHaveLength(5);
    expect(p3.nextCursor).toBeNull();
  });
});

describe('entradas y premios', () => {
  it('valida la búsqueda y el uid', () => {
    expect(parseAdminClientsInput(undefined)).toEqual({ query: '', filter: 'all', cursor: 0 });
    expect(() => parseAdminClientsInput({ filter: 'otro' })).toThrow(BookingError);
    expect(() => parseAdminClientsInput({ cursor: -1 })).toThrow(BookingError);
    expect(parseClientUid({ uid: 'abc_123' })).toBe('abc_123');
    expect(() => parseClientUid({ uid: '../x' })).toThrow(BookingError);
  });

  it('premio vigente: disponible y sin vencer', () => {
    const at = (ms: number) => Timestamp.fromDate(new Date(now.getTime() + ms));
    expect(rewardAvailable({ status: 'available', expiresAt: null }, now)).toBe(true);
    expect(rewardAvailable({ status: 'available', expiresAt: at(60_000) }, now)).toBe(true);
    expect(rewardAvailable({ status: 'available', expiresAt: at(-60_000) }, now)).toBe(false);
    expect(rewardAvailable({ status: 'used', expiresAt: null }, now)).toBe(false);
  });

  it('últimas citas: sin liberadas, más recientes primero, máximo 10', () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      appt({ date: `2026-12-${String(i + 1).padStart(2, '0')}` }),
    );
    const r = recentAppointments([
      ...many,
      appt({ status: 'cancelled', released: true, date: '2026-12-30' }),
      appt({ status: 'awaiting_payment', date: '2026-12-31' }),
      appt({ status: 'expired', date: '2026-12-29' }),
    ]);
    expect(r.count).toBe(12);
    expect(r.items).toHaveLength(10);
    expect(r.items[0].date).toBe('2026-12-12');
  });
});

// ── Lectura con Firestore y Auth en memoria ────────────────────────────────

function fakeDb(seed: Record<string, Record<string, unknown>>) {
  const snap = (path: string) => {
    const data = seed[path];
    return {
      id: path.split('/')[1],
      exists: data !== undefined,
      data: () => data,
      get: (f: string) => data?.[f],
    };
  };
  const query = (col: string, filters: [string, string, unknown][] = []) => ({
    where: (f: string, op: string, v: unknown) => query(col, [...filters, [f, op, v]]),
    get: () =>
      Promise.resolve({
        docs: Object.keys(seed)
          .filter((p) => p.startsWith(`${col}/`))
          .filter((p) =>
            filters.every(([f, op, v]) =>
              op === 'in' ? (v as unknown[]).includes(seed[p][f]) : seed[p][f] === v,
            ),
          )
          .map(snap),
      }),
  });
  return {
    doc: (path: string) => ({ get: () => Promise.resolve(snap(path)) }),
    collection: (col: string) => query(col),
  } as unknown as Firestore;
}

type FakeUser = {
  uid: string;
  email?: string;
  displayName?: string;
  customClaims?: Record<string, unknown>;
  providerData: { providerId: string }[];
  metadata: { creationTime: string };
};
const authUser = (uid: string, over: Partial<FakeUser> = {}): FakeUser => ({
  uid,
  email: `${uid}@correo.com`,
  providerData: [{ providerId: 'password' }],
  metadata: { creationTime: '2026-10-01T15:00:00Z' },
  ...over,
});

const seed = {
  'users/carlos': {
    displayName: 'Carlos',
    email: 'carlos@correo.com',
    phone: '+59171234567',
    memberCode: '#GZ-0412',
    authProvider: 'google',
    createdAt: Timestamp.fromDate(new Date('2026-12-03T15:00:00Z')),
    loyalty: { stamps: 2, totalCompletedCuts: 7 },
    haircutProfile: { style: 'Mid fade', beard: '' },
  },
  'users/luis': { displayName: 'Luis barbero' },
  'appointments/a1': {
    clientId: 'carlos',
    status: 'completed',
    price: 50,
    date: '2026-12-10',
    startTime: '10:00',
    rating: { stars: 5 },
  },
  'appointments/a2': {
    clientId: 'carlos',
    status: 'completed',
    price: 70,
    date: '2026-12-15',
    startTime: '11:00',
  },
  'appointments/a3': {
    clientId: 'carlos',
    status: 'cancelled',
    price: 50,
    date: '2026-12-18',
    startTime: '11:00',
    cancellation: { by: 'barber' },
  },
  'appointments/a4': {
    clientId: 'carlos',
    status: 'confirmed',
    price: 50,
    date: '2026-12-24',
    startTime: '11:00',
  },
  'rewards/r1': { userId: 'carlos', status: 'available', expiresAt: null },
  'business_config/loyalty': { cutsRequired: 5 },
};
const users = [
  authUser('carlos', { providerData: [{ providerId: 'google.com' }] }),
  authUser('nuevo', {
    displayName: 'Nuevo Google',
    metadata: { creationTime: '2026-12-20T15:00:00Z' },
  }),
  authUser('luis', { customClaims: { role: 'barber', barberId: 'luis' } }),
];
const auth = {
  listUsers: (_max: number, token?: string) =>
    Promise.resolve(
      token
        ? { users: users.slice(2), pageToken: undefined }
        : { users: users.slice(0, 2), pageToken: 'p2' },
    ),
  getUser: (uid: string) => {
    const u = users.find((x) => x.uid === uid);
    return u ? Promise.resolve(u) : Promise.reject(new Error('auth/user-not-found'));
  },
};

describe('listAdminClients', () => {
  it('cruza Auth y users, excluye barberos y marca perfiles incompletos', async () => {
    const r = await listAdminClients(
      fakeDb(seed),
      auth as never,
      { query: '', filter: 'all', cursor: 0 },
      now,
    );
    expect(r.totals).toEqual({ total: 2, newThisMonth: 2, returningPct: 100 });
    expect(r.cutsRequired).toBe(5);
    expect(r.clients).toEqual([
      {
        uid: 'carlos',
        name: 'Carlos',
        memberCode: '#GZ-0412',
        phone: '+59171234567',
        cuts: 2,
        spent: 120,
        cancelled: 0,
        stamps: 2,
        rewards: 1,
        badge: 'rewards',
        incomplete: false,
      },
      expect.objectContaining({
        uid: 'nuevo',
        name: 'Nuevo Google',
        badge: 'incomplete',
        incomplete: true,
      }),
    ]);
  });
});

describe('getAdminClientDetail', () => {
  it('devuelve la ficha con métricas, tarjeta, ficha técnica y citas', async () => {
    const d = await getAdminClientDetail(fakeDb(seed), auth as never, 'carlos', now);
    expect(d).toMatchObject({
      name: 'Carlos',
      provider: 'google',
      createdAt: '2026-12-03',
      incomplete: false,
      stats: { cuts: 2, spent: 120, cancelled: 0 },
      stamps: 2,
      cutsRequired: 5,
      rewards: 1,
      haircutProfile: { style: 'Mid fade' },
      appointmentsCount: 4,
    });
    expect(d.appointments[0]).toMatchObject({ date: '2026-12-24', status: 'confirmed' });
    expect(d.appointments.find((a) => a.date === '2026-12-10')?.stars).toBe(5);
  });

  it('cuenta sin perfil: incompleta con datos de Auth', async () => {
    const d = await getAdminClientDetail(fakeDb(seed), auth as never, 'nuevo', now);
    expect(d).toMatchObject({
      name: 'Nuevo Google',
      incomplete: true,
      phone: null,
      memberCode: null,
    });
  });

  it('barbero o uid inexistente: not-found', async () => {
    for (const uid of ['luis', 'nadie']) {
      await expect(
        getAdminClientDetail(fakeDb(seed), auth as never, uid, now),
      ).rejects.toMatchObject({
        code: 'not-found',
      });
    }
  });
});
