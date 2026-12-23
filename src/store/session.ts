/**
 * Estado de la sesión (Firebase Auth) en un store de Zustand.
 * Spec: openspec/specs/auth/spec.md · Diseño: openspec/changes/layout-y-navegacion/design.md D2
 */
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { create } from 'zustand';
import { clearSessionCaches } from '@/lib/sessionCache';

/** Rol base; el permiso de admin va en `isAdmin` (rol-y-acceso-admin D1). */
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
  /** Claim `admin: true`: además de su rol base, puede entrar al panel de administración. */
  isAdmin: boolean;
  /**
   * Mientras es `true`, las pantallas públicas (registro) no redirigen aunque haya sesión:
   * permite terminar de guardar el perfil (crear-cuenta D3).
   */
  holdRedirect: boolean;
  setHoldRedirect: (hold: boolean) => void;
  /** Actualiza datos del usuario con sesión (p. ej. el nombre recién guardado al registrarse). */
  updateUser: (changes: Partial<Omit<SessionUser, 'uid'>>) => void;
  signIn: (user: SessionUser, role: Role, isAdmin?: boolean) => void;
  signOut: () => void;
}

export const useSession = create<SessionState>()((set) => ({
  status: 'loading',
  user: null,
  role: null,
  isAdmin: false,
  holdRedirect: false,
  setHoldRedirect: (holdRedirect) => set({ holdRedirect }),
  updateUser: (changes) =>
    set((state) => (state.user ? { user: { ...state.user, ...changes } } : {})),
  signIn: (user, role, isAdmin = false) => set({ status: 'signed-in', user, role, isAdmin }),
  signOut: () => set({ status: 'signed-out', user: null, role: null, isAdmin: false }),
}));

export interface Access {
  role: Role;
  isAdmin: boolean;
}

/**
 * Lee los claims: `role` (solo `barber` cuenta; cualquier otro valor o ninguno es cliente) y
 * `admin: true` para el acceso al panel.
 */
export async function readAccess(user: Pick<User, 'getIdTokenResult'>): Promise<Access> {
  const { claims } = await user.getIdTokenResult();
  return { role: claims.role === 'barber' ? 'barber' : 'client', isAdmin: claims.admin === true };
}

/**
 * Escucha los cambios de sesión de Firebase y actualiza el store. Devuelve la función para dejar
 * de escuchar. Al cerrarse la sesión por cualquier vía (otra pestaña, token vencido) o al cambiar
 * de cuenta, vacía los cachés de sesión (clientes-paginacion-y-contadores D6).
 */
export function initSession(auth: Auth): () => void {
  return onAuthStateChanged(auth, (user) => {
    const previous = useSession.getState().user;
    if (!user || (previous && previous.uid !== user.uid)) clearSessionCaches();
    if (!user) {
      useSession.getState().signOut();
      return;
    }
    void readAccess(user)
      .catch((): Access => ({ role: 'client', isAdmin: false }))
      .then(({ role, isAdmin }) =>
        useSession
          .getState()
          .signIn(
            { uid: user.uid, displayName: user.displayName, email: user.email },
            role,
            isAdmin,
          ),
      );
  });
}
