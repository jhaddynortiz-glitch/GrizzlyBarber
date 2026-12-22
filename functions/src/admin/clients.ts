/**
 * Usuarios del panel (usuarios-clientes D1–D4): lista de clientes con totales, búsqueda y
 * filtros, y la ficha de un cliente. Solo lectura. Las reglas de negocio son puras:
 * `clientStats`, `clientBadge`, `matchesClient`, `clientTotals` y `pageClients`.
 */
import type { Auth, UserRecord } from 'firebase-admin/auth';
import { Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { DEFAULT_CUTS_REQUIRED } from '../booking/complete.js';
import { BookingError } from '../booking/store.js';
import { laPazDateKey } from '../booking/time.js';

export const PAGE_SIZE = 20;
/** Cortes para ser "Frecuente" (decisión del 2026-12-21). */
export const FREQUENT_CUTS = 3;
export const RECENT_APPOINTMENTS = 10;

export type ClientFilter = 'all' | 'frequent' | 'reward';
export type ClientBadge = 'incomplete' | 'rewards' | 'cancelled' | 'new' | 'stamps';
export type AuthProviderName = 'google' | 'password';

/** Cita reducida a lo que usan las métricas y la ficha. */
export interface ClientAppointment {
  clientId: string;
  status: string;
  price: number;
  date: string;
  startTime: string;
  serviceName: string;
  barberName: string;
  stars: number | null;
  cancelledBy: string | null;
  released: boolean;
}

export interface ClientStats {
  cuts: number;
  spent: number;
  cancelled: number;
  /** "YYYY-MM-DD" de la última cita completada. */
  lastVisit: string | null;
}

/** Cliente ya cruzado entre Auth y `users`. */
export interface ClientRecord {
  uid: string;
  name: string;
  email: string;
  phone: string | null;
  memberCode: string | null;
  provider: AuthProviderName;
  /** "YYYY-MM-DD" de alta en hora de Bolivia. */
  createdAt: string | null;
  incomplete: boolean;
  stamps: number;
  rewards: number;
  haircutProfile: Record<string, string>;
  stats: ClientStats;
}

export interface AdminClientRow {
  uid: string;
  name: string;
  memberCode: string | null;
  phone: string | null;
  cuts: number;
  spent: number;
  cancelled: number;
  stamps: number;
  rewards: number;
  badge: ClientBadge;
  incomplete: boolean;
}

export interface ClientTotals {
  total: number;
  newThisMonth: number;
  /** % de los clientes con 1+ cortes que tienen 2+; null si nadie tiene cortes. */
  returningPct: number | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Cancelada por el propio cliente: sin `by: 'barber'` y no liberada al salir del pago. */
export const cancelledByClient = (a: ClientAppointment) =>
  a.status === 'cancelled' && a.cancelledBy !== 'barber' && !a.released;

export function clientStats(appointments: ClientAppointment[]): ClientStats {
  let cuts = 0;
  let spent = 0;
  let cancelled = 0;
  let lastVisit: string | null = null;
  for (const a of appointments) {
    if (a.status === 'completed') {
      cuts += 1;
      spent += a.price;
      if (!lastVisit || a.date > lastVisit) lastVisit = a.date;
    } else if (cancelledByClient(a)) {
      cancelled += 1;
    }
  }
  return { cuts, spent: round2(spent), cancelled, lastVisit };
}

export function clientBadge(c: ClientRecord, monthKey: string): ClientBadge {
  if (c.incomplete) return 'incomplete';
  if (c.rewards > 0) return 'rewards';
  if (c.stats.cancelled > 0) return 'cancelled';
  if (c.createdAt?.startsWith(monthKey)) return 'new';
  return 'stamps';
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Búsqueda por nombre, correo, dígitos del celular o código #GZ- (con o sin prefijo). */
export function matchesClient(c: ClientRecord, query: string): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  if (fold(c.name).includes(q) || fold(c.email).includes(q)) return true;
  const digits = q.replace(/\D/g, '');
  if (digits && /^[+\d\s-]+$/.test(q) && c.phone?.replace(/\D/g, '').includes(digits)) {
    return true;
  }
  const code = q.replace(/^#?gz-?/, '');
  return Boolean(code && c.memberCode && fold(c.memberCode).replace(/^#?gz-?/, '') === code);
}

export function clientTotals(clients: ClientRecord[], monthKey: string): ClientTotals {
  const withCuts = clients.filter((c) => c.stats.cuts >= 1).length;
  const returning = clients.filter((c) => c.stats.cuts >= 2).length;
  return {
    total: clients.length,
    newThisMonth: clients.filter((c) => c.createdAt?.startsWith(monthKey)).length,
    returningPct: withCuts ? Math.round((100 * returning) / withCuts) : null,
  };
}

const byRecency = (a: ClientRecord, b: ClientRecord) =>
  (b.stats.lastVisit ?? '').localeCompare(a.stats.lastVisit ?? '') ||
  (b.createdAt ?? '').localeCompare(a.createdAt ?? '') ||
  a.name.localeCompare(b.name, 'es');

/** Filtra, busca, ordena y corta una página. */
export function pageClients(
  clients: ClientRecord[],
  input: AdminClientsInput,
  monthKey: string,
): { clients: AdminClientRow[]; nextCursor: number | null } {
  const matching = clients
    .filter(
      (c) =>
        input.filter === 'all' ||
        (input.filter === 'frequent' && c.stats.cuts >= FREQUENT_CUTS) ||
        (input.filter === 'reward' && c.rewards > 0),
    )
    .filter((c) => matchesClient(c, input.query))
    .sort(byRecency);
  const page = matching.slice(input.cursor, input.cursor + PAGE_SIZE);
  const end = input.cursor + page.length;
  return {
    clients: page.map((c) => ({
      uid: c.uid,
      name: c.name,
      memberCode: c.memberCode,
      phone: c.phone,
      cuts: c.stats.cuts,
      spent: c.stats.spent,
      cancelled: c.stats.cancelled,
      stamps: c.stamps,
      rewards: c.rewards,
      badge: clientBadge(c, monthKey),
      incomplete: c.incomplete,
    })),
    nextCursor: end < matching.length ? end : null,
  };
}

// ── Entradas ───────────────────────────────────────────────────────────────

const clientsSchema = z.object({
  query: z.string().max(60).optional().default(''),
  filter: z.enum(['all', 'frequent', 'reward']).optional().default('all'),
  cursor: z.number().int().min(0).optional().default(0),
});
export type AdminClientsInput = z.infer<typeof clientsSchema>;

export function parseAdminClientsInput(data: unknown): AdminClientsInput {
  const parsed = clientsSchema.safeParse(data ?? {});
  if (!parsed.success) throw new BookingError('invalid', 'Búsqueda inválida.');
  return parsed.data;
}

export function parseClientUid(data: unknown): string {
  const uid = (data as { uid?: unknown } | null)?.uid;
  if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
    throw new BookingError('invalid', 'Cliente inválido.');
  }
  return uid;
}

// ── Lectura ────────────────────────────────────────────────────────────────

const isBarber = (u: Pick<UserRecord, 'customClaims'>) => u.customClaims?.role === 'barber';

const toDate = (v: unknown): Date | null =>
  v instanceof Timestamp ? v.toDate() : v instanceof Date ? v : null;

export function toClientAppointment(d: DocumentData): ClientAppointment {
  const rating = d.rating as { stars?: unknown } | undefined;
  const cancellation = d.cancellation as { by?: unknown; released?: unknown } | undefined;
  return {
    clientId: str(d.clientId),
    status: str(d.status),
    price: Number(d.price) || 0,
    date: str(d.date),
    startTime: str(d.startTime),
    serviceName: str(d.serviceName),
    barberName: str(d.barberName),
    stars: typeof rating?.stars === 'number' ? rating.stars : null,
    cancelledBy: typeof cancellation?.by === 'string' ? cancellation.by : null,
    released: cancellation?.released === true,
  };
}

/** Premio vigente: disponible y sin vencimiento o con vencimiento futuro. */
export const rewardAvailable = (d: DocumentData, now: Date) => {
  if (d.status !== 'available') return false;
  const expires = toDate(d.expiresAt);
  return !expires || expires.getTime() > now.getTime();
};

const providerOf = (u: Pick<UserRecord, 'providerData'>, profile?: DocumentData) => {
  if (profile?.authProvider === 'google' || profile?.authProvider === 'password') {
    return profile.authProvider as AuthProviderName;
  }
  return u.providerData?.some((p) => p.providerId === 'google.com') ? 'google' : 'password';
};

const haircutOf = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (v && typeof v === 'object') {
    for (const k of ['style', 'sides', 'beard', 'finish']) {
      const s = str((v as Record<string, unknown>)[k]);
      if (s) out[k] = s;
    }
  }
  return out;
};

export function toClientRecord(
  user: Pick<UserRecord, 'uid' | 'email' | 'displayName' | 'providerData' | 'metadata'>,
  profile: DocumentData | undefined,
  appointments: ClientAppointment[],
  rewards: number,
): ClientRecord {
  const created =
    toDate(profile?.createdAt) ??
    (user.metadata?.creationTime ? new Date(user.metadata.creationTime) : null);
  const loyalty = profile?.loyalty as { stamps?: unknown } | undefined;
  return {
    uid: user.uid,
    name: str(profile?.displayName) || str(user.displayName) || 'Sin nombre',
    email: str(profile?.email) || str(user.email),
    phone: str(profile?.phone) || null,
    memberCode: str(profile?.memberCode) || null,
    provider: providerOf(user, profile),
    createdAt: created ? laPazDateKey(created) : null,
    incomplete: !profile,
    stamps: typeof loyalty?.stamps === 'number' ? loyalty.stamps : 0,
    rewards,
    haircutProfile: haircutOf(profile?.haircutProfile),
    stats: clientStats(appointments),
  };
}

async function readCutsRequired(db: Firestore): Promise<number> {
  const v = (await db.doc('business_config/loyalty').get()).get('cutsRequired') as unknown;
  return typeof v === 'number' && v > 0 ? v : DEFAULT_CUTS_REQUIRED;
}

async function listAuthClients(auth: Pick<Auth, 'listUsers'>): Promise<UserRecord[]> {
  const out: UserRecord[] = [];
  let token: string | undefined;
  do {
    const page = await auth.listUsers(1000, token);
    out.push(...page.users.filter((u) => !isBarber(u)));
    token = page.pageToken;
  } while (token);
  return out;
}

const group = <T>(items: T[], key: (t: T) => string) => {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    if (!k) continue;
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return map;
};

/** `getAdminClients`: totales del universo completo y una página filtrada (D3). */
export async function listAdminClients(
  db: Firestore,
  auth: Pick<Auth, 'listUsers'>,
  input: AdminClientsInput,
  now = new Date(),
) {
  const [users, profiles, appointments, rewards, cutsRequired] = await Promise.all([
    listAuthClients(auth),
    db.collection('users').get(),
    db.collection('appointments').where('status', 'in', ['completed', 'cancelled']).get(),
    db.collection('rewards').where('status', '==', 'available').get(),
    readCutsRequired(db),
  ]);
  const profileOf = new Map(profiles.docs.map((d) => [d.id, d.data()]));
  const apptsOf = group(
    appointments.docs.map((d) => toClientAppointment(d.data())),
    (a) => a.clientId,
  );
  const rewardsOf = new Map<string, number>();
  for (const r of rewards.docs) {
    const data = r.data();
    const uid = str(data.userId);
    if (uid && rewardAvailable(data, now)) rewardsOf.set(uid, (rewardsOf.get(uid) ?? 0) + 1);
  }
  const clients = users.map((u) =>
    toClientRecord(u, profileOf.get(u.uid), apptsOf.get(u.uid) ?? [], rewardsOf.get(u.uid) ?? 0),
  );
  const monthKey = laPazDateKey(now).slice(0, 7);
  return {
    totals: clientTotals(clients, monthKey),
    cutsRequired,
    ...pageClients(clients, input, monthKey),
  };
}

/** Estados que cuentan en "Últimas citas" (las canceladas, salvo las liberadas en el pago). */
const HISTORY = new Set(['confirmed', 'payment_review', 'completed', 'no_show', 'cancelled']);

export function recentAppointments(appointments: ClientAppointment[]) {
  const shown = appointments
    .filter((a) => HISTORY.has(a.status) && !(a.status === 'cancelled' && a.released))
    .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  return {
    count: shown.length,
    items: shown.slice(0, RECENT_APPOINTMENTS).map((a) => ({
      date: a.date,
      startTime: a.startTime,
      serviceName: a.serviceName,
      barberName: a.barberName,
      price: a.price,
      status: a.status,
      stars: a.stars,
    })),
  };
}

/** `getAdminClient`: ficha de un cliente (D4). */
export async function getAdminClientDetail(
  db: Firestore,
  auth: Pick<Auth, 'getUser'>,
  uid: string,
  now = new Date(),
) {
  let user: UserRecord;
  try {
    user = await auth.getUser(uid);
  } catch {
    throw new BookingError('not-found', 'No encontramos a este cliente.');
  }
  if (isBarber(user)) throw new BookingError('not-found', 'No encontramos a este cliente.');
  const [profile, appointments, rewards, cutsRequired] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    db.collection('appointments').where('clientId', '==', uid).get(),
    db.collection('rewards').where('userId', '==', uid).get(),
    readCutsRequired(db),
  ]);
  const appts = appointments.docs.map((d) => toClientAppointment(d.data()));
  const available = rewards.docs.filter((r) => rewardAvailable(r.data(), now)).length;
  const client = toClientRecord(
    user,
    profile.exists ? profile.data() : undefined,
    appts,
    available,
  );
  const recent = recentAppointments(appts);
  return {
    uid: client.uid,
    name: client.name,
    email: client.email,
    phone: client.phone,
    memberCode: client.memberCode,
    provider: client.provider,
    createdAt: client.createdAt,
    incomplete: client.incomplete,
    stats: client.stats,
    stamps: client.stamps,
    cutsRequired,
    rewards: client.rewards,
    haircutProfile: client.haircutProfile,
    appointmentsCount: recent.count,
    appointments: recent.items,
  };
}
