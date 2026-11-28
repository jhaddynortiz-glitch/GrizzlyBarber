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
}));

vi.mock('@/config/firebase', () => ({ auth: { name: 'auth-simulado' } }));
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
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
} = await import('./authService');

const fbError = (code: string) => new FirebaseError(code, code);

beforeEach(() => vi.clearAllMocks());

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
