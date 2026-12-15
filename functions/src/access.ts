/**
 * Control de acceso por rol de las Cloud Functions llamables.
 * Spec: openspec/specs/admin/spec.md · Diseño: rol-y-acceso-admin D7.
 */
import { HttpsError } from 'firebase-functions/v2/https';

/** Lo mínimo de una llamada que usan los controles (facilita los tests). */
export interface CallerRequest {
  auth?: { uid: string; token: Record<string, unknown> } | null;
}

/**
 * Cliente con sesión: los barberos no reservan, pagan, cancelan ni valoran. El acceso admin no
 * cambia el rol base: un cliente que además es admin sigue reservando.
 */
export function requireClient(request: CallerRequest): string {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Inicia sesión para reservar.');
  if (request.auth?.token.role === 'barber') {
    throw new HttpsError('permission-denied', 'Las reservas son para clientes.');
  }
  return uid;
}

/** Barbero con claim `barberId` (agenda-barbero D1). Devuelve su `barberId`. */
export function requireBarber(request: CallerRequest): string {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Inicia sesión.');
  const barberId = request.auth.token.barberId;
  if (request.auth.token.role !== 'barber' || typeof barberId !== 'string' || !barberId) {
    throw new HttpsError('permission-denied', 'Solo el barbero puede cobrar sus citas.');
  }
  return barberId;
}

/** Acceso admin: claim `admin: true`, sea cliente o barbero (AD1, AD2). Devuelve su `uid` para `adminLog`. */
export function requireAdmin(request: CallerRequest): string {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Inicia sesión.');
  if (request.auth?.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Solo el administrador puede hacer esto.');
  }
  return uid;
}
