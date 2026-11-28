import { getFirestore, type Firestore } from 'firebase/firestore';
import { app } from './firebase';

/** Instancia de Firestore (módulo separado para no cargarla al arrancar la app). */
export const db: Firestore = getFirestore(app);
