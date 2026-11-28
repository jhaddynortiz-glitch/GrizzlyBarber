/** Interpreta los argumentos de `npm run set-barber -- <correo> <id-barbero> [--remove]`. */
export function parseSetBarberArgs(argv) {
  const remove = argv.includes('--remove');
  const [email, barberId] = argv.filter((a) => !a.startsWith('--'));
  if (!email || !barberId) {
    return { error: 'Uso: npm run set-barber -- <correo> <id-barbero> [--remove]' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: `Correo inválido: ${email}` };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(barberId)) {
    return { error: `Id de barbero inválido: ${barberId}` };
  }
  return { email, barberId, remove };
}

/**
 * Claims del usuario: rol barbero + `barberId` (agenda-barbero D1), o sin ellos al quitar el rol.
 * Conserva cualquier otro claim existente.
 */
export function barberClaims(current, barberId) {
  const claims = { ...(current ?? {}) };
  if (barberId) return { ...claims, role: 'barber', barberId };
  delete claims.role;
  delete claims.barberId;
  return claims;
}
