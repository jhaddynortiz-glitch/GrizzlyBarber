/**
 * Borra los datos de prueba (limpiar-datos-anteriores):
 *   - todas las citas (`appointments`) y los horarios ocupados o bloqueados (`slots`);
 *   - los barberos que ya no están en scripts/seed-data.json, quitando el rol de barbero
 *     a la cuenta que tenían vinculada.
 * Conserva cuentas de usuario, perfiles, pagos y recompensas.
 *
 *   npm run reset-data              # solo muestra lo que borraría
 *   npm run reset-data -- --confirm # borra (no se puede deshacer)
 */
import fs from 'node:fs';
import { barberClaims } from './lib/set-barber-args.mjs';
import { barbersToDelete, chunks, parseResetArgs } from './lib/reset-plan.mjs';

const { confirm } = parseResetArgs(process.argv.slice(2));
const data = JSON.parse(fs.readFileSync(new URL('./seed-data.json', import.meta.url), 'utf8'));

const { initAdmin } = await import('./admin.mjs');
const { auth, db, projectId } = initAdmin();

const [appointments, slots, barbers] = await Promise.all([
  db.collection('appointments').get(),
  db.collection('slots').get(),
  db.collection('barbers').get(),
]);
const oldBarbers = barbersToDelete(
  barbers.docs.map((d) => d.id),
  data,
).map((id) => barbers.docs.find((d) => d.id === id));

console.log(`Proyecto: ${projectId}`);
console.log(`  citas (appointments): ${appointments.size}`);
console.log(`  horarios (slots):     ${slots.size}`);
console.log(
  `  barberos a borrar:    ${oldBarbers.length ? oldBarbers.map((b) => b.id).join(', ') : 'ninguno'}`,
);
console.log('  Se conservan: cuentas, perfiles de clientes, pagos y recompensas.');

if (!confirm) {
  console.log('\nModo de prueba: no se borró nada. Para borrar: npm run reset-data -- --confirm');
  process.exit(0);
}

const refs = [
  ...appointments.docs.map((d) => d.ref),
  ...slots.docs.map((d) => d.ref),
  ...oldBarbers.map((d) => d.ref),
];
for (const group of chunks(refs)) {
  const batch = db.batch();
  for (const ref of group) batch.delete(ref);
  await batch.commit();
}

for (const barber of oldBarbers) {
  const uid = barber.get('userId');
  if (!uid) continue;
  try {
    const user = await auth.getUser(uid);
    if (user.customClaims?.barberId === barber.id) {
      await auth.setCustomUserClaims(uid, barberClaims(user.customClaims, null));
      console.log(`  ${user.email ?? uid} ya no es barbero (era ${barber.id}).`);
    }
  } catch {
    console.log(`  La cuenta vinculada a ${barber.id} ya no existe.`);
  }
}

console.log(
  `\n✅ Borrado: ${appointments.size} citas, ${slots.size} horarios y ${oldBarbers.length} barberos.`,
);
console.log('ℹ️  Quien perdió el rol de barbero debe cerrar sesión y volver a entrar.');
