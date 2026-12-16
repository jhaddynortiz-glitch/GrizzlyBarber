/**
 * Hora de Bolivia (UTC−4, sin horario de verano), independiente de la zona del dispositivo.
 * Equivalente a `functions/src/booking/time.ts` para mantener el corte sincronizado con el servidor.
 */
const OFFSET_MS = -4 * 60 * 60_000;

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" del instante en Bolivia (UTC−4). */
export function laPazDateKey(instant: Date): string {
  const t = new Date(instant.getTime() + OFFSET_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Instante UTC de una fecha "YYYY-MM-DD" y hora "HH:mm" en Bolivia (UTC−4). */
export function laPazInstant(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, min) - OFFSET_MS);
}

/** Suma días calendario a una fecha "YYYY-MM-DD". */
export function addLaPazDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
