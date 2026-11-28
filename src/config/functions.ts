import { getFunctions, type Functions } from 'firebase/functions';
import { app } from './firebase';

const DEFAULT_FUNCTIONS_REGION = 'us-central1';

/** Instancia de Cloud Functions (módulo separado para no cargarla al arrancar la app). */
export const functions: Functions = getFunctions(
  app,
  import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || DEFAULT_FUNCTIONS_REGION,
);
