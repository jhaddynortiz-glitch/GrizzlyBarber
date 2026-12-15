/**
 * Registro de acciones del admin en `adminLog` (AD4). Solo servidor.
 * Diseño: rol-y-acceso-admin D7.
 */
import {
  FieldValue,
  type DocumentReference,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';

export interface AdminAction {
  adminId: string;
  /** Qué hizo, en kebab-case (p. ej. `assign-barber`, `approve-payment`). */
  action: string;
  /** Sobre qué: ruta del documento afectado (p. ej. `barbers/b1`). */
  target: string;
  details?: Record<string, unknown>;
}

/** Documento a guardar: `at` lo pone el servidor. */
export function adminLogEntry({ adminId, action, target, details }: AdminAction) {
  return { adminId, action, target, details: details ?? {}, at: FieldValue.serverTimestamp() };
}

/**
 * Registra la acción. Con `tx`, dentro de la misma transacción que la acción (atómico);
 * sin `tx`, como una escritura aparte. Devuelve la referencia creada.
 */
export async function logAdminAction(
  db: Pick<Firestore, 'collection'>,
  action: AdminAction,
  tx?: Pick<Transaction, 'create'>,
): Promise<DocumentReference> {
  const ref = db.collection('adminLog').doc();
  if (tx) tx.create(ref, adminLogEntry(action));
  else await ref.create(adminLogEntry(action));
  return ref;
}
