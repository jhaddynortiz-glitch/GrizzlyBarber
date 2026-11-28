/**
 * Ficha del cliente para el barbero de la cita (perfil-cliente-pantalla D6).
 */
import type { Firestore } from 'firebase-admin/firestore';
import { BookingError } from '../booking/store.js';

export interface HaircutProfile {
  style?: string;
  sides?: string;
  beard?: string;
  finish?: string;
}

const FIELDS = ['style', 'sides', 'beard', 'finish'] as const;

/** Solo las claves conocidas con texto. */
export function cleanHaircutProfile(value: unknown): HaircutProfile {
  if (typeof value !== 'object' || value === null) return {};
  const source = value as Record<string, unknown>;
  const result: HaircutProfile = {};
  for (const field of FIELDS) {
    const text = source[field];
    if (typeof text === 'string' && text.trim()) result[field] = text.trim().slice(0, 60);
  }
  return result;
}

export async function getClientProfile(db: Firestore, barberId: string, appointmentId: string) {
  const appointment = await db.doc(`appointments/${appointmentId}`).get();
  if (!appointment.exists) throw new BookingError('not-found', 'La cita no existe.');
  if (appointment.get('barberId') !== barberId) {
    throw new BookingError('forbidden', 'La cita no es tuya.');
  }
  const clientId = appointment.get('clientId') as unknown;
  const user =
    typeof clientId === 'string' && clientId ? await db.doc(`users/${clientId}`).get() : null;
  const note = appointment.get('clientNote') as unknown;
  const code = user?.get('memberCode') as unknown;
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  return {
    // Datos actuales del perfil; los de la cita solo si el perfil no los tiene.
    name: text(user?.get('displayName')) || text(appointment.get('clientName')),
    phone: text(user?.get('phone')) || text(appointment.get('clientPhone')),
    memberCode: typeof code === 'string' ? code : null,
    haircutProfile: cleanHaircutProfile(user?.get('haircutProfile')),
    clientNote: typeof note === 'string' && note.trim() ? note : null,
  };
}
