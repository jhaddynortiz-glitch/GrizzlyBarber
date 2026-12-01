/**
 * Publica como reseñas las valoraciones hechas antes de resenas-publicas (D5).
 * Idempotente: no toca las reseñas que ya existen.
 *
 *   npm run backfill-reviews          # dev
 *   npm run backfill-reviews:prod     # producción (pide confirmación)
 */
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import { chunks } from './lib/reset-plan.mjs';
import { reviewFromAppointment } from './lib/reviews.mjs';

const { initAdmin } = await import('./admin.mjs');
const { db, projectId } = initAdmin();
if (isProd()) await confirmProd('publicar las valoraciones existentes como reseñas');

const [completed, existing] = await Promise.all([
  db.collection('appointments').where('status', '==', 'completed').get(),
  db.collection('reviews').get(),
]);
const have = new Set(existing.docs.map((d) => d.id));
const pending = completed.docs
  .filter((d) => !have.has(d.id))
  .map((d) => ({ id: d.id, review: reviewFromAppointment(d.data()) }))
  .filter((x) => x.review !== null);

console.log(`Proyecto: ${projectId}`);
console.log(`  citas completadas: ${completed.size} · reseñas ya publicadas: ${existing.size}`);
for (const group of chunks(pending)) {
  const batch = db.batch();
  for (const { id, review } of group) batch.set(db.doc(`reviews/${id}`), review);
  await batch.commit();
}
console.log(`✅ Reseñas publicadas: ${pending.length}.`);
process.exit(0);
