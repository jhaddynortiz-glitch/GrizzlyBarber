import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { app } from './firebase';

/**
 * Instancia de Firestore (módulo separado para no cargarla al arrancar la app), con caché
 * persistente en el dispositivo compartida entre pestañas (mis-citas-paginado-y-cache D4). Si el
 * navegador no permite IndexedDB, Firestore sigue con la caché en memoria. Se borra al cerrar
 * sesión (`signOutUser`).
 */
export const db: Firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
