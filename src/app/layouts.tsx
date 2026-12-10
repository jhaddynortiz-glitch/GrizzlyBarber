import { Outlet, useLocation } from 'react-router-dom';
import { AppHeader } from '@/components/layout/AppHeader';
import { BottomNav } from '@/components/layout/BottomNav';
import { NAV_ITEMS } from '@/components/layout/navItems';
import type { Role } from '@/store/session';

/** Marco con header y barra inferior del rol (Figma 7:936, 126:24238, 36:16526). */
function RoleLayout({ userRole }: { userRole: Role }) {
  const { pathname } = useLocation();
  const isTabRoot = NAV_ITEMS[userRole].some((item) => item.to === pathname);

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader showBack={!isTabRoot} />
      <main className="mx-auto max-w-md px-5 pb-[calc(88px+env(safe-area-inset-bottom))] pt-6">
        <Outlet />
      </main>
      <BottomNav userRole={userRole} />
    </div>
  );
}

export const ClientLayout = () => <RoleLayout userRole="client" />;
export const BarberLayout = () => <RoleLayout userRole="barber" />;

/** Pantallas de acceso: sin header ni barra inferior. */
export function PublicLayout() {
  return (
    <div className="min-h-dvh bg-background">
      <main className="mx-auto max-w-md px-5 py-8">
        <Outlet />
      </main>
    </div>
  );
}

/** Páginas legales: header con "Volver" y sin barra inferior; visibles para todos (terminos-y-privacidad). */
export function LegalLayout() {
  return (
    <div className="min-h-dvh bg-background">
      <AppHeader showBack />
      <main className="mx-auto max-w-md px-5 pt-6">
        <Outlet />
      </main>
    </div>
  );
}
