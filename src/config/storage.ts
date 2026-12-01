import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { app } from './firebase';

/** Firebase Storage: comprobantes de pago (pago-qr-estatico-bnb). Módulo separado para cargarlo solo al usarlo. */
export const storage: FirebaseStorage = getStorage(app);
