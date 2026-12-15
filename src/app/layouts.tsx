import { ArrowLeft } from 'lucide-react';
import { Outlet, useLocation, useNavigate, useNavigation } from 'react-router-dom';
import { AppHeader } from '@/components/layout/AppHeader';
import { BottomNav } from '@/components/layout/BottomNav';
import { activeNavItem, NAV_ITEMS, type NavArea } from '@/components/layout/navItems';
import { focusRing } from '@/components/ui/focus';
import { useLegalBack } from '@/hooks/useLegalBack';
import { cn } from '@/lib/cn';
import { SplashScreen } from './SplashScreen';

/** Shell raíz: muestra el loader estándar durante la carga diferida de rutas. */
export function RootShell() {
  const navigation = useNavigation();

  return (
    <>
      <Outlet />
      {navigation.state === 'loading' && (
        <div className="fixed inset-0 z-50 bg-background">
          <SplashScreen />
        </div>
      )}
    </>
  );
}

/** Marco con header y barra inferior del rol (Figma 7:936, 126:24238, 36:16526). */
function RoleLayout({ userRole }: { userRole: NavArea }) {
  const { pathname } = useLocation();
  const isTabRoot = NAV_ITEMS[userRole].some((item) => item.to === pathname);
  const section = userRole === 'admin' ? activeNavItem(userRole, pathname)?.label : undefined;
  const eyebrow = userRole === 'admin' ? `Super Admin${section ? ` · ${section}` : ''}` : undefined;

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader showBack={!isTabRoot} eyebrow={eyebrow} />
      <main className="mx-auto max-w-md px-5 pb-[calc(88px+env(safe-area-inset-bottom))] pt-6">
        <Outlet />
      </main>
      <BottomNav userRole={userRole} />
    </div>
  );
}

export const ClientLayout = () => <RoleLayout userRole="client" />;
export const BarberLayout = () => <RoleLayout userRole="barber" />;
export const AdminLayout = () => <RoleLayout userRole="admin" />;

/** Pantallas de acceso: botón atrás fijo en /login (→ /) y /registro (→ /login), sin barra inferior. */
export function PublicLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const showBack = pathname === '/login' || pathname === '/registro';
  const backTarget = pathname === '/registro' ? `/login${search}` : '/';

  return (
    <div className="min-h-dvh bg-background">
      {showBack && (
        <div className="sticky top-0 z-40 bg-background/90 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-md items-center px-5">
            <button
              type="button"
              onClick={() => void navigate(backTarget)}
              aria-label="Volver"
              className={cn(
                '-ml-2.5 rounded-lg p-2.5 text-primary hover:bg-surface-low',
                focusRing,
              )}
            >
              <ArrowLeft aria-hidden className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
      <main className={cn('mx-auto max-w-md px-5 pb-8', showBack ? 'pt-2' : 'pt-8')}>
        <Outlet />
      </main>
    </div>
  );
}

/** Páginas legales: header con "Volver" y sin barra inferior; visibles para todos (terminos-y-privacidad). */
export function LegalLayout() {
  const goBack = useLegalBack();
  return (
    <div className="min-h-dvh bg-background">
      <AppHeader showBack onBack={goBack} />
      <main className="mx-auto max-w-md px-5 pt-6">
        <Outlet />
      </main>
    </div>
  );
}
