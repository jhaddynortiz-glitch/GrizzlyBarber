/**
 * Mantiene el nombre y celular del cliente al día en sus citas cuando edita su perfil
 * (el cliente puede completar su nombre después de reservar; el barbero no lee `users`).
 */
import type { Firestore } from 'firebase-admin/firestore';

export interface ContactData {
  displayName?: unknown;
  phone?: unknown;
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** Datos a copiar en las citas, o `null` si no cambiaron (o no hay nada que copiar). */
export function contactChange(
  before: ContactData | undefined,
  after: ContactData | undefined,
): { clientName: string; clientPhone: string } | null {
  if (!after) return null;
  const clientName = text(after.displayName);
  const clientPhone = text(after.phone);
  if (!clientName && !clientPhone) return null;
  if (before && text(before.displayName) === clientName && text(before.phone) === clientPhone) {
    return null;
  }
  return { clientName, clientPhone };
}

/** Actualiza las citas del cliente que tengan otros datos. Devuelve cuántas cambió. */
export async function syncClientContact(
  db: Firestore,
  uid: string,
  contact: { clientName: string; clientPhone: string },
): Promise<number> {
  const snapshot = await db.collection('appointments').where('clientId', '==', uid).get();
  const stale = snapshot.docs.filter(
    (d) =>
      d.get('clientName') !== contact.clientName || d.get('clientPhone') !== contact.clientPhone,
  );
  for (let i = 0; i < stale.length; i += 400) {
    const batch = db.batch();
    for (const d of stale.slice(i, i + 400)) batch.update(d.ref, contact);
    await batch.commit();
  }
  return stale.length;
}
