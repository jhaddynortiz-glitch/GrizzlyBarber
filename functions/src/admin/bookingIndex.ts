/**
 * Índice de Reservas del panel (reservas-paginacion-con-cursor D1–D4).
 *
 * `adminBookings/{appointmentId}` guarda solo las citas listables, con la fila que muestra la
 * tarjeta, la marca de incidencia y las claves de búsqueda. Lo escribe solo el servidor: un
 * disparador lo recalcula al cambiar cada cita y `getAdminBookings` pagina sobre él en
 * Firestore, sin leer todo el historial. La construcción es pura y la comparten el disparador
 * y el script `backfill-admin-bookings`.
 */
import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type Query,
} from 'firebase-admin/firestore';
import { BookingError } from '../booking/store.js';
import {
  PAGE_SIZE,
  isIncident,
  isListable,
  toBookingRow,
  type AdminBookingRow,
  type AdminBookingsInput,
  type AdminBookingsPage,
} from './bookings.js';
import { MAX_KEY, addPrefixes, addWordPrefixes, fold } from './searchKeys.js';

export const BOOKING_INDEX = 'adminBookings';

/** Documento `adminBookings/{id}` (D1), sin `updatedAt`. */
export type BookingIndexRow = Omit<AdminBookingRow, 'id'> & {
  incident: boolean;
  searchKeys: string[];
};

// ── Construcción de la fila (pura) ─────────────────────────────────────────

/** Claves de búsqueda (D4): cliente y barbero por palabra; código por su comienzo. */
export function bookingSearchKeys(
  row: Pick<AdminBookingRow, 'clientName' | 'barberName' | 'code'>,
) {
  const keys = new Set<string>();
  addWordPrefixes(keys, row.clientName);
  addWordPrefixes(keys, row.barberName);
  const code = fold(row.code ?? '').replace(/^#/, '');
  if (code) {
    addPrefixes(keys, code);
    addPrefixes(keys, code.replace(/^gb-?/, ''));
  }
  keys.delete('');
  return [...keys].sort();
}

/** Texto buscado → clave de `searchKeys` (D4); "" si no hay búsqueda. */
export function normalizeBookingQuery(query: string): string {
  return fold(query).replace(/^#/, '').slice(0, MAX_KEY);
}

/** Cita → fila del índice, o `null` si no se lista (D1). */
export function buildBookingRow(
  id: string,
  data: DocumentData | undefined,
): BookingIndexRow | null {
  if (!data) return null;
  const row = toBookingRow(id, data);
  if (!isListable(row)) return null;
  const indexed: BookingIndexRow & { id?: string } = {
    ...row,
    incident: isIncident(row),
    searchKeys: bookingSearchKeys(row),
  };
  delete indexed.id;
  return indexed;
}

/** ¿Esta escritura de una cita cambia su fila del índice? (D2) */
export const bookingRowChanged = (
  id: string,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
) => JSON.stringify(buildBookingRow(id, before)) !== JSON.stringify(buildBookingRow(id, after));

// ── Escritura (D2) ─────────────────────────────────────────────────────────

const rowRef = (db: Firestore, id: string) => db.doc(`${BOOKING_INDEX}/${id}`);

/**
 * Relee la cita y reemplaza su fila, o la borra si ya no se lista o no existe. Idempotente y
 * tolerante al orden de los eventos: siempre escribe el estado actual.
 */
export async function rebuildBookingRow(db: Firestore, id: string): Promise<'written' | 'deleted'> {
  const snap = await db.doc(`appointments/${id}`).get();
  const row = buildBookingRow(id, snap.exists ? snap.data() : undefined);
  if (!row) {
    await rowRef(db, id).delete();
    return 'deleted';
  }
  await rowRef(db, id).set({ ...row, updatedAt: FieldValue.serverTimestamp() });
  return 'written';
}

// ── Lista paginada (D3) ────────────────────────────────────────────────────

type StoredRow = Partial<BookingIndexRow> & { updatedAt?: unknown };

/** Fila guardada → fila de la lista, sin los campos propios del índice. */
function toListItem(id: string, stored: StoredRow): AdminBookingRow {
  const row = { ...stored };
  delete row.incident;
  delete row.searchKeys;
  delete row.updatedAt;
  return { ...(row as Omit<AdminBookingRow, 'id'>), id };
}

/** `getAdminBookings`: una página de 20 desde el índice y los conteos con `count()`. */
export async function listAdminBookings(
  db: Firestore,
  input: AdminBookingsInput,
): Promise<AdminBookingsPage> {
  const rows = db.collection(BOOKING_INDEX);
  const count = async (q: Query) => (await q.count().get()).data().count;

  let q: Query = rows;
  if (input.filter === 'incidents') q = q.where('incident', '==', true);
  if (input.filter === 'cancelled') q = q.where('status', '==', 'cancelled');
  if (input.filter === 'no_show') q = q.where('status', '==', 'no_show');
  const key = normalizeBookingQuery(input.query);
  if (key) q = q.where('searchKeys', 'array-contains', key);
  q = q.orderBy('date', 'desc').orderBy('startTime', 'desc');
  if (input.cursor) {
    const last = await rowRef(db, input.cursor).get();
    if (!last.exists) {
      throw new BookingError('precondition', 'La lista cambió. Pulsa Actualizar.');
    }
    q = q.startAfter(last);
  }

  const [page, paymentReview, refundPending] = await Promise.all([
    q.limit(PAGE_SIZE + 1).get(),
    count(rows.where('status', '==', 'payment_review')),
    count(rows.where('depositStatus', '==', 'refund_pending')),
  ]);

  const docs = page.docs.slice(0, PAGE_SIZE);
  const items = docs.map((d) => toListItem(d.id, d.data() as StoredRow));
  return {
    items,
    nextCursor: page.docs.length > PAGE_SIZE ? docs[docs.length - 1].id : null,
    counts: { paymentReview, refundPending },
  };
}
