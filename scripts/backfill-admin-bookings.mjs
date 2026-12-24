/**
 * Crea o repara el índice de Reservas del panel, `adminBookings` (reservas-paginacion-con-cursor
 * D5). Lee las citas y escribe SOLO en `adminBookings`: no modifica ni borra ningún otro dato.
 * Idempotente: se puede repetir.
 *
 *   npm run backfill-admin-bookings                 # dev: solo muestra el resumen
 *   npm run backfill-admin-bookings -- --apply      # dev: escribe
 *   npm run backfill-admin-bookings:prod            # producción: resumen
 *   npm run backfill-admin-bookings:prod -- --apply # producción: pide confirmación y escribe
 *
 * Usa la misma construcción de la fila que el disparador, compilada en functions/lib (el
 * comando npm compila antes).
 */
import { FieldValue } from 'firebase-admin/firestore';
import { bookingRows, parseBackfillArgs, planBackfill } from './lib/admin-bookings.mjs';
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import { chunks } from './lib/reset-plan.mjs';

const { apply } = parseBackfillArgs(process.argv.slice(2));
const { buildBookingRow, BOOKING_INDEX } = await import('../functions/lib/admin/bookingIndex.js');

const { initAdmin } = await import('./admin.mjs');
const { db, projectId } = initAdmin();

const [appointments, existing] = await Promise.all([
  db.collection('appointments').get(),
  db.collection(BOOKING_INDEX).get(),
]);
const built = bookingRows(
  appointments.docs.map((d) => ({ id: d.id, data: d.data() })),
  buildBookingRow,
);
const plan = planBackfill(new Map(existing.docs.map((d) => [d.id, d.data()])), built);

console.log(`Proyecto: ${projectId}`);
console.log(`  citas: ${appointments.size} (${built.size} se listan en Reservas)`);
console.log(`  filas en ${BOOKING_INDEX}: ${existing.size}`);
console.log(
  `  a crear: ${plan.create.length} · a actualizar: ${plan.update.length} · sin cambios: ${plan.same.length} · a borrar (no listables): ${plan.remove.length}`,
);
console.log('  Solo se escribe en adminBookings; el resto de los datos no se toca.');

if (!apply) {
  console.log('\nModo de prueba: no se escribió nada. Para escribir, agrega -- --apply');
  process.exit(0);
}
if (isProd()) {
  await confirmProd(
    `escribir ${plan.create.length + plan.update.length} filas y borrar ${plan.remove.length} en ${BOOKING_INDEX}`,
  );
}

const writes = [
  ...[...plan.create, ...plan.update].map((id) => ({ id, row: built.get(id) })),
  ...plan.remove.map((id) => ({ id, row: null })),
];
for (const group of chunks(writes)) {
  const batch = db.batch();
  for (const { id, row } of group) {
    const ref = db.doc(`${BOOKING_INDEX}/${id}`);
    if (row) batch.set(ref, { ...row, updatedAt: FieldValue.serverTimestamp() });
    else batch.delete(ref);
  }
  await batch.commit();
}
console.log(
  `\n✅ ${BOOKING_INDEX}: ${plan.create.length} creadas, ${plan.update.length} actualizadas, ${plan.remove.length} borradas.`,
);
process.exit(0);
