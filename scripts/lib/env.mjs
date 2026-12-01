import fs from 'node:fs';
import path from 'node:path';

/** `--prod` en la línea de comandos: los scripts trabajan sobre producción (`.env.prod`). */
export const isProd = (argv = process.argv) => argv.includes('--prod');

function readEnvFile(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) env[match[1]] = match[2];
  }
  return env;
}

/**
 * Lee `.env` (dev) y, con `prod`, `.env.prod` encima. Las variables del entorno tienen prioridad.
 */
export function loadEnv(cwd = process.cwd(), prod = isProd()) {
  const base = readEnvFile(path.resolve(cwd, '.env'));
  const extra = prod ? readEnvFile(path.resolve(cwd, '.env.prod')) : {};
  if (prod && Object.keys(extra).length === 0) {
    throw new Error('Falta .env.prod: no se puede trabajar sobre producción.');
  }
  return { ...base, ...extra, ...process.env };
}
