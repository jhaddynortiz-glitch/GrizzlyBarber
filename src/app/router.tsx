import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { ProfileGate, RouteGuard } from './guards';
import {
  AdminLayout,
  BarberLayout,
  ClientLayout,
  LegalLayout,
  PublicLayout,
  RootShell,
} from './layouts';
import { page } from './lazyPage';
import { RouteErrorPage } from './RouteErrorPage';
import { SplashScreen } from './SplashScreen';

export const routes: RouteObject[] = [
  {
    element: <RootShell />,
    HydrateFallback: SplashScreen,
    // Pantalla de error propia: nunca la de React Router (recuperar-error-de-version-tras-deploy D4).
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: (
          <RouteGuard area="public">
            <PublicLayout />
          </RouteGuard>
        ),
        children: [
          { path: '/login', lazy: page(() => import('@/pages/LoginPage')) },
          { path: '/registro', lazy: page(() => import('@/pages/RegisterPage')) },
          { path: '/recuperar', lazy: page(() => import('@/pages/ForgotPasswordPage')) },
        ],
      },
      {
        // Términos y privacidad: sin guardia, para visitantes, clientes y barberos.
        element: <LegalLayout />,
        children: [
          { path: '/terminos', lazy: page(() => import('@/pages/TermsPage')) },
          { path: '/privacidad', lazy: page(() => import('@/pages/PrivacyPage')) },
        ],
      },
      {
        // Inicio: visible para visitantes (con "Iniciar sesión" en el header) y clientes.
        element: (
          <RouteGuard area="guest">
            <ClientLayout />
          </RouteGuard>
        ),
        children: [{ path: '/', lazy: page(() => import('@/pages/HomePage')) }],
      },
      {
        // Pasos 1–3 de la reserva: sin sesión ni perfil completo; el pago sí los pide
        // (login-antes-de-pagar D1).
        element: (
          <RouteGuard area="guest">
            <ClientLayout />
          </RouteGuard>
        ),
        children: [
          { path: '/reservar', lazy: page(() => import('@/pages/BookingPage')) },
          {
            path: '/reservar/servicio',
            lazy: page(() => import('@/pages/booking/ServiceStepPage')),
          },
          {
            path: '/reservar/barbero',
            lazy: page(() => import('@/pages/booking/BarberStepPage')),
          },
          {
            path: '/reservar/horario',
            lazy: page(() => import('@/pages/booking/ScheduleStepPage')),
          },
        ],
      },
      {
        element: (
          <RouteGuard area="client">
            <ProfileGate>
              <ClientLayout />
            </ProfileGate>
          </RouteGuard>
        ),
        children: [
          {
            path: '/reservar/pago',
            lazy: page(() => import('@/pages/booking/PaymentStepPage')),
          },
          {
            path: '/reservar/confirmado',
            lazy: page(() => import('@/pages/booking/ConfirmedPage')),
          },
          { path: '/citas', lazy: page(() => import('@/pages/AppointmentsPage')) },
          { path: '/perfil', lazy: page(() => import('@/pages/ProfilePage')) },
        ],
      },
      {
        element: (
          <RouteGuard area="client">
            <PublicLayout />
          </RouteGuard>
        ),
        children: [
          {
            path: '/completar-perfil',
            lazy: page(() => import('@/pages/CompleteProfilePage')),
          },
        ],
      },
      {
        path: '/barbero',
        element: (
          <RouteGuard area="barber">
            <BarberLayout />
          </RouteGuard>
        ),
        children: [
          { index: true, element: <Navigate to="agenda" replace /> },
          { path: 'agenda', lazy: page(() => import('@/pages/BarberAgendaPage')) },
          { path: 'caja', lazy: page(() => import('@/pages/CashPage')) },
          { path: 'perfil', lazy: page(() => import('@/pages/BarberProfilePage')) },
        ],
      },
      {
        path: '/admin',
        element: (
          <RouteGuard area="admin">
            <AdminLayout />
          </RouteGuard>
        ),
        // Marcadores hasta que cada tarjeta [admin] haga su pantalla (rol-y-acceso-admin D3).
        children: [
          { index: true, lazy: page(() => import('@/pages/admin/AdminSummaryPage')) },
          { path: 'barberos', lazy: page(() => import('@/pages/admin/AdminBarbersPage')) },
          {
            path: 'barberos/:barberId',
            lazy: page(() => import('@/pages/admin/AdminBarberDetailPage')),
          },
          { path: 'reservas', lazy: page(() => import('@/pages/admin/AdminBookingsPage')) },
          { path: 'usuarios', lazy: page(() => import('@/pages/admin/AdminClientsPage')) },
          { path: 'negocio', lazy: page(() => import('@/pages/admin/AdminBusinessPage')) },
        ],
      },
      ...(import.meta.env.DEV
        ? [
            {
              path: '/dev/componentes',
              lazy: page(() => import('@/components/ui/ComponentCatalog')),
            },
          ]
        : []),
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
