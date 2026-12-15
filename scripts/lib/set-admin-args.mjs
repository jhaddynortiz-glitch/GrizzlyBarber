/** Interpreta los argumentos de `npm run set-admin -- <correo> [--remove]` (rol-y-acceso-admin D4). */
export function parseSetAdminArgs(argv) {
  const remove = argv.includes('--remove');
  const [email] = argv.filter((a) => !a.startsWith('--'));
  if (!email) return { error: 'Uso: npm run set-admin -- <correo> [--remove]' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: `Correo inválido: ${email}` };
  return { email, remove };
}

/**
 * Claims con o sin el acceso admin (`admin: true`). Conserva el rol base (`role`, `barberId`) y
 * cualquier otro claim: un barbero puede ser admin y sigue siendo barbero.
 * Quitar el acceso a quien no lo tiene devuelve `{ error }` para que el script no toque nada.
 */
export function adminClaims(current, on) {
  const claims = { ...(current ?? {}) };
  if (on) return { claims: { ...claims, admin: true } };
  if (claims.admin !== true) return { error: 'Este usuario no es admin.' };
  delete claims.admin;
  return { claims };
}
