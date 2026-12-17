/**
 * Bloqueos recurrentes de horas del barbero (bloquear-horas-recurrentes D1–D2).
 * La regla se aplica en `dayAvailability`, `agendaDay` y `profileDay` (D3).
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';

export const PRESET_REASONS = ['Almuerzo', 'Médico'] as const;

/** Guarda, edita o (con días u horas vacíos) elimina un bloqueo. Devuelve las citas que caen en él. */
export async function saveBlockRule(input: {
  reason: string;
  weekdays: number[];
  times: string[];
  previousReason?: string | null;
  barberId?: string;
}): Promise<{ conflicts: number }> {
  try {
    const call = httpsCallable<typeof input, { conflicts: number }>(functions, 'setBlockRule');
    return (await call(input)).data;
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied', 'functions/not-found'].includes(
        error.code,
      )
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos guardar el bloqueo. Intenta de nuevo.');
  }
}
