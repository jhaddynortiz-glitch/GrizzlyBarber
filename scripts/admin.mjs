/**
 * Inicializa Firebase Admin con la cuenta de servicio local (modelo-firestore-y-seed D5).
 * La clave vive en `.secrets/` (excluida de git) y nunca se comparte.
 */
import fs from 'node:fs';
import path from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { loadEnv } from './lib/env.mjs';

export function initAdmin() {
  const env = loadEnv();
  const keyPath = path.resolve(env.FIREBASE_SERVICE_ACCOUNT ?? '.secrets/service-account.json');
  if (!fs.existsSync(keyPath)) {
    throw new Error(
      `No se encontró la clave de la cuenta de servicio en ${keyPath}.\n` +
        'Descárgala en Firebase → Configuración del proyecto → Cuentas de servicio y guárdala ahí.',
    );
  }
  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  const expected = env.VITE_FIREBASE_PROJECT_ID;
  if (!expected) throw new Error('Falta VITE_FIREBASE_PROJECT_ID en .env.');
  if (serviceAccount.project_id !== expected) {
    throw new Error(
      `La clave es del proyecto "${serviceAccount.project_id}" pero .env apunta a "${expected}". ` +
        'Revisa que estés usando el proyecto correcto.',
    );
  }
  const app = initializeApp({ credential: cert(serviceAccount), projectId: expected });
  console.log(
    expected === 'grizzly-barber-prod'
      ? `🔴 Proyecto: ${expected} (PRODUCCIÓN)`
      : `🟢 Proyecto: ${expected} (dev)`,
  );
  return { db: getFirestore(app), auth: getAuth(app), projectId: expected };
}
