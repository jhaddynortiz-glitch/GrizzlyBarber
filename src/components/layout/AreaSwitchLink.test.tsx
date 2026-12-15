import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSession } from '@/store/session';
import { AreaSwitchLink } from './AreaSwitchLink';

const user = { uid: 'u1', displayName: 'Ana', email: null };
const renderLink = (to: 'admin' | 'base') =>
  render(
    <MemoryRouter>
      <AreaSwitchLink to={to} />
    </MemoryRouter>,
  );

beforeEach(() => useSession.getState().signOut());

describe('AreaSwitchLink', () => {
  it('sin acceso admin no muestra nada', () => {
    useSession.getState().signIn(user, 'barber');
    renderLink('admin');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('con acceso admin lleva al panel', () => {
    useSession.getState().signIn(user, 'client', true);
    renderLink('admin');
    expect(screen.getByRole('link', { name: 'Panel de administración' })).toHaveAttribute(
      'href',
      '/admin',
    );
  });

  it('desde el panel vuelve al área del rol base', () => {
    useSession.getState().signIn(user, 'client', true);
    renderLink('base');
    expect(screen.getByRole('link', { name: 'Ir a la app de cliente' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
