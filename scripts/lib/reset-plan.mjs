/** Plan del borrado de datos de prueba (limpiar-datos-anteriores). Puro: sin Firebase. */

/** Ids de barberos en Firestore que no están en seed-data.json. */
export function barbersToDelete(existingIds, data) {
  const keep = new Set((data?.barbers ?? []).map((b) => b.id));
  return existingIds.filter((id) => !keep.has(id)).sort();
}

/** Parte una lista en grupos de `size` (los batches de Firestore admiten 500 operaciones). */
export function chunks(list, size = 400) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** `--confirm` escribe; sin él solo se muestra lo que se borraría. */
export function parseResetArgs(argv) {
  return { confirm: argv.includes('--confirm') };
}
