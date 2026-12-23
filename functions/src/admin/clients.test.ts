import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  clientBadge,
  clientStats,
  getAdminClientDetail,
  parseAdminClientsInput,
  parseClientUid,
  recentAppointments,
  returningPct,
  rewardAvailable,
  toDate,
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
  const badge = (c: ClientRecord) =>
    clientBadge(
      {
        incomplete: c.incomplete,
        rewards: c.rewards,
        cancelled: c.stats.cancelled,
        createdAt: c.createdAt,
      },
      MONTH,
    );
  it('sigue la prioridad incompleto → premio → canceladas → nuevo → sellos', () => {
    const stats = { cuts: 1, spent: 50, cancelled: 1, lastVisit: null };
    expect(badge(client({ incomplete: true, rewards: 1 }))).toBe('incomplete');
    expect(badge(client({ rewards: 1, stats }))).toBe('rewards');
    expect(badge(client({ stats, createdAt: '2026-12-05' }))).toBe('cancelled');
    expect(badge(client({ createdAt: '2026-12-05' }))).toBe('new');
    expect(badge(client())).toBe('stamps');
  });
});

describe('returningPct', () => {
  it('% de los que tienen 1+ cortes con 2+, redondeado; null sin cortes', () => {
    expect(returningPct(3, 2)).toBe(67);
    expect(returningPct(0, 0)).toBeNull();
  });
});

describe('entradas y premios', () => {
  it('valida la búsqueda y el uid', () => {
    expect(parseAdminClientsInput(undefined)).toEqual({ query: '', filter: 'all', cursor: '' });
    expect(parseAdminClientsInput({ cursor: 'abc_1' }).cursor).toBe('abc_1');
    expect(() => parseAdminClientsInput({ filter: 'otro' })).toThrow(BookingError);
    expect(() => parseAdminClientsInput({ cursor: 0 })).toThrow(BookingError);
    expect(() => parseAdminClientsInput({ cursor: '../x' })).toThrow(BookingError);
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

  it('toDate acepta Timestamp de cualquier copia de firebase-admin', () => {
    const d = new Date('2026-12-01T12:00:00Z');
    expect(toDate({ toDate: () => d })).toBe(d);
    expect(toDate(d)).toBe(d);
    expect(toDate('2026-12-01')).toBeNull();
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
  getUser: (uid: string) => {
    const u = users.find((x) => x.uid === uid);
    return u ? Promise.resolve(u) : Promise.reject(new Error('auth/user-not-found'));
  },
};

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
