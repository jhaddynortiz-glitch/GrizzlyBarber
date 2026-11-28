/**
 * ¿El cliente con sesión tiene perfil en Firestore? (perfil-cliente-pantalla: perfil obligatorio).
 * Se consulta una vez por usuario y se carga Firestore bajo demanda (fuera del arranque).
 */
import { create } from 'zustand';

export type ProfileStatus = 'checking' | 'complete' | 'missing' | 'error';

interface ProfileStatusState {
  uid: string | null;
  status: ProfileStatus | null;
  check: (uid: string) => void;
  markComplete: (uid: string) => void;
}

export const useProfileStatus = create<ProfileStatusState>()((set, get) => ({
  uid: null,
  status: null,
  check: (uid) => {
    const current = get();
    if (current.uid === uid && current.status && current.status !== 'error') return;
    set({ uid, status: 'checking' });
    void import('@/services/userProfileService')
      .then(({ getProfile }) => getProfile(uid))
      .then(
        (profile) => get().uid === uid && set({ status: profile ? 'complete' : 'missing' }),
        () => get().uid === uid && set({ status: 'error' }),
      );
  },
  markComplete: (uid) => set({ uid, status: 'complete' }),
}));
