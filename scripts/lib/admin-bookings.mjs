/**
 * Carga del índice de Reservas del panel (reservas-paginacion-con-cursor D5). Puro: sin
 * Firebase. El plan (crear, actualizar, sin cambios, borrar) es el mismo de `adminClients`.
 */
export { parseBackfillArgs, planBackfill } from './admin-clients.mjs';

/**
 * Filas de `adminBookings` de las citas listables.
 * @param {{ id: string, data: object }[]} appointments
 * @param {(id: string, data: object) => object | null} buildBookingRow constructor de functions/lib
 * @returns {Map<string, object>}
 */
export function bookingRows(appointments, buildBookingRow) {
  const rows = new Map();
  for (const { id, data } of appointments) {
    const row = buildBookingRow(id, data);
    if (row) rows.set(id, row);
  }
  return rows;
}
