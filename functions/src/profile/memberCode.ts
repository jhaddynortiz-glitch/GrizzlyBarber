/**
 * Código de miembro único "#GZ-XXXX" (perfil-cliente-pantalla D1).
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { BookingError } from '../booking/store.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function memberCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `#GZ-${code}`;
}

/** Id de documento seguro para `memberCodes` ("#GZ-AB12" → "GZ-AB12"). */
export const memberCodeId = (code: string) => code.replace('#', '');

export async function ensureMemberCode(db: Firestore, uid: string): Promise<string> {
  const userRef = db.doc(`users/${uid}`);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = memberCode();
    try {
      return await db.runTransaction(async (tx) => {
        const user = await tx.get(userRef);
        if (!user.exists) throw new BookingError('not-found', 'Completa tu perfil primero.');
        const existing = user.get('memberCode') as unknown;
        if (typeof existing === 'string' && existing) return existing;
        tx.create(db.doc(`memberCodes/${memberCodeId(code)}`), {
          uid,
          createdAt: FieldValue.serverTimestamp(),
        });
        tx.update(userRef, { memberCode: code });
        return code;
      });
    } catch (error) {
      if (error instanceof BookingError) throw error;
      // Código ya usado (create falló): se reintenta con otro.
    }
  }
  throw new BookingError('unavailable', 'No pudimos generar tu código. Intenta de nuevo.');
}
