/**
 * Crea o repara el índice de clientes del panel, `adminClients` (clientes-paginacion-y-contadores
 * D5). Lee cuentas de Auth, perfiles, citas y premios y escribe SOLO en `adminClients`: no
 * modifica ni borra ningún otro dato. Idempotente: se puede repetir.
 *
 *   npm run backfill-admin-clients                 # dev: solo muestra el resumen
 *   npm run backfill-admin-clients -- --apply      # dev: escribe
 *   npm run backfill-admin-clients:prod            # producción: resumen
 *   npm run backfill-admin-clients:prod -- --apply # producción: pide confirmación y escribe
 *
 * Usa la misma construcción de la fila que los disparadores, compilada en functions/lib (el
 * comando npm compila antes).
 */
import { FieldValue } from 'firebase-admin/firestore';
import { groupBy, parseBackfillArgs, planBackfill } from './lib/admin-clients.mjs';
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import { chunks } from './lib/reset-plan.mjs';

const { apply } = parseBackfillArgs(process.argv.slice(2));
const { buildClientRow, CLIENT_INDEX } = await import('../functions/lib/admin/clientIndex.js');
const { toClientAppointment } = await import('../functions/lib/admin/clients.js');

const { initAdmin } = await import('./admin.mjs');
const { auth, db, projectId } = initAdmin();

const accounts = [];
let token;
do {
  const page = await auth.listUsers(1000, token);
  accounts.push(...page.users);
  token = page.pageToken;
} while (token);

const [profiles, appointments, rewards, existing] = await Promise.all([
  db.collection('users').get(),
  db.collection('appointments').get(),
  db.collection('rewards').get(),
  db.collection(CLIENT_INDEX).get(),
]);
const profileOf = new Map(profiles.docs.map((d) => [d.id, d.data()]));
const apptsOf = groupBy(
  appointments.docs.map((d) => d.data()),
  'clientId',
);
const rewardsOf = groupBy(
  rewards.docs.map((d) => d.data()),
  'userId',
);

const now = new Date();
const built = new Map(
  accounts.map((u) => [
    u.uid,
    buildClientRow(
      u,
      profileOf.get(u.uid),
      (apptsOf.get(u.uid) ?? []).map(toClientAppointment),
      rewardsOf.get(u.uid) ?? [],
      now,
    ),
  ]),
);
const plan = planBackfill(new Map(existing.docs.map((d) => [d.id, d.data()])), built);
const clients = [...built.values()].filter((r) => r.role === 'client').length;

console.log(`Proyecto: ${projectId}`);
console.log(
  `  cuentas: ${accounts.length} (${clients} clientes, ${accounts.length - clients} barberos)`,
);
console.log(
  `  perfiles: ${profiles.size} · citas: ${appointments.size} · premios: ${rewards.size}`,
);
console.log(`  filas en ${CLIENT_INDEX}: ${existing.size}`);
console.log(
  `  a crear: ${plan.create.length} · a actualizar: ${plan.update.length} · sin cambios: ${plan.same.length} · a borrar (sin cuenta): ${plan.remove.length}`,
);
console.log('  Solo se escribe en adminClients; el resto de los datos no se toca.');

if (!apply) {
  console.log('\nModo de prueba: no se escribió nada. Para escribir, agrega -- --apply');
  process.exit(0);
}
if (isProd())
  await confirmProd(`escribir ${plan.create.length + plan.update.length} filas en ${CLIENT_INDEX}`);

const writes = [
  ...[...plan.create, ...plan.update].map((uid) => ({ uid, row: built.get(uid) })),
  ...plan.remove.map((uid) => ({ uid, row: null })),
];
for (const group of chunks(writes)) {
  const batch = db.batch();
  for (const { uid, row } of group) {
    const ref = db.doc(`${CLIENT_INDEX}/${uid}`);
    if (row) batch.set(ref, { ...row, updatedAt: FieldValue.serverTimestamp() });
    else batch.delete(ref);
  }
  await batch.commit();
}
console.log(
  `\n✅ ${CLIENT_INDEX}: ${plan.create.length} creadas, ${plan.update.length} actualizadas, ${plan.remove.length} borradas.`,
);
process.exit(0);
