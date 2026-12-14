import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Caché del sitio publicado (recuperar-error-de-version-tras-deploy D5).
interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

const firebase = JSON.parse(readFileSync(resolve(__dirname, '../../firebase.json'), 'utf8')) as {
  hosting: { headers?: HeaderRule[] };
};

const cacheControl = (source: string) =>
  firebase.hosting.headers
    ?.find((rule) => rule.source === source)
    ?.headers.find((header) => header.key === 'Cache-Control')?.value;

describe('firebase.json · caché de Hosting', () => {
  it('index.html y las rutas de la app sin caché del navegador', () => {
    expect(cacheControl('/index.html')).toBe('no-cache');
    expect(cacheControl('**/!(*.*)')).toBe('no-cache');
  });

  it('archivos con hash de /assets/ inmutables por un año', () => {
    expect(cacheControl('/assets/**')).toBe('public, max-age=31536000, immutable');
  });
});
