/**
 * Asigna (o quita) el rol de barbero a un usuario existente y lo vincula a su perfil (modelo-firestore-y-seed D7).
 *   npm run set-barber -- <correo> <id-barbero>
 *   npm run set-barber -- <correo> <id-barbero> --remove
 * El usuario debe cerrar e iniciar sesión para que la app vea el nuevo rol.
 */
import { initAdmin } from './admin.mjs';
import { syncClientRole } from './lib/admin-clients.mjs';
import { barberClaims, parseSetBarberArgs } from './lib/set-barber-args.mjs';

const args = parseSetBarberArgs(process.argv.slice(2));
if (args.error) {
  console.error(args.error);
  process.exit(1);
}

const { auth, db, projectId } = initAdmin();

let user;
try {
  user = await auth.getUserByEmail(args.email);
} catch {
  console.error(
    `❌ No existe un usuario con el correo ${args.email} en ${projectId}. No se modificó nada.`,
  );
  process.exit(1);
}

const barberRef = db.collection('barbers').doc(args.barberId);
const barber = await barberRef.get();
if (!barber.exists) {
  console.error(
    `❌ No existe el barbero "${args.barberId}" (¿ejecutaste npm run seed?). No se modificó nada.`,
  );
  process.exit(1);
}

if (args.remove) {
  await auth.setCustomUserClaims(user.uid, barberClaims(user.customClaims, null));
  if (barber.get('userId') === user.uid) await barberRef.update({ userId: null });
  await syncClientRole(db, user.uid, 'client');
  console.log(`✅ ${args.email} vuelve a ser cliente y se desvinculó de ${args.barberId}.`);
} else {
  const current = barber.get('userId');
  if (current && current !== user.uid) {
    console.error(
      `❌ El barbero "${args.barberId}" ya está vinculado a otro usuario. Usa --remove primero.`,
    );
    process.exit(1);
  }
  await auth.setCustomUserClaims(user.uid, barberClaims(user.customClaims, args.barberId));
  await barberRef.update({ userId: user.uid });
  await syncClientRole(db, user.uid, 'barber');
  console.log(`✅ ${args.email} ahora es barbero (${barber.get('name')}).`);
}
console.log('ℹ️  El usuario debe cerrar sesión y volver a entrar para ver el cambio.');
