/**
 * Carga de los agregados diarios de citas (metricas-con-agregados-diarios D5). Puro: sin
 * Firebase.
 */
export { parseBackfillArgs } from './admin-clients.mjs';

/**
 * Días a escribir: desde la primera cita hasta ayer (incluidos los días sin citas). Sin citas
 * anteriores a hoy, ninguno.
 * @param {string[]} dates fechas de las citas
 * @param {string} yesterday
 * @param {(d: string, n: number) => string} addDays
 */
export function backfillDays(dates, yesterday, addDays) {
  const first = dates.filter((d) => typeof d === 'string' && d && d <= yesterday).sort()[0];
  if (!first) return [];
  const out = [];
  for (let d = first; d <= yesterday; d = addDays(d, 1)) out.push(d);
  return out;
}
