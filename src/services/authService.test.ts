import { FirebaseError } from 'firebase/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fb = vi.hoisted(() => ({
  setPersistence: vi.fn(() => Promise.resolve()),
  signInWithEmailAndPassword: vi.fn(() => Promise.resolve()),
  signInWithPopup: vi.fn(() => Promise.resolve()),
  signInWithRedirect: vi.fn(() => Promise.resolve()),
  sendPasswordResetEmail: vi.fn(() => Promise.resolve()),
  createUserWithEmailAndPassword: vi.fn(() => Promise.resolve({ user: { uid: 'nuevo' } })),
  updateProfile: vi.fn(() => Promise.resolve()),
  signOut: vi.fn(() => Promise.resolve()),
}));
const steps = vi.hoisted(() => [] as string[]);
const fsMock = vi.hoisted(() => ({
  terminate: vi.fn(() => {
    steps.push('terminate');
    return Promise.resolve();
  }),
  clearIndexedDbPersistence: vi.fn(() => {
    steps.push('clear');
    return Promise.resolve();
  }),
}));
vi.mock('@/config/firestore', () => ({ db: { name: 'db-simulada' } }));
vi.mock('firebase/firestore', () => fsMock);
const cachesMock = vi.hoisted(() => ({ clearSessionCaches: vi.fn() }));
vi.mock('@/lib/sessionCache', () => cachesMock);

const authMock = vi.hoisted(() => ({ name: 'auth-simulado', languageCode: null as string | null }));
vi.mock('@/config/firebase', () => ({ auth: authMock }));
vi.mock('firebase/auth', () => ({
  ...fb,
  browserLocalPersistence: 'LOCAL',
  browserSessionPersistence: 'SESSION',
  GoogleAuthProvider: class {
    setCustomParameters() {}
  },
}));

const {
  authErrorMessage,
  registerErrorMessage,
  registerWithEmail,
  resetErrorMessage,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
} = await import('./authService');

const fbError = (code: string) => new FirebaseError(code, code);

beforeEach(() => {
  vi.clearAllMocks();
  steps.length = 0;
});

