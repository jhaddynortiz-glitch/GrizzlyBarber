/**
 * Claves de búsqueda por inicio de palabra de los índices del panel (`adminClients`,
 * `adminBookings`): texto plegado y sus prefijos, con un máximo de `MAX_KEY` caracteres.
 */

/** Largo máximo de una clave de búsqueda. */
export const MAX_KEY = 30;

/** Sin tildes ni mayúsculas, con espacios simples. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Agrega a `keys` los prefijos de `s` (ya plegado), recortado a `MAX_KEY`. */
export function addPrefixes(keys: Set<string>, s: string): void {
  const t = s.slice(0, MAX_KEY);
  for (let i = 1; i <= t.length; i++) keys.add(t.slice(0, i));
}

/** Prefijos del nombre completo y de cada una de sus palabras. */
export function addWordPrefixes(keys: Set<string>, name: string): void {
  const folded = fold(name);
  addPrefixes(keys, folded);
  for (const word of folded.split(' ')) addPrefixes(keys, word);
}
