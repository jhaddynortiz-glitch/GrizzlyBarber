/** Reglas puras de la puesta a producción: etiqueta y condiciones previas (ver AGENTS.md §8). */

/** Prefijo de las etiquetas de un deploy completo a prod: `prod-20261215-2130`. */
export const FULL_TAG_PREFIX = 'prod-';

/** Patrón de git para encontrar solo los deploys completos (no los parciales `prod-hosting-…`). */
export const FULL_TAG_PATTERN = 'prod-[0-9]*';

const pad = (n) => String(n).padStart(2, '0');

/**
 * Nombre de la etiqueta en hora de Bolivia (UTC-4, sin horario de verano).
 * `kind` vacío = deploy completo; `hosting` = deploy parcial del frontend.
 */
export function releaseTagName(date, kind = '') {
  const bo = new Date(date.getTime() - 4 * 60 * 60 * 1000);
  const stamp =
    `${bo.getUTCFullYear()}${pad(bo.getUTCMonth() + 1)}${pad(bo.getUTCDate())}` +
    `-${pad(bo.getUTCHours())}${pad(bo.getUTCMinutes())}`;
  return `${FULL_TAG_PREFIX}${kind ? `${kind}-` : ''}${stamp}`;
}

/**
 * Motivos para no desplegar: lo publicado debe ser exactamente un commit de `main` ya subido,
 * para que la etiqueta diga la verdad sobre lo que hay en prod.
 */
export function preflightProblems({ branch, dirty, head, remoteHead }) {
  const problems = [];
  if (branch !== 'main')
    problems.push(`Estás en la rama "${branch}"; a prod solo se despliega main.`);
  if (dirty) problems.push('Hay cambios sin commit; haz commit o descártalos antes de desplegar.');
  if (remoteHead && head !== remoteHead) {
    problems.push('main local y origin/main no coinciden; haz pull o push antes de desplegar.');
  }
  if (!remoteHead) problems.push('No se encontró origin/main.');
  return problems;
}
