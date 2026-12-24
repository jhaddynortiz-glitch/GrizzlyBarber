/**
 * Carga de las fotos diarias de la retención (demanda-sin-leer-historial D5). Puro: sin
 * Firebase.
 */
export { parseBackfillArgs } from './admin-clients.mjs';

/** Fechas de visita distintas y ordenadas por cliente (citas completadas con cliente). */
export function visitDatesByClient(appointments) {
  const byClient = new Map();
  for (const a of appointments) {
    if (a?.status !== 'completed' || typeof a.clientId !== 'string' || !a.clientId) continue;
    if (typeof a.date !== 'string' || !a.date) continue;
    byClient.set(a.clientId, [...(byClient.get(a.clientId) ?? []), a.date]);
  }
  return [...byClient.values()].map((dates) => [...new Set(dates)].sort());
}

/**
 * Días a fotografiar: desde la primera visita hasta ayer. Sin visitas, solo ayer.
 * @returns {{ since: string, to: string }}
 */
export function snapshotRange(clients, yesterday) {
  const first = clients
    .map((d) => d[0])
    .filter(Boolean)
    .sort()[0];
  const since = first && first < yesterday ? first : yesterday;
  return { since, to: yesterday };
}