describe('signOutUser (mis-citas-paginado-y-cache D4)', () => {
  it('vacía cachés, cierra sesión, borra la caché de Firestore y recarga, en ese orden', async () => {
    cachesMock.clearSessionCaches.mockImplementation(() => steps.push('caches'));
    fb.signOut.mockImplementation(() => {
      steps.push('signOut');
      return Promise.resolve();
    });
    const reload = vi.fn(() => steps.push('reload'));
    await signOutUser(reload);
    expect(steps).toEqual(['caches', 'signOut', 'terminate', 'clear', 'reload']);
    expect(fsMock.terminate).toHaveBeenCalledWith({ name: 'db-simulada' });
  });

  it('si no se puede borrar la caché, recarga igual', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fsMock.clearIndexedDbPersistence.mockRejectedValueOnce(new Error('otra pestaña'));
    const reload = vi.fn();
    await signOutUser(reload);
    expect(reload).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('si falla el cierre de sesión, no borra ni recarga', async () => {
    fb.signOut.mockRejectedValueOnce(new Error('red'));
    const reload = vi.fn();
    await expect(signOutUser(reload)).rejects.toThrow('red');
    expect(fsMock.terminate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('signInWithEmail', () => {
  it('usa persistencia local con "Recordarme" y limpia espacios del correo', async () => {
    await signInWithEmail('  carlos@ejemplo.com ', 'secreta123', true);
    expect(fb.setPersistence).toHaveBeenCalledWith(expect.anything(), 'LOCAL');
    expect(fb.signInWithEmailAndPassword).toHaveBeenCalledWith(
      expect.anything(),
      'carlos@ejemplo.com',
      'secreta123',
    );
  });

  it('usa persistencia de sesión sin "Recordarme"', async () => {
    await signInWithEmail('carlos@ejemplo.com', 'secreta123', false);
    expect(fb.setPersistence).toHaveBeenCalledWith(expect.anything(), 'SESSION');
  });
});

describe('signInWithGoogle', () => {
  it('ingresa con la ventana emergente', async () => {
    await expect(signInWithGoogle(true)).resolves.toBe(true);
    expect(fb.signInWithPopup).toHaveBeenCalledOnce();
  });

  it('si el usuario cierra la ventana no es un error', async () => {
    fb.signInWithPopup.mockRejectedValueOnce(fbError('auth/popup-closed-by-user'));
    await expect(signInWithGoogle(true)).resolves.toBe(false);
  });

  it('si el navegador bloquea la ventana usa redirección', async () => {
    fb.signInWithPopup.mockRejectedValueOnce(fbError('auth/popup-blocked'));
    await expect(signInWithGoogle(true)).resolves.toBe(true);
    expect(fb.signInWithRedirect).toHaveBeenCalledOnce();
  });

  it('propaga otros errores', async () => {
    fb.signInWithPopup.mockRejectedValueOnce(fbError('auth/network-request-failed'));
    await expect(signInWithGoogle(true)).rejects.toThrow();
  });
});

describe('sendPasswordReset', () => {
  it('no revela si la cuenta no existe', async () => {
    fb.sendPasswordResetEmail.mockRejectedValueOnce(fbError('auth/user-not-found'));
    await expect(sendPasswordReset('nadie@ejemplo.com')).resolves.toBeUndefined();
  });

  it('pide el correo en español y con regreso a /login', async () => {
    await sendPasswordReset('  carlos@ejemplo.com ');
    expect(authMock.languageCode).toBe('es');
    expect(fb.sendPasswordResetEmail).toHaveBeenCalledWith(authMock, 'carlos@ejemplo.com', {
      url: `${window.location.origin}/login`,
    });
  });

  it('propaga los demás errores', async () => {
    fb.sendPasswordResetEmail.mockRejectedValueOnce(fbError('auth/too-many-requests'));
    await expect(sendPasswordReset('carlos@ejemplo.com')).rejects.toThrow();
  });
});

describe('resetErrorMessage', () => {
  it.each([
    ['auth/invalid-email', 'Ingresa un correo válido.'],
    ['auth/too-many-requests', 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'],
    ['auth/network-request-failed', 'No hay conexión. Revisa tu internet e inténtalo de nuevo.'],
    ['auth/internal-error', 'No pudimos enviar el enlace. Inténtalo de nuevo.'],
  ])('%s → mensaje en español', (code, message) => {
    expect(resetErrorMessage(fbError(code))).toBe(message);
  });
});

describe('authErrorMessage', () => {
  it.each([
    ['auth/invalid-credential', 'Correo o contraseña incorrectos.'],
    ['auth/user-not-found', 'Correo o contraseña incorrectos.'],
    [
      'auth/too-many-requests',
      'Demasiados intentos. Espera unos minutos o restablece tu contraseña.',
    ],
    ['auth/network-request-failed', 'No hay conexión. Revisa tu internet e inténtalo de nuevo.'],
    ['auth/operation-not-allowed', 'No pudimos iniciar sesión. Inténtalo de nuevo.'],
  ])('%s → mensaje en español', (code, message) => {
    expect(authErrorMessage(fbError(code))).toBe(message);
  });
});

describe('registerWithEmail', () => {
  it('crea la cuenta, guarda el nombre y devuelve el uid', async () => {
    await expect(registerWithEmail(' Carlos ', ' carlos@ejemplo.com ', 'secreta123')).resolves.toBe(
      'nuevo',
    );
    expect(fb.createUserWithEmailAndPassword).toHaveBeenCalledWith(
      expect.anything(),
      'carlos@ejemplo.com',
      'secreta123',
    );
    expect(fb.updateProfile).toHaveBeenCalledWith({ uid: 'nuevo' }, { displayName: 'Carlos' });
  });

  it('traduce los errores del registro', () => {
    expect(registerErrorMessage(fbError('auth/email-already-in-use'))).toBe(
      'Ya existe una cuenta con este correo.',
    );
    expect(registerErrorMessage(fbError('permission-denied'))).toBe(
      'No pudimos guardar tu perfil. Inténtalo de nuevo.',
    );
  });
});
