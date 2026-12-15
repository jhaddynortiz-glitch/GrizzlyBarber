import { useLocation } from 'react-router-dom';
import { AreaSwitchLink } from '@/components/layout/AreaSwitchLink';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { activeNavItem } from '@/components/layout/navItems';
import { ComingSoon } from '../ComingSoon';

/** Tarjeta de Trello que reemplaza cada marcador del panel. */
const CARD_BY_SECTION: Record<string, string> = {
  '/admin': '[admin] resumen-caja',
  '/admin/barberos': '[admin] gestion-barberos',
  '/admin/reservas': '[admin] reservas-y-cancelaciones',
  '/admin/usuarios': '[admin] usuarios-clientes',
  '/admin/negocio': '[admin] configuracion-del-negocio',
};

/**
 * Sección del panel todavía sin contenido (rol-y-acceso-admin D3). Negocio permite desde ya
 * volver al área del rol base y cerrar sesión, porque ahí vivirá "Cerrar sesión".
 */
export default function AdminSectionPage() {
  const { pathname } = useLocation();
  const item = activeNavItem('admin', pathname);
  const section = item?.to ?? '/admin';

  return (
    <div className="flex flex-col gap-6">
      <ComingSoon title={item?.label ?? 'Resumen'} card={CARD_BY_SECTION[section]} />
      {section === '/admin/negocio' && (
        <>
          <AreaSwitchLink to="base" />
          <SignOutButton />
        </>
      )}
    </div>
  );
}
