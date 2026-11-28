import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const COMPLETE_ENV = {
  VITE_FIREBASE_API_KEY: 'api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'grizzly-barber.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'grizzly-barber',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
} as unknown as ImportMetaEnv;

// El módulo inicializa Firebase al importarse: se define una configuración de prueba
// para que la importación no dependa del .env del desarrollador.
beforeAll(() => {
  for (const [key, value] of Object.entries(COMPLETE_ENV)) vi.stubEnv(key, value as string);
});
afterAll(() => {
  vi.unstubAllEnvs();
});

describe('readFirebaseEnv', () => {
  it('devuelve la configuración del proyecto cuando están todas las variables', async () => {
    const { readFirebaseEnv } = await import('./firebase');
    expect(readFirebaseEnv(COMPLETE_ENV)).toMatchObject({
      apiKey: 'api-key',
      authDomain: 'grizzly-barber.firebaseapp.com',
      projectId: 'grizzly-barber',
      appId: '1:123:web:abc',
    });
  });

  it('lanza un error que nombra cada variable obligatoria faltante', async () => {
    const { readFirebaseEnv } = await import('./firebase');
    const env = {
      VITE_FIREBASE_API_KEY: 'api-key',
      VITE_FIREBASE_APP_ID: '   ',
    } as unknown as ImportMetaEnv;
    expect(() => readFirebaseEnv(env)).toThrowError(
      /VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID/,
    );
  });

  it('las variables opcionales vacías no se envían a Firebase', async () => {
    const { readFirebaseEnv } = await import('./firebase');
    const config = readFirebaseEnv({ ...COMPLETE_ENV, VITE_FIREBASE_STORAGE_BUCKET: '' });
    expect(config.storageBucket).toBeUndefined();
  });

  it('inicializa la app con la configuración del entorno al importarse', async () => {
    const { app } = await import('./firebase');
    expect(app.options.projectId).toBe('grizzly-barber');
  });
});
