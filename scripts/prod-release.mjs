/**
 * Puesta a producción (AGENTS.md §8):
 *   node scripts/prod-release.mjs preflight   # main limpio y subido; muestra qué cambió desde el último deploy
 *   node scripts/prod-release.mjs tag [kind]  # etiqueta el commit desplegado y la sube (kind: hosting)
 */
import { execFileSync } from 'node:child_process';
import { FULL_TAG_PATTERN, preflightProblems, releaseTagName } from './lib/prod-release.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return '';
  }
};

const [command, kind = ''] = process.argv.slice(2);

if (command === 'preflight') {
  git('fetch', '--quiet', '--tags', 'origin');
  const problems = preflightProblems({
    branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
    dirty: git('status', '--porcelain') !== '',
    head: git('rev-parse', 'HEAD'),
    remoteHead: tryGit('rev-parse', 'origin/main'),
  });
  if (problems.length > 0) {
    console.error('❌ No se despliega a producción:');
    for (const p of problems) console.error(`  • ${p}`);
    process.exit(1);
  }
  const last = tryGit('describe', '--tags', '--abbrev=0', '--match', FULL_TAG_PATTERN);
  if (!last) {
    console.log('ℹ️  No hay un deploy completo etiquetado: no se puede comparar con prod.');
  } else {
    console.log(`Último deploy completo: ${last}. Archivos que cambian ahora:`);
    console.log(git('diff', '--stat', `${last}..HEAD`) || '  (ninguno)');
    const config = git('diff', '--name-only', `${last}..HEAD`, '--', 'scripts/seed-data.json');
    if (config) {
      console.log(
        '\n⚠️  Cambió scripts/seed-data.json: el deploy NO carga datos. ' +
          'Revisa si hay que cargar configuración en prod (AGENTS.md §8).',
      );
    }
  }
} else if (command === 'tag') {
  const tag = releaseTagName(new Date(), kind);
  git('tag', '-a', tag, '-m', `Deploy ${kind || 'completo'} a producción`);
  git('push', '--quiet', 'origin', tag);
  console.log(`🏷️  Etiqueta ${tag} creada y subida.`);
} else {
  console.error('Uso: node scripts/prod-release.mjs preflight | tag [hosting]');
  process.exit(1);
}
