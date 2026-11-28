/**
 * Hora de Bolivia (UTC−4, sin horario de verano), independiente de la zona del servidor.
 * Diseño: openspec/changes/pago-qr/design.md D2.
 */
const OFFSET_MS = -4 * 60 * 60_000;

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" del instante en Bolivia. */
export function laPazDateKey(instant: Date): string {
  const t = new Date(instant.getTime() + OFFSET_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Instante de una fecha "YYYY-MM-DD" y hora "HH:mm" de Bolivia. */
export function laPazInstant(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, min) - OFFSET_MS);
}

/** Suma días a una fecha "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
