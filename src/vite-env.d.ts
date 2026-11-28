/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_FUNCTIONS_REGION?: string;
  /** `mock` muestra las acciones de simulación del pago (solo proyecto de prueba). */
  readonly VITE_PAYMENT_PROVIDER?: 'mock' | 'libelula';
  /** `true` permite reservar y registrar walk-ins en horas de hoy que ya pasaron (solo pruebas). */
  readonly VITE_ALLOW_PAST_BOOKINGS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
