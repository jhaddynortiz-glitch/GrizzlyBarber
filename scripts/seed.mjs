/**
 * Carga servicios, barberos y los datos de la barbería (business_config/shop) desde scripts/seed-data.json (modelo-firestore-y-seed D6).
 *   npm run seed                # escribe en Firestore (requiere la cuenta de servicio)
 *   npm run seed -- --dry-run   # solo valida y muestra lo que haría
 * Idempotente: repetirlo actualiza por id y conserva userId, rating y cortes de los barberos.
 * Borra los servicios que ya no estén en seed-data.json (catalogo-servicios-v2).
 */
import fs from 'node:fs';
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import {
  barberDocument,
  couponDocument,
  serviceDocument,
  servicesToDelete,
  validateSeed,
} from './lib/seed-validation.mjs';

const DRY_RUN = process.argv.includes('--dry-run');
const data = JSON.parse(fs.readFileSync(new URL('./seed-data.json', import.meta.url), 'utf8'));

const errors = validateSeed(data);
if (errors.length > 0) {
  console.error('❌ seed-data.json tiene errores; no se escribió nada:\n');
  for (const error of errors) console.error(`  • ${error}`);
  process.exit(1);
}

console.log(`✔ Datos válidos: ${data.services.length} servicios, ${data.barbers.length} barberos.`);

if (DRY_RUN) {
  for (const s of data.services) console.log(`  (simulación) services/${s.id} — ${s.name}`);
  for (const b of data.barbers) {
    console.log(
      `  (simulación) barbers/${b.id} — ${b.name} (${Object.keys(b.offerings).length} servicios)`,
    );
  }
  console.log('  (simulación) se borrarán los servicios de Firestore que no estén en la lista.');
  console.log(`  (simulación) business_config/shop — ${data.shop.address}, ${data.shop.city}`);
  for (const c of data.coupons ?? []) console.log(`  (simulación) coupons/${c.code} — ${c.label}`);
  console.log('\nEjecuta sin --dry-run para escribir en Firestore.');
  process.exit(0);
}

if (isProd()) await confirmProd('cargar el catálogo (y borrar servicios que no estén en la lista)');
const { initAdmin } = await import('./admin.mjs');
const { db, projectId } = initAdmin();
const batch = db.batch();

// Los servicios que ya no están en seed-data.json se borran; las citas guardan su nombre.
const existing = (await db.collection('services').get()).docs.map((d) => d.id);
for (const id of servicesToDelete(existing, data)) {
  batch.delete(db.collection('services').doc(id));
  console.log(`  － borrado: services/${id}`);
}
for (const service of data.services) {
  batch.set(db.collection('services').doc(service.id), serviceDocument(service), { merge: true });
}
for (const barber of data.barbers) {
  const ref = db.collection('barbers').doc(barber.id);
  const exists = (await ref.get()).exists;
  batch.set(ref, barberDocument(barber, exists), { merge: true });
  console.log(`  ${exists ? '↻ actualizado' : '＋ creado'}: barbers/${barber.id}`);
}

for (const coupon of data.coupons ?? []) {
  batch.set(db.collection('coupons').doc(coupon.code), couponDocument(coupon), { merge: true });
  console.log(`  ↻ coupons/${coupon.code} — ${coupon.label}`);
}

batch.set(db.doc('business_config/shop'), data.shop, { merge: true });
console.log(`  ↻ business_config/shop — ${data.shop.address}`);
if (data.loyalty) {
  batch.set(db.doc('business_config/loyalty'), data.loyalty, { merge: true });
  console.log(
    `  ↻ business_config/loyalty — ${data.loyalty.cutsRequired} cortes · ${data.loyalty.rewardValidityDays} días`,
  );
}

await batch.commit();
console.log(`\n✅ Seed aplicado en el proyecto ${projectId}.`);
