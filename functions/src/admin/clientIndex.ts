/**
 * Índice de clientes del panel (clientes-paginacion-y-contadores D1–D4).
 *
 * `adminClients/{uid}` guarda, por cliente, lo que muestra la lista de Usuarios y sus
 * contadores. Lo escribe solo el servidor: los disparadores lo recalculan desde la fuente
 * (Auth, `users`, citas y premios) y `getAdminClients` pagina sobre él en Firestore, sin leer
 * toda la base. La construcción de la fila es pura y la comparten los disparadores y el script
 * `backfill-admin-clients`.
 */
import type { Auth, UserRecord } from 'firebase-admin/auth';
import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type Query,
} from 'firebase-admin/firestore';
import { laPazDateKey } from '../booking/time.js';
import {
  FREQUENT_CUTS,
  PAGE_SIZE,
  cancelledByClient,
  clientBadge,
  clientStats,
  isBarber,
  readCutsRequired,
  returningPct,
  rewardAvailable,
  toClientAppointment,
  toClientRecord,
  toDate,
  type AdminClientRow,
  type AdminClientsInput,
  type AuthProviderName,
  type ClientAppointment,
} from './clients.js';

export const CLIENT_INDEX = 'adminClients';
/** Largo máximo de una clave de búsqueda. */
export const MAX_KEY = 30;

export type ClientRole = 'client' | 'barber';

/** Documento `adminClients/{uid}` (D1), sin `updatedAt`. */
export interface ClientIndexRow {
  role: ClientRole;
  name: string;
  email: string;
  phone: string | null;
  memberCode: string | null;
  provider: AuthProviderName;
  /** "YYYY-MM-DD" de alta (hora de Bolivia); "" si falta, para no salir de los `orderBy`. */
  createdAt: string;
  incomplete: boolean;
  stamps: number;
  cuts: number;
  spent: number;
  cancelled: number;
  /** "YYYY-MM-DD" del último corte; "" si no tiene. */
  lastVisit: string;
  frequent: boolean;
  /** Vencimiento (ms) de cada premio vigente; 0 = sin vencimiento. */
  rewardExpiries: number[];
  rewardsNextExpiry: number | null;
  hasReward: boolean;
  nameKey: string;
  searchKeys: string[];
}

/** Cuenta de Auth reducida a lo que usa el índice. */
export type IndexUser = Pick<
  UserRecord,
  'uid' | 'email' | 'displayName' | 'providerData' | 'metadata' | 'customClaims'
>;

// ── Construcción de la fila (pura) ─────────────────────────────────────────

