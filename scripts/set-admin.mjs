/**
 * Da (o quita) el acceso de administrador a un usuario existente (rol-y-acceso-admin D4, AD1).
 * Se suma a su rol base: un cliente o un barbero sigue siéndolo.
 *   npm run set-admin -- <correo>
 *   npm run set-admin -- <correo> --remove
 *   npm run set-admin:prod -- <correo>      (pide confirmación)
 * El usuario debe cerrar e iniciar sesión para que la app vea el nuevo rol.
 */
import { initAdmin } from './admin.mjs';
import { confirmProd } from './lib/confirm-prod.mjs';
import { isProd } from './lib/env.mjs';
import { adminClaims, parseSetAdminArgs } from './lib/set-admin-args.mjs';

const args = parseSetAdminArgs(process.argv.slice(2));
if (args.error) {
  console.error(args.error);
  process.exit(1);
}

const { auth, projectId } = initAdmin();

let user;
try {
  user = await auth.getUserByEmail(args.email);
} catch {
  console.error(
    `❌ No existe un usuario con el correo ${args.email} en ${projectId}. No se modificó nada.`,
  );
  process.exit(1);
}

const result = adminClaims(user.customClaims, !args.remove);
if (result.error) {
  console.error(`❌ ${result.error} No se modificó nada.`);
  process.exit(1);
}

if (isProd()) {
  await confirmProd(`${args.remove ? 'quitar' : 'dar'} el rol de admin a ${args.email}`);
}

await auth.setCustomUserClaims(user.uid, result.claims);

const base = result.claims.role === 'barber' ? 'barbero' : 'cliente';
console.log(
  args.remove
    ? `✅ ${args.email} ya no es admin (sigue siendo ${base}).`
    : `✅ ${args.email} ahora es admin (y sigue siendo ${base}).`,
);
console.log('ℹ️  El usuario debe cerrar sesión y volver a entrar para ver el cambio.');
