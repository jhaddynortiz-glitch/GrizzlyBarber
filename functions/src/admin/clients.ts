/**
 * Usuarios del panel (usuarios-clientes D1–D4): reglas de negocio de los clientes y la ficha
 * de un cliente. Solo lectura. La lista paginada vive en `clientIndex.ts`
 * (clientes-paginacion-y-contadores). Las reglas son puras: `clientStats`, `clientBadge`,
 * `returningPct`, `toClientRecord` y `rewardAvailable`.
 */
import type { Auth, UserRecord } from 'firebase-admin/auth';
import type { DocumentData, Firestore } from 'firebase-admin/firestore';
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

/** Lo que decide la insignia de un cliente. */
export interface BadgeInput {
  incomplete: boolean;
  rewards: number;
  cancelled: number;
  createdAt: string | null;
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

export function clientBadge(c: BadgeInput, monthKey: string): ClientBadge {
  if (c.incomplete) return 'incomplete';
  if (c.rewards > 0) return 'rewards';
  if (c.cancelled > 0) return 'cancelled';
  if (c.createdAt?.startsWith(monthKey)) return 'new';
  return 'stamps';
}

/** % de los clientes con 1+ cortes que tienen 2+, redondeado; null si nadie tiene cortes. */
export const returningPct = (withCuts: number, returning: number): number | null =>
  withCuts ? Math.round((100 * returning) / withCuts) : null;

// ── Entradas ───────────────────────────────────────────────────────────────

const clientsSchema = z.object({
  query: z.string().max(60).optional().default(''),
  filter: z.enum(['all', 'frequent', 'reward']).optional().default('all'),
  /** `uid` del último cliente de la página anterior; vacío para la primera. */
  cursor: z
    .string()
    .regex(/^[A-Za-z0-9_-]{0,128}$/)
    .optional()
    .default(''),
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

export const isBarber = (u: Pick<UserRecord, 'customClaims'>) => u.customClaims?.role === 'barber';

/**
 * `Timestamp` → `Date`. Se reconoce por su `toDate()` y no con `instanceof`, porque los scripts
 * usan su propia copia de firebase-admin (backfill-admin-clients).
 */
export const toDate = (v: unknown): Date | null => {
  if (v instanceof Date) return v;
  const t = v as { toDate?: unknown } | null;
  return t && typeof t.toDate === 'function' ? (t.toDate as () => Date).call(v) : null;
};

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

export async function readCutsRequired(db: Firestore): Promise<number> {
  const v = (await db.doc('business_config/loyalty').get()).get('cutsRequired') as unknown;
  return typeof v === 'number' && v > 0 ? v : DEFAULT_CUTS_REQUIRED;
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
