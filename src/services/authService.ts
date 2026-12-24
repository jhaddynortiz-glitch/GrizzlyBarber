/**
 * Única puerta a Firebase Auth para las pantallas (las pantallas no importan `firebase/auth`).
 * Spec: openspec/specs/auth/spec.md · Diseño: openspec/changes/iniciar-sesion/design.md D1–D6
 */
import { FirebaseError } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  setPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { auth } from '@/config/firebase';
import { clearSessionCaches } from '@/lib/sessionCache';

/** Persistencia de la sesión según "Recordarme en este equipo" (D2). */
async function applyPersistence(remember: boolean): Promise<void> {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
}

/** Recarga la app en el Inicio público (Firestore no se puede usar después de `terminate`). */
function reloadHome(): void {
  window.location.replace('/');
}

/**
 * Borra del dispositivo la caché persistente de Firestore (mis-citas-paginado-y-cache D4). Se
 * importa al usarse para no cargar Firestore al arrancar. Si falla (p. ej. otra pestaña la tiene
 * abierta), solo avisa: la sesión ya está cerrada.
 */
async function clearFirestoreCache(): Promise<void> {
  try {
    const [{ db }, { terminate, clearIndexedDbPersistence }] = await Promise.all([
      import('@/config/firestore'),
      import('firebase/firestore'),
    ]);
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (error) {
    console.warn('No se pudo borrar la caché de Firestore del dispositivo.', error);
  }
}

/**
 * Cierra la sesión actual: vacía los cachés de sesión, cierra la sesión de Auth, borra la caché
 * de Firestore del dispositivo y recarga en el Inicio, para que otra cuenta no vea datos de la
 * anterior (mis-citas-paginado-y-cache D4). Si falla el cierre de Auth, no borra ni recarga.
 */
export async function signOutUser(reload: () => void = reloadHome): Promise<void> {
  clearSessionCaches();
  await signOut(auth);
  await clearFirestoreCache();
  reload();
}

export async function signInWithEmail(
  email: string,
  password: string,
  remember: boolean,
): Promise<void> {
  await applyPersistence(remember);
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

/** Crea la cuenta con correo y guarda el nombre visible. Devuelve el `uid`. */
export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<string> {
  await applyPersistence(true);
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName: displayName.trim() });
  return user.uid;
}

/** Actualiza el nombre visible de la sesión actual (perfil-cliente-pantalla D4). */
export async function updateDisplayName(displayName: string): Promise<void> {
  if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: displayName.trim() });
}

/** Usuario con sesión activa (uid, nombre y correo), o `null`. */
export function currentUser(): {
  uid: string;
  displayName: string | null;
  email: string | null;
  /** Proveedor principal: 'password' | 'google.com' | … */
  provider: string | null;
} | null {
  const user = auth.currentUser;
  return user
    ? {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        provider: user.providerData[0]?.providerId ?? null,
      }
    : null;
}

/** Códigos con los que el usuario cerró o canceló la ventana de Google: no son errores (D3). */
const GOOGLE_CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

/** Ingreso con Google. Devuelve `false` si el usuario cerró la ventana sin completar. */
export async function signInWithGoogle(remember: boolean): Promise<boolean> {
  await applyPersistence(remember);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
    return true;
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : '';
    if (GOOGLE_CANCELLED.has(code)) return false;
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, provider);
      return true;
    }
    throw error;
  }
}

/**
 * Envía el correo de restablecimiento en español, con regreso a `/login` de la app.
 * Nunca revela si la cuenta existe (D6): "usuario no encontrado" se trata como éxito.
 * Spec: auth "Recuperación de contraseña" · Diseño: recuperar-contrasena D5
 */
export async function sendPasswordReset(email: string): Promise<void> {
  auth.languageCode = 'es';
  try {
    await sendPasswordResetEmail(auth, email.trim(), {
      url: `${window.location.origin}/login`,
    });
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'auth/user-not-found') return;
    throw error;
  }
}

const RESET_MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Ingresa un correo válido.',
  'auth/missing-email': 'Ingresa un correo válido.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/network-request-failed': 'No hay conexión. Revisa tu internet e inténtalo de nuevo.',
};

/** Mensaje en español para errores al pedir el enlace de restablecimiento (recuperar-contrasena D5). */
export function resetErrorMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  return RESET_MESSAGES[code] ?? 'No pudimos enviar el enlace. Inténtalo de nuevo.';
}

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'Correo o contraseña incorrectos.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos o restablece tu contraseña.',
  'auth/network-request-failed': 'No hay conexión. Revisa tu internet e inténtalo de nuevo.',
  'auth/user-disabled': 'Esta cuenta está deshabilitada. Contacta a la barbería.',
};

/** Mensaje en español para un error de Firebase Auth (D5). */
export function authErrorMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  return MESSAGES[code] ?? 'No pudimos iniciar sesión. Inténtalo de nuevo.';
}

const REGISTER_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'Ya existe una cuenta con este correo.',
  'auth/weak-password': 'La contraseña debe tener al menos 8 caracteres.',
  'auth/invalid-email': 'Ingresa un correo válido.',
  'auth/network-request-failed': 'No hay conexión. Revisa tu internet e inténtalo de nuevo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'permission-denied': 'No pudimos guardar tu perfil. Inténtalo de nuevo.',
};

/** Mensaje en español para errores del registro (crear-cuenta D6). */
export function registerErrorMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  return REGISTER_MESSAGES[code] ?? 'No pudimos crear tu cuenta. Inténtalo de nuevo.';
}

export function isEmailAlreadyInUse(error: unknown): boolean {
  return error instanceof FirebaseError && error.code === 'auth/email-already-in-use';
}
