/**
 * Arma los agregados diarios de citas del panel, `metrics_daily/{día}.bookings`
 * (metricas-con-agregados-diarios D5): uno por día desde la primera cita hasta ayer. Lee las
 * citas una sola vez y escribe SOLO el campo `bookings` (no toca el embudo). Idempotente.
 *
 *   npm run backfill-bookings-daily                 # dev: solo muestra el resumen
 *   npm run backfill-bookings-daily -- --apply      # dev: escribe
 *   npm run backfill-bookings-daily:prod            # producción: resumen
 *   npm run backfill-bookings-daily:prod -- --apply # producción: pide confirmación y escribe
 *
 * Usa el mismo cálculo que functions, compilado en functions/lib (el comando npm compila antes).
 */
import { FieldValue } from 'firebase-admin/firestore';
import { backfillDays, parseBackfillArgs } from './lib/bookings-daily.mjs';
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import { chunks } from './lib/reset-plan.mjs';

const { apply } = parseBackfillArgs(process.argv.slice(2));
const { aggregateByDay, emptyDay, METRICS_DAILY } =
  await import('../functions/lib/admin/dailyBookings.js');
const { addDays, laPazDateKey } = await import('../functions/lib/booking/time.js');

const { initAdmin } = await import('./admin.mjs');
const { db, projectId } = initAdmin();

const snap = await db.collection('appointments').orderBy('date').get();
const appointments = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
const yesterday = addDays(laPazDateKey(new Date()), -1);
const days = backfillDays(
  appointments.map((a) => a.date),
  yesterday,
  addDays,
);
const byDay = aggregateByDay(appointments.filter((a) => a.date <= yesterday));
const cuts = days.reduce((n, d) => n + (byDay.get(d)?.cuts ?? 0), 0);

console.log(`Proyecto: ${projectId}`);
console.log(`  citas: ${snap.size}`);
console.log(
  days.length
    ? `  días a escribir: ${days.length} (${days[0]} … ${yesterday}), ${cuts} cortes cobrados`
    : '  No hay citas anteriores a hoy: nada que escribir.',
);
console.log('  Solo se escribe el campo bookings de metrics_daily; el embudo no se toca.');

if (!apply || !days.length) {
  if (!apply)
    console.log('\nModo de prueba: no se escribió nada. Para escribir, agrega -- --apply');
  process.exit(0);
}
if (isProd()) await confirmProd(`escribir ${days.length} agregados diarios en ${METRICS_DAILY}`);

for (const group of chunks(days)) {
  const batch = db.batch();
  for (const day of group) {
    batch.set(
      db.doc(`${METRICS_DAILY}/${day}`),
      { bookings: byDay.get(day) ?? emptyDay(), bookingsUpdatedAt: FieldValue.serverTimestamp() },
      { mergeFields: ['bookings', 'bookingsUpdatedAt'] },
    );
  }
  await batch.commit();
}
console.log(`\n✅ ${METRICS_DAILY}: ${days.length} agregados (${days[0]} … ${yesterday}).`);
process.exit(0);
