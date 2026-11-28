/**
 * Perfil del usuario en Firestore (`users/{uid}`).
 * Diseño: openspec/changes/crear-cuenta/design.md D1, D7.
 */
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '@/config/firestore';
import { functions } from '@/config/functions';
import type { AuthProvider, HaircutProfile, Loyalty, UserProfile } from '@/types';

/** Prefijo de Bolivia + celular de 8 dígitos que empieza en 6 o 7. */
export const BOLIVIA_MOBILE = /^[67][0-9]{7}$/;

export function toE164Bolivia(localNumber: string): string {
  return `+591${localNumber}`;
}

export interface NewUserProfile {
  displayName: string;
  email: string;
  /** Celular local de 8 dígitos (sin +591). */
  phone: string;
  authProvider: AuthProvider;
}

const toDate = (value: unknown): Date | null =>
  value && typeof (value as Timestamp).toDate === 'function' ? (value as Timestamp).toDate() : null;

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await getDoc(doc(db, 'users', uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  return {
    id: snapshot.id,
    displayName: String(data.displayName ?? ''),
    email: String(data.email ?? ''),
    phone: String(data.phone ?? ''),
    authProvider: data.authProvider === 'google' ? 'google' : 'password',
    termsAcceptedAt: toDate(data.termsAcceptedAt),
    createdAt: toDate(data.createdAt),
    loyalty: readLoyalty(data.loyalty),
    memberCode: typeof data.memberCode === 'string' ? data.memberCode : null,
    haircutProfile: readHaircutProfile(data.haircutProfile),
    reminders: { push2h: (data.reminders as { push2h?: unknown } | undefined)?.push2h === true },
  };
}

export const HAIRCUT_FIELDS = ['style', 'sides', 'beard', 'finish'] as const;
export const HAIRCUT_MAX = 60;

/** Solo las claves conocidas con texto (perfil-cliente-pantalla D2). */
export function readHaircutProfile(value: unknown): HaircutProfile {
  if (typeof value !== 'object' || value === null) return {};
  const source = value as Record<string, unknown>;
  const result: HaircutProfile = {};
  for (const field of HAIRCUT_FIELDS) {
    const text = source[field];
    if (typeof text === 'string' && text.trim()) result[field] = text.trim();
  }
  return result;
}

/** Guarda la ficha completa (los campos vacíos se omiten). */
export async function saveHaircutProfile(uid: string, profile: HaircutProfile): Promise<void> {
  const clean: HaircutProfile = {};
  for (const field of HAIRCUT_FIELDS) {
    const text = profile[field]?.trim().slice(0, HAIRCUT_MAX);
    if (text) clean[field] = text;
  }
  await updateDoc(doc(db, 'users', uid), { haircutProfile: clean });
}

/** Nombre y celular (celular local de 8 dígitos → +591). */
export async function updateContact(
  uid: string,
  displayName: string,
  localPhone: string,
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    displayName: displayName.trim(),
    phone: toE164Bolivia(localPhone),
  });
}

export async function setReminder(uid: string, push2h: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { reminders: { push2h } });
}

/** Código de miembro (lo asigna el servidor una sola vez). */
export async function ensureMemberCode(): Promise<string> {
  const call = httpsCallable<unknown, { memberCode: string }>(functions, 'ensureMemberCode');
  return (await call({})).data.memberCode;
}

/** Cantidad de servicios gratis disponibles del cliente, en vivo. */
export function watchAvailableRewards(
  uid: string,
  onChange: (count: number) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(
      collection(db, 'rewards'),
      where('userId', '==', uid),
      where('status', '==', 'available'),
    ),
    (snapshot) => onChange(snapshot.size),
    onError,
  );
}

/** Sellos guardados por el servidor; valores fuera de rango se ignoran. */
export function readLoyalty(value: unknown): Loyalty | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { stamps, totalCompletedCuts } = value as Record<string, unknown>;
  const valid = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
  return {
    stamps: valid(stamps) ? Math.min(stamps, 4) : 0,
    totalCompletedCuts: valid(totalCompletedCuts) ? totalCompletedCuts : 0,
  };
}

/** Crea el perfil (o lo completa si ya existía) con la aceptación de términos. Nunca escribe `role`. */
export async function createProfile(uid: string, profile: NewUserProfile): Promise<void> {
  if (!BOLIVIA_MOBILE.test(profile.phone)) throw new Error('Celular inválido');
  const existing = await getDoc(doc(db, 'users', uid));
  await setDoc(
    doc(db, 'users', uid),
    {
      displayName: profile.displayName.trim(),
      email: profile.email.trim(),
      phone: toE164Bolivia(profile.phone),
      authProvider: profile.authProvider,
      termsAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true },
  );
}