export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Claves de búsqueda por inicio de palabra (D4). */
export function searchKeysFor(c: {
  name: string;
  email: string;
  phone: string | null;
  memberCode: string | null;
}): string[] {
  const keys = new Set<string>();
  const prefixes = (s: string) => {
    const t = s.slice(0, MAX_KEY);
    for (let i = 1; i <= t.length; i++) keys.add(t.slice(0, i));
  };
  const name = fold(c.name);
  prefixes(name);
  for (const word of name.split(' ')) prefixes(word);
  const email = fold(c.email);
  prefixes(email);
  for (const part of email.split(/[._@-]+/)) prefixes(part);
  const digits = (c.phone ?? '').replace(/\D/g, '');
  prefixes(digits);
  if (digits.startsWith('591')) prefixes(digits.slice(3));
  const code = fold(c.memberCode ?? '').replace(/^#/, '');
  if (code) {
    keys.add(code);
    const short = code.replace(/^gz-?/, '');
    if (short) keys.add(short);
  }
  keys.delete('');
  return [...keys].sort();
}

/** Texto buscado → clave de `searchKeys` (D4); "" si no hay búsqueda. */
export function normalizeClientQuery(query: string): string {
  const q = fold(query);
  if (!q) return '';
  if (/^[+\d\s-]+$/.test(q)) return q.replace(/\D/g, '').slice(0, MAX_KEY);
  return q.replace(/^#/, '').slice(0, MAX_KEY);
}

export function statsFields(appointments: ClientAppointment[]) {
  const s = clientStats(appointments);
  return {
    cuts: s.cuts,
    spent: s.spent,
    cancelled: s.cancelled,
    lastVisit: s.lastVisit ?? '',
    frequent: s.cuts >= FREQUENT_CUTS,
  };
}

export function rewardFields(rewards: DocumentData[], now: Date) {
  const rewardExpiries = rewards
    .filter((r) => rewardAvailable(r, now))
    .map((r) => toDate(r.expiresAt)?.getTime() ?? 0)
    .sort((a, b) => a - b);
  const dated = rewardExpiries.filter((ms) => ms > 0);
  return {
    rewardExpiries,
    rewardsNextExpiry: dated.length ? dated[0] : null,
    hasReward: rewardExpiries.length > 0,
  };
}

/** Premios todavía vigentes de una fila (el trabajo diario puede no haberla recalculado). */
export const activeRewards = (row: Pick<ClientIndexRow, 'rewardExpiries'>, now: Date) =>
  (row.rewardExpiries ?? []).filter((ms) => ms === 0 || ms > now.getTime()).length;

export function buildClientRow(
  user: IndexUser,
  profile: DocumentData | undefined,
  appointments: ClientAppointment[],
  rewards: DocumentData[],
  now: Date,
): ClientIndexRow {
  const c = toClientRecord(user, profile, [], 0);
  return {
    role: isBarber(user) ? 'barber' : 'client',
    name: c.name,
    email: c.email,
    phone: c.phone,
    memberCode: c.memberCode,
    provider: c.provider,
    createdAt: c.createdAt ?? '',
    incomplete: c.incomplete,
    stamps: c.stamps,
    ...statsFields(appointments),
    ...rewardFields(rewards, now),
    nameKey: fold(c.name),
    searchKeys: searchKeysFor(c),
  };
}

// ── Qué cambios recalculan la fila (D2) ────────────────────────────────────

/** Lo de una cita que cuenta para los contadores; "" si no cuenta. */
function appointmentKey(d: DocumentData | undefined): string {
  if (!d) return '';
  const a = toClientAppointment(d);
  if (a.status === 'completed') return `completed|${a.price}|${a.date}`;
  return cancelledByClient(a) ? 'cancelled' : '';
}

/** Clientes cuya fila cambia por esta escritura de una cita. */
export function appointmentChangeUids(
  before: DocumentData | undefined,
  after: DocumentData | undefined,
): string[] {
  const from = typeof before?.clientId === 'string' ? before.clientId : '';
  const to = typeof after?.clientId === 'string' ? after.clientId : '';
  const kb = appointmentKey(before);
  const ka = appointmentKey(after);
  if (from === to) return to && kb !== ka ? [to] : [];
  return [...(from && kb ? [from] : []), ...(to && ka ? [to] : [])];
}

/** Lo de un perfil que se copia a la fila. */
function profileKey(d: DocumentData | undefined): string {
  if (!d) return 'none';
  const loyalty = d.loyalty as { stamps?: unknown } | undefined;
  return JSON.stringify([
    d.displayName,
    d.email,
    d.phone,
    d.memberCode,
    d.authProvider,
    toDate(d.createdAt)?.getTime() ?? null,
    loyalty?.stamps ?? null,
  ]);
}

export const profileChanged = (before: DocumentData | undefined, after: DocumentData | undefined) =>
  profileKey(before) !== profileKey(after);

/** Dueños de un premio antes y después de la escritura. */
export function rewardChangeUids(
  before: DocumentData | undefined,
  after: DocumentData | undefined,
): string[] {
  const ids = [before?.userId, after?.userId].filter(
    (v): v is string => typeof v === 'string' && v.length > 0,
  );
  return [...new Set(ids)];
}

// ── Escritura ──────────────────────────────────────────────────────────────

const rowRef = (db: Firestore, uid: string) => db.doc(`${CLIENT_INDEX}/${uid}`);

const isUserNotFound = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === 'auth/user-not-found';

/**
 * Recalcula la fila completa de un cliente desde la fuente y la reemplaza (D2): idempotente.
 * Si la cuenta ya no existe, borra la fila.
 */
export async function rebuildClientRow(
  db: Firestore,
  auth: Pick<Auth, 'getUser'>,
  uid: string,
  now = new Date(),
): Promise<'written' | 'deleted'> {
  let user: UserRecord;
  try {
    user = await auth.getUser(uid);
  } catch (error) {
    if (!isUserNotFound(error)) throw error;
    await rowRef(db, uid).delete();
    return 'deleted';
  }
  const [profile, appointments, rewards] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    db.collection('appointments').where('clientId', '==', uid).get(),
    db.collection('rewards').where('userId', '==', uid).get(),
  ]);
  const row = buildClientRow(
    user,
    profile.exists ? profile.data() : undefined,
    appointments.docs.map((d) => toClientAppointment(d.data())),
    rewards.docs.map((d) => d.data()),
    now,
  );
  await rowRef(db, uid).set({ ...row, updatedAt: FieldValue.serverTimestamp() });
  return 'written';
}

