import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Permisos del admin en las reglas (rol-y-acceso-admin D5, D6). Test estático: el proyecto no usa
// emulador; la evaluación real se comprueba en dev tras `npm run deploy:rules`.
const read = (file: string) => readFileSync(resolve(__dirname, '../..', file), 'utf8');
const firestore = read('firestore.rules');
const storage = read('storage.rules');

/** Cuerpo del primer `match` cuya ruta empieza por `path` (hasta su llave de cierre). */
function matchBlock(rules: string, path: string): string {
  const start = rules.indexOf(`match ${path}`);
  if (start < 0) throw new Error(`No hay regla para ${path}`);
  let depth = 0;
  // La llave que abre el bloque es la que cierra la línea del `match` (no la de `{userId}`).
  for (let i = rules.indexOf('{\n', start); i < rules.length; i++) {
    if (rules[i] === '{') depth++;
    if (rules[i] === '}' && --depth === 0) return rules.slice(start, i + 1);
  }
  throw new Error(`Regla sin cerrar: ${path}`);
}

const readRule = (block: string) => block.match(/allow read[^;]*;/)?.[0] ?? '';

describe('firestore.rules · admin', () => {
  it('define isAdmin con el claim admin: true (no con role)', () => {
    expect(firestore).toMatch(
      /function isAdmin\(\) \{\s*return isAuthenticated\(\) && request\.auth\.token\.get\('admin', false\) == true;/,
    );
    expect(firestore).not.toMatch(/token\.role == 'admin'/);
  });

  it.each(['/users/', '/appointments/', '/coupons/', '/rewards/', '/payments/'])(
    'el admin puede leer %s',
    (path) => {
      expect(readRule(matchBlock(firestore, path))).toContain('isAdmin()');
    },
  );

  it.each(['/business_config/', '/adminLog/'])('nadie escribe %s desde la app', (path) => {
    expect(matchBlock(firestore, path)).toMatch(/allow (read, )?write: if false;/);
  });

  it('adminLog no se lee desde la app', () => {
    expect(matchBlock(firestore, '/adminLog/')).toContain('allow read, write: if false;');
  });

  it('ninguna regla de escritura menciona al admin (AD2)', () => {
    const writes = firestore.match(/allow [a-z, ]*(write|create|update|delete)[^;]*;/g) ?? [];
    expect(writes.length).toBeGreaterThan(0);
    for (const rule of writes) {
      if (rule.startsWith('allow read')) continue;
      expect(rule).not.toMatch(/isAdmin\(\)|'admin'/);
    }
  });
});

describe('storage.rules · admin', () => {
  it('el admin puede leer los comprobantes, pero no subirlos', () => {
    const receipts = matchBlock(storage, '/receipts/');
    expect(readRule(receipts)).toContain("request.auth.token.get('admin', false) == true");
    expect(receipts.match(/allow create, update[^;]*;/)?.[0]).not.toContain('admin');
  });
});
