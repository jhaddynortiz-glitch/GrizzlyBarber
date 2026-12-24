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

  it.each(['/services/', '/business_config/', '/adminLog/'])(
    'nadie escribe %s desde la app',
    (path) => {
      expect(matchBlock(firestore, path)).toMatch(/allow (read, )?write: if false;/);
    },
  );

  it('metrics_daily (embudo) es solo del servidor', () => {
    expect(matchBlock(firestore, '/metrics_daily/')).toContain('allow read, write: if false;');
  });

  it('adminClients (índice de clientes) es solo del servidor', () => {
    expect(matchBlock(firestore, '/adminClients/')).toContain('allow read, write: if false;');
  });

  it('adminBookings (índice de Reservas) es solo del servidor', () => {
    expect(matchBlock(firestore, '/adminBookings/')).toContain('allow read, write: if false;');
  });

  it('retention_daily (fotos de la retención) es solo del servidor', () => {
    expect(matchBlock(firestore, '/retention_daily/')).toContain('allow read, write: if false;');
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

  it('admin o barbero suben fotos de /services/ (imágenes < 5 MB), solo el admin borra y todos leen', () => {
    const services = matchBlock(storage, '/services/');
    expect(readRule(services)).toBe('allow read: if true;');
    const writeRule = services.match(/allow create, update[^;]*;/)?.[0] ?? '';
    expect(writeRule).toContain("request.auth.token.get('admin', false) == true");
    expect(writeRule).toContain("request.auth.token.role == 'barber'");
    expect(writeRule).toContain('5 * 1024 * 1024');
    expect(writeRule).toContain("request.resource.contentType.matches('image/.*')");
    const deleteRule = services.match(/allow delete[^;]*;/)?.[0] ?? '';
    expect(deleteRule).toContain("request.auth.token.get('admin', false) == true");
    expect(deleteRule).not.toContain('barber');
  });
});

describe('firestore.rules · celular (celular-internacional D5)', () => {
  const body = firestore.match(/function validPhone\(p\) \{([\s\S]*?)\n {4}\}/)?.[1] ?? '';
  const patterns = [...body.matchAll(/matches\('([^']+)'\)/g)].map((m) => new RegExp(m[1]));
  // Mismo orden que en la regla: E.164, "es +591", Bolivia válido.
  const validPhone = (p: string) =>
    patterns[0].test(p) && (!patterns[1].test(p) || patterns[2].test(p));

  it('la regla de perfil usa validPhone', () => {
    expect(patterns).toHaveLength(3);
    expect(firestore).toMatch(/&& validPhone\(d\.phone\)/);
  });

  it.each(['+59151234567', '+59161234567', '+59171234567', '+34612345678', '+12015550123'])(
    'acepta %s',
    (phone) => expect(validPhone(phone)).toBe(true),
  );

  it.each(['71234567', '+59141234567', '+5917123456', '+591712345678', '+0123456789', '+34 612'])(
    'rechaza %s',
    (phone) => expect(validPhone(phone)).toBe(false),
  );
});
