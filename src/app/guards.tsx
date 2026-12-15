import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useProfileStatus } from '@/store/profileStatus';
import { useSession } from '@/store/session';
import { resolveRedirect, type RouteArea } from './redirect';
import { SplashScreen } from './SplashScreen';

/** Muestra `children` solo si la sesión corresponde al área; si no, redirige (D3). */
export function RouteGuard({ area, children }: { area: RouteArea; children: ReactNode }) {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.role);
  const isAdmin = useSession((s) => s.isAdmin);
  const holdRedirect = useSession((s) => s.holdRedirect);
  const location = useLocation();
  const decision = resolveRedirect(
    status,
    role,
    area,
    location.pathname + location.search,
    holdRedirect,
    isAdmin,
  );

  if (decision.type === 'wait') return <SplashScreen />;
  if (decision.type === 'redirect') return <Navigate to={decision.to} replace />;
  return <>{children}</>;
}

/**
 * Cliente sin perfil (p. ej. entró con Google desde el login) → completar perfil antes de usar
 * Reservar, Mis Citas o Perfil. Si la consulta falla, deja pasar (las pantallas manejan el error).
 */
export function ProfileGate({ children }: { children: ReactNode }) {
  const uid = useSession((s) => (s.role === 'client' ? (s.user?.uid ?? null) : null));
  const { uid: checkedUid, status, check } = useProfileStatus();
  const location = useLocation();

  useEffect(() => {
    if (uid) check(uid);
  }, [uid, check]);

  if (!uid) return <>{children}</>;
  if (checkedUid !== uid || status === 'checking' || status === null) return <SplashScreen />;
  if (status === 'missing') {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/completar-perfil?redirect=${redirect}`} replace />;
  }
  return <>{children}</>;
}
