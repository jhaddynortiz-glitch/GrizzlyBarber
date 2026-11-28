import fs from 'node:fs';
import path from 'node:path';

/** Lee `.env` (sin dependencias) y devuelve sus variables, priorizando las del entorno. */
export function loadEnv(cwd = process.cwd()) {
  const env = {};
  const envPath = path.resolve(cwd, '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match) env[match[1]] = match[2];
    }
  }
  return { ...env, ...process.env };
}
