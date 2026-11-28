/**
 * Estado de la sesión (Firebase Auth) en un store de Zustand.
 * Spec: openspec/specs/auth/spec.md · Diseño: openspec/changes/layout-y-navegacion/design.md D2
 */
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { create } from 'zustand';

export type Role = 'client' | 'barber';
export type SessionStatus = 'loading' | 'signed-out' | 'signed-in';

export interface SessionUser {
  uid: string;
  displayName: string | null;
  email: string | null;
}

interface SessionState {
  status: SessionStatus;
  user: SessionUser | null;
  role: Role | null;
  /**
   * Mientras es `true`, las pantallas públicas (registro) no redirigen aunque haya sesión:
   * permite terminar de guardar el perfil (crear-cuenta D3).
   */
  holdRedirect: boolean;
  setHoldRedirect: (hold: boolean) => void;
  /** Actualiza datos del usuario con sesión (p. ej. el nombre recién guardado al registrarse). */
  updateUser: (changes: Partial<Omit<SessionUser, 'uid'>>) => void;
  signIn: (user: SessionUser, role: Role) => void;
  signOut: () => void;
}

export const useSession = create<SessionState>()((set) => ({
  status: 'loading',
  user: null,
  role: null,
  holdRedirect: false,
  setHoldRedirect: (holdRedirect) => set({ holdRedirect }),
  updateUser: (changes) =>
    set((state) => (state.user ? { user: { ...state.user, ...changes } } : {})),
  signIn: (user, role) => set({ status: 'signed-in', user, role }),
  signOut: () => set({ status: 'signed-out', user: null, role: null }),
}));

/** Lee el rol del custom claim `role`; cualquier otro valor (o ninguno) es cliente. */
export async function readRole(user: Pick<User, 'getIdTokenResult'>): Promise<Role> {
  const { claims } = await user.getIdTokenResult();
  return claims.role === 'barber' ? 'barber' : 'client';
}

/** Escucha los cambios de sesión de Firebase y actualiza el store. Devuelve la función para dejar de escuchar. */
export function initSession(auth: Auth): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      useSession.getState().signOut();
      return;
    }
    void readRole(user)
      .catch(() => 'client' as const)
      .then((role) =>
        useSession
          .getState()
          .signIn({ uid: user.uid, displayName: user.displayName, email: user.email }, role),
      );
  });
}
