/**
 * Control de acceso por rol de las Cloud Functions llamables.
 * Spec: openspec/specs/admin/spec.md · Diseño: rol-y-acceso-admin D7.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

/** Lo mínimo de una llamada que usan los controles (facilita los tests). */
export interface CallerRequest {
  auth?: { uid: string; token: Record<string, unknown> } | null;
}

export interface BarberActor {
  barberId: string;
  adminId: string | null;
}

const BARBER_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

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

/**
 * Cliente o visitante (login-antes-de-pagar D5): sin sesión devuelve `null`; un barbero no entra.
 */
export function optionalClient(request: CallerRequest): string | null {
  if (!request.auth?.uid) return null;
  return requireClient(request);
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

/**
 * Permite actuar al barbero dueño o al admin indicando `barberId` en la carga (AD9).
 * Cuando actúa como admin devuelve `adminId` no nulo para auditar en `adminLog`.
 */
export function requireBarberOrAdmin(request: CallerRequest, data: unknown): BarberActor {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Inicia sesión.');
  const rawBarberId = (data as { barberId?: unknown } | null)?.barberId;
  if (rawBarberId !== undefined && rawBarberId !== null) {
    if (typeof rawBarberId !== 'string' || !BARBER_ID_RE.test(rawBarberId)) {
      throw new HttpsError('invalid-argument', 'Barbero inválido.');
    }
    if (request.auth?.token.admin !== true) {
      throw new HttpsError(
        'permission-denied',
        'Solo el administrador puede gestionar otro barbero.',
      );
    }
    return { barberId: rawBarberId, adminId: uid };
  }
  return { barberId: requireBarber(request), adminId: null };
}

/**
 * Resuelve el actor para operaciones sobre una cita (`completeAppointment`, `markNoShow`, etc.):
 * si el llamante tiene `admin: true` (sin ser el barbero de la cita, o pidiendo `asAdmin`), lee
 * `appointments/{id}.barberId` y devuelve `adminId` para auditar en `adminLog`.
 */
export async function resolveActorForAppointment(
  db: Pick<Firestore, 'doc'>,
  request: CallerRequest,
  appointmentId: string,
  asAdmin = false,
): Promise<BarberActor> {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Inicia sesión.');
  const token = request.auth?.token ?? {};
  const isBarber =
    token.role === 'barber' && typeof token.barberId === 'string' && Boolean(token.barberId);
  if (token.admin !== true) {
    return { barberId: requireBarber(request), adminId: null };
  }
  const snap = await db.doc(`appointments/${appointmentId}`).get();
  if (!snap.exists) throw new HttpsError('not-found', 'No encontramos esa cita.');
  const targetBarber: unknown = snap.get('barberId');
  if (typeof targetBarber !== 'string' || !targetBarber) {
    throw new HttpsError('not-found', 'No encontramos el barbero de esa cita.');
  }
  if (isBarber && !asAdmin && targetBarber === String(token.barberId)) {
    return { barberId: targetBarber, adminId: null };
  }
  return { barberId: targetBarber, adminId: uid };
}
