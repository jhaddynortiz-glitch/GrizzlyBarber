/**
 * Plan de la carga del índice de clientes (clientes-paginacion-y-contadores D5). Puro: sin
 * Firebase. Compara las filas calculadas con las que ya existen en `adminClients`.
 */

/** `--apply` escribe; sin él solo se muestra el resumen. */
export function parseBackfillArgs(argv) {
  return { apply: argv.includes('--apply') };
}

/** JSON con las claves ordenadas, sin `updatedAt`, para comparar filas. */
function stable(row) {
  const rest = { ...row };
  delete rest.updatedAt;
  return JSON.stringify(rest, Object.keys(rest).sort());
}

/**
 * @param {Map<string, object>} existing filas actuales de `adminClients`
 * @param {Map<string, object>} built filas recalculadas desde Auth, perfiles, citas y premios
 * @returns {{ create: string[], update: string[], same: string[], remove: string[] }}
 */
export function planBackfill(existing, built) {
  const plan = { create: [], update: [], same: [], remove: [] };
  for (const [uid, row] of built) {
    if (!existing.has(uid)) plan.create.push(uid);
    else if (stable(existing.get(uid)) === stable(row)) plan.same.push(uid);
    else plan.update.push(uid);
  }
  for (const uid of existing.keys()) if (!built.has(uid)) plan.remove.push(uid);
  for (const list of Object.values(plan)) list.sort();
  return plan;
}

/**
 * Cambia el rol de la fila de una cuenta en `adminClients`, si existe (set-barber y
 * reset-data). Si no existe, la crea el script de carga.
 */
export async function syncClientRole(db, uid, role) {
  const ref = db.doc(`adminClients/${uid}`);
  if ((await ref.get()).exists) await ref.set({ role }, { merge: true });
}

/** Agrupa documentos por un campo (`clientId`, `userId`), ignorando los que no lo tienen. */
export function groupBy(items, field) {
  const map = new Map();
  for (const item of items) {
    const key = item?.[field];
    if (typeof key !== 'string' || !key) continue;
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}
