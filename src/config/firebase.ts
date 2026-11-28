/**
 * Inicialización única del cliente de Firebase para Grizzly Barber.
 *
 * La configuración se lee solo de variables de entorno (ver `.env.example`).
 * Si falta una variable obligatoria, la app se detiene con un error que la nombra.
 *
 * Este módulo solo carga Auth (necesario al arrancar). Firestore y Functions están en
 * `./firestore` y `./functions` para que se descarguen solo cuando una pantalla los use.
 *
 * Spec: openspec/specs/platform-architecture/spec.md
 */
import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

const REQUIRED_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

/**
 * Construye la configuración de Firebase a partir de las variables de entorno.
 * Lanza un error que nombra las variables faltantes en lugar de arrancar con una configuración incompleta.
 */
export function readFirebaseEnv(env: ImportMetaEnv): FirebaseOptions {
  const missing = REQUIRED_ENV_VARS.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `[firebase] Faltan variables de entorno obligatorias: ${missing.join(', ')}. ` +
        'Defínelas en tu .env (ver .env.example).',
    );
  }

  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
  };
}

export const app: FirebaseApp = initializeApp(readFirebaseEnv(import.meta.env));
export const auth: Auth = getAuth(app);
