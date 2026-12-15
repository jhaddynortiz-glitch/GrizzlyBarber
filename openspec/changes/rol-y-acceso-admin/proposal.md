# Proposal: rol-y-acceso-admin

Tarjeta de Trello: `[admin] rol-y-acceso-admin` (https://trello.com/c/1dIwmIXZ). Figma nuevo: Resumen · Caja `12-5575` (header y barra), `SuperAdmin-menu` `5-5077`. Reglas: `docs/producto.md` §3, §4.4, §5.7 y §6.7 (AD1, AD2, AD4).

## Why

El dueño de la barbería no tiene forma de entrar a la app como administrador: hoy solo existen los roles `client` y `barber`, y un claim `admin` se trata como cliente. Todas las tarjetas del panel (Resumen, Barberos, Reservas, Usuarios, Negocio) necesitan primero el rol, la ruta `/admin` protegida, el marco del panel y la base de seguridad (reglas, `requireAdmin`, registro de acciones). Este cambio es esa base.

## What Changes

- **Acceso admin** como permiso aparte del rol: claim `admin: true` que se suma al rol base. Un barbero puede ser admin y seguir siendo barbero; un cliente puede ser admin sin ser barbero (decisión del responsable, 2026-12-15). La sesión expone `isAdmin`.
- Script **`npm run set-admin -- <correo> [--remove]`** y `set-admin:prod` (con confirmación) que suma o quita `admin: true` con Admin SDK sin tocar el rol base. No hay pantalla para crear admins (AD1).
- **Redirección:** tras iniciar sesión, quien tiene acceso admin va a `/admin`. Las rutas `/admin/**` exigen el acceso; el admin conserva el área de su rol base (agenda del barbero o app del cliente) y puede cambiar entre ambas con un enlace (Perfil ↔ Negocio).
- **Marco del panel:** header con "SUPER ADMIN · <SECCIÓN>" + "GRIZZLY BARBER" y barra inferior **Resumen · Barberos · Reservas · Usuarios · Negocio**. Las 5 pantallas muestran la página provisional `ComingSoon` ("Pantalla en construcción") que llenan las demás tarjetas `[admin]`. Negocio incluye "Cerrar sesión" desde ya.
- **Reglas de Firestore:** el admin puede **leer** citas, usuarios, cupones, servicios gratis y pagos; `business_config` deja de aceptar escrituras desde el cliente (`allow write: if false`); nueva colección `adminLog` solo de servidor.
- **Reglas de Storage:** el admin puede leer los comprobantes de pago.
- **Functions:** helper `requireAdmin` y `logAdminAction` (escribe en `adminLog`). `requireClient` y `requireBarber` pasan a `access.ts` sin cambiar su lógica.
- Nueva spec **`admin`**.

Fuera de alcance: el contenido de cada pantalla del panel (otras tarjetas `[admin]`), cualquier escritura del admin por Cloud Functions, y pantallas para crear admins.

## Capabilities

### New Capabilities

- `admin`: acceso al panel de administración, marco del panel, permisos de lectura del admin y registro de acciones.

### Modified Capabilities

- `auth`: "Redirección y rutas por rol" y "Asignación de roles" incluyen el acceso admin y el script `set-admin`.
- `frontend-foundation`: "Marco de la aplicación por rol" incluye el marco del admin.

## Impact

- Frontend: `src/types/index.ts`, `src/store/session.ts`, `src/app/redirect.ts`, `src/app/router.tsx`, `src/app/layouts.tsx`, `src/components/layout/navItems.ts`, `src/components/layout/AppHeader.tsx`, `src/pages/admin/*` (nuevas, marcadores), `src/components/layout/AreaSwitchLink.tsx`, `src/pages/ProfilePage.tsx`, `src/pages/BarberProfilePage.tsx`, `src/pages/CompleteProfilePage.tsx`.
- Backend: `functions/src/access.ts` y `functions/src/admin/log.ts` (nuevos), `functions/src/index.ts` (usa los controles de `access.ts`).
- Seguridad: `firestore.rules`, `storage.rules`.
- Scripts: `scripts/set-admin.mjs`, `scripts/lib/set-admin-args.mjs`, `package.json`.
- Docs: `docs/componentes.md` (marco del admin), `docs/producto.md` §8 sin cambios (ya documenta `admin` y `adminLog`).
