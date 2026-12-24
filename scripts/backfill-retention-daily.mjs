/**
 * Arma las fotos diarias de la retención de Demanda, `retention_daily`
 * (demanda-sin-leer-historial D5): una por día desde la primera visita hasta ayer, y
 * `retention_daily/meta.since`. Lee las citas completadas una sola vez y escribe SOLO en
 * `retention_daily`. Idempotente: se puede repetir (también repara fotos viejas).
 *
 *   npm run backfill-retention-daily                 # dev: solo muestra el resumen
 *   npm run backfill-retention-daily -- --apply      # dev: escribe
 *   npm run backfill-retention-daily:prod            # producción: resumen
 *   npm run backfill-retention-daily:prod -- --apply # producción: pide confirmación y escribe
 *
 * Usa el mismo cálculo que functions, compilado en functions/lib (el comando npm compila antes).
 */
import { FieldValue } from 'firebase-admin/firestore';
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import { chunks } from './lib/reset-plan.mjs';
import { parseBackfillArgs, snapshotRange, visitDatesByClient } from './lib/retention-daily.mjs';

const { apply } = parseBackfillArgs(process.argv.slice(2));
const { snapshotsFromVisits, RETENTION_DAILY } =
  await import('../functions/lib/admin/retention.js');
const { addDays, laPazDateKey } = await import('../functions/lib/booking/time.js');

const { initAdmin } = await import('./admin.mjs');
const { db, projectId } = initAdmin();

const completed = await db.collection('appointments').where('status', '==', 'completed').get();
const clients = visitDatesByClient(completed.docs.map((d) => d.data()));
const { since, to } = snapshotRange(clients, addDays(laPazDateKey(new Date()), -1));
const snapshots = snapshotsFromVisits(clients, since, to);
const last = snapshots.get(to);

console.log(`Proyecto: ${projectId}`);
console.log(`  citas completadas: ${completed.size} · clientes con visita: ${clients.length}`);
console.log(`  fotos a escribir: ${snapshots.size} (${since} … ${to})`);
console.log(
  `  foto de ayer: ${last.total} clientes, ${last.active} activos, frecuencia ${last.gaps ? Math.round(last.span / last.gaps) : '—'} días`,
);
console.log('  Solo se escribe en retention_daily; el resto de los datos no se toca.');

if (!apply) {
  console.log('\nModo de prueba: no se escribió nada. Para escribir, agrega -- --apply');
  process.exit(0);
}
if (isProd()) await confirmProd(`escribir ${snapshots.size} fotos en ${RETENTION_DAILY}`);

for (const group of chunks([...snapshots])) {
  const batch = db.batch();
  for (const [day, totals] of group) {
    batch.set(db.doc(`${RETENTION_DAILY}/${day}`), {
      ...totals,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
}
await db.doc(`${RETENTION_DAILY}/meta`).set({ since, updatedAt: FieldValue.serverTimestamp() });
console.log(`\n✅ ${RETENTION_DAILY}: ${snapshots.size} fotos (${since} … ${to}) y meta.since.`);
process.exit(0);