export async function deleteClientRow(db: Firestore, uid: string): Promise<void> {
  await rowRef(db, uid).delete();
}

/**
 * Cambia el rol de la fila al asignar o quitar el rol de barbero. Si la fila todavía no
 * existe (cuenta anterior a la carga), no hace nada: el script de carga la crea.
 */
export async function setClientRole(db: Firestore, uid: string, role: ClientRole): Promise<void> {
  const ref = rowRef(db, uid);
  if ((await ref.get()).exists) {
    await ref.set({ role, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
}

/** Trabajo diario: recalcula las filas con algún premio ya vencido. Devuelve cuántas. */
export async function refreshExpiredRewards(
  db: Firestore,
  auth: Pick<Auth, 'getUser'>,
  now = new Date(),
): Promise<number> {
  const due = await db
    .collection(CLIENT_INDEX)
    .where('rewardsNextExpiry', '<=', now.getTime())
    .get();
  for (const d of due.docs) await rebuildClientRow(db, auth, d.id, now);
  return due.size;
}

// ── Lista paginada (D3) ────────────────────────────────────────────────────

const monthStart = (now: Date) => `${laPazDateKey(now).slice(0, 7)}-01`;

/** `getAdminClients`: una página de 20 desde el índice y los totales con `count()`. */
export async function listAdminClients(db: Firestore, input: AdminClientsInput, now = new Date()) {
  const clients = db.collection(CLIENT_INDEX).where('role', '==', 'client');
  const count = async (q: Query) => (await q.count().get()).data().count;

  let q = clients;
  if (input.filter === 'frequent') q = q.where('frequent', '==', true);
  if (input.filter === 'reward') q = q.where('hasReward', '==', true);
  const key = normalizeClientQuery(input.query);
  if (key) q = q.where('searchKeys', 'array-contains', key);
  q = q.orderBy('lastVisit', 'desc').orderBy('createdAt', 'desc').orderBy('nameKey', 'asc');
  if (input.cursor) {
    const last = await rowRef(db, input.cursor).get();
    if (last.exists) q = q.startAfter(last);
  }

  const [page, total, newThisMonth, withCuts, returning, cutsRequired] = await Promise.all([
    q.limit(PAGE_SIZE + 1).get(),
    count(clients),
    count(clients.where('createdAt', '>=', monthStart(now))),
    count(clients.where('cuts', '>=', 1)),
    count(clients.where('cuts', '>=', 2)),
    readCutsRequired(db),
  ]);

  const docs = page.docs.slice(0, PAGE_SIZE);
  const monthKey = laPazDateKey(now).slice(0, 7);
  const rows: AdminClientRow[] = docs
    .map((d) => ({ uid: d.id, row: d.data() as ClientIndexRow }))
    .map(({ uid, row }) => ({ uid, row, rewards: activeRewards(row, now) }))
    // "Con premio": una fila cuyo premio venció hoy y aún no se recalculó no se muestra.
    .filter(({ rewards }) => input.filter !== 'reward' || rewards > 0)
    .map(({ uid, row, rewards }) => ({
      uid,
      name: row.name,
      memberCode: row.memberCode,
      phone: row.phone,
      cuts: row.cuts,
      spent: row.spent,
      cancelled: row.cancelled,
      stamps: row.stamps,
      rewards,
      badge: clientBadge(
        {
          incomplete: row.incomplete,
          rewards,
          cancelled: row.cancelled,
          createdAt: row.createdAt || null,
        },
        monthKey,
      ),
      incomplete: row.incomplete,
    }));

  return {
    totals: { total, newThisMonth, returningPct: returningPct(withCuts, returning) },
    cutsRequired,
    clients: rows,
    nextCursor: page.docs.length > PAGE_SIZE ? docs[docs.length - 1].id : null,
  };
}
