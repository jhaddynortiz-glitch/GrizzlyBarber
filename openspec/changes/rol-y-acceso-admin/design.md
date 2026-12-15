# Design: rol-y-acceso-admin

## Context

- Roles actuales: `client` y `barber`. El claim se lee en `src/store/session.ts` (`readRole`); cualquier otro valor, incluido `admin`, se trata como cliente.
- Ruteo por rol: `src/app/redirect.ts` (`HOME_BY_ROLE`, `areaOfPath`, `postLoginTarget`, `resolveRedirect`) y `RouteGuard` en `src/app/guards.tsx`.
- Marco: `RoleLayout` en `src/app/layouts.tsx`, `AppHeader`, `BottomNav` y `NAV_ITEMS` en `src/components/layout/`.
- Functions: `requireClient` solo rechaza al barbero; `requireBarber` exige `role: 'barber'` + `barberId`.
- `firestore.rules`: `business_config` permite `write` a `role == 'admin'` (nadie lo usa hoy). No hay tests de reglas ni emulador en el proyecto.
- `scripts/set-barber.mjs` + `scripts/lib/set-barber-args.mjs` son el modelo para el nuevo script.
- Figma: el header del admin (`12-5575`) muestra "SUPER ADMIN · CAJA" encima de "GRIZZLY BARBER"; el componente `SuperAdmin-menu` (`5-5077`) dibuja 4 pestañas (Resumen, Barberos, Usuarios, Negocio) con iconos de cuadrícula, tijeras, personas y engranaje.

## Goals / Non-Goals

**Goals:** rol `admin` de punta a punta (claim → sesión → rutas → marco), script de asignación, reglas de lectura del admin, cierre de `business_config` y piezas comunes de Functions (`requireAdmin`, `logAdminAction`).

**Non-Goals:** contenido de las pantallas del panel, Functions de escritura del admin, tests con emulador.

## Decisions

### D1. Acceso admin como permiso, no como rol (decisión del responsable, 2026-12-15)

- Un usuario tiene **un rol base** (`role`: `barber`, o sin claim = cliente) y, aparte, **acceso admin** con el claim `admin: true`. Un barbero puede ser admin y seguir atendiendo; un cliente puede ser admin sin ser barbero.
- `UserRole` (`src/types`) y `Role` (`src/store/session.ts`) siguen siendo `'client' | 'barber'`. La sesión suma `isAdmin: boolean`.
- `readRole` pasa a `readAccess(user)` → `{ role, isAdmin }`. `isAdmin` solo si `claims.admin === true` (booleano estricto).
- El acceso viene solo del claim. No se refleja en `users/{uid}`: el perfil no lo necesita y así no hay dos fuentes que desincronizar.

### D2. Ruteo

- `RouteArea` suma `'admin'`; `areaOfPath`: `/admin` y `/admin/...` → `'admin'`.
- `homeFor(role, isAdmin)`: `/admin` si tiene acceso admin; si no, el inicio del rol (`/` o `/barbero/agenda`). Se usa tras el login y al redirigir por rol equivocado.
- Entrada a un área: `admin` → `isAdmin`; `client`, `barber` → rol base igual; `guest` (Inicio) → cliente. Así el admin **conserva el área de su rol base** y entra además al panel.
- `RouteGuard` pasa `isAdmin` a `resolveRedirect`; `postLoginTarget` respeta `?redirect=` si la sesión puede entrar a esa área.

### D3. Marco del panel

- `NAV_ITEMS.admin`: Resumen `/admin` (`LayoutGrid`), Barberos `/admin/barberos` (`Scissors`), Reservas `/admin/reservas` (`CalendarCheck`), Usuarios `/admin/usuarios` (`Users`), Negocio `/admin/negocio` (`Settings`).
  - Reservas no está en el Figma: va entre Barberos y Usuarios con el mismo estilo (decisión del responsable, 2026-12-15).
  - Resumen usa `end` en el `NavLink` para no quedar activo en todas las rutas `/admin/...`.
- `AppHeader` recibe una prop opcional `eyebrow`. Si viene, reemplaza la línea del nombre del usuario o "Iniciar sesión" (mismo estilo de texto). Cliente y barbero no cambian.
- `NavArea = Role | 'admin'` para `NAV_ITEMS`, `BottomNav` y `RoleLayout`.
- `RoleLayout` acepta `admin` y calcula el `eyebrow` como `SUPER ADMIN · <ETIQUETA>`, usando la etiqueta de la pestaña cuya ruta coincide con la actual (la más larga que sea prefijo).
- Botón "Volver": igual que en los otros roles, solo fuera de las pestañas principales. El Figma lo dibuja también en las pestañas; se mantiene la regla común de la app (adaptación documentada).
- **Cambio de área** (`AreaSwitchLink`, provisional sin frame): en el Perfil del cliente y del barbero, "Panel de administración" (solo si `isAdmin`); en Negocio del panel, "Ir a mi agenda" o "Ir a la app de cliente" según el rol base. Botón `tonal` a ancho completo, encima de "Cerrar sesión". Cada área conserva su propia barra (se probó una barra única con "Más" y el responsable prefirió esta versión, 2026-12-15).
- `AdminLayout` + rutas lazy `/admin` (índice), `/admin/barberos`, `/admin/reservas`, `/admin/usuarios`, `/admin/negocio`.
  - Una sola página `AdminSectionPage` reutiliza `ComingSoon` (página provisional existente: título, "Pantalla en construcción" y el nombre de la tarjeta que la reemplaza). La sección se toma de la ruta actual.
  - Negocio agrega el `SignOutButton` existente debajo, para que el admin pueda salir desde el primer día (vuelve al Inicio público, como en las demás áreas).

### D4. Script `set-admin`

- `npm run set-admin -- <correo> [--remove]` y `set-admin:prod` (`--prod` + `confirmProd`, como `seed:prod`).
- `scripts/lib/set-admin-args.mjs`: `parseSetAdminArgs(argv)` (correo válido, `--remove`) y `adminClaims(current, on)`: suma o quita `admin: true` y **conserva** `role`, `barberId` y cualquier otro claim.
- `--remove` sobre alguien sin acceso admin termina con error y no modifica nada.
- `set-barber` ya conserva los claims ajenos (`barberClaims`), así que dar o quitar el rol de barbero no toca `admin`.
- Mensaje final: el rol base que conserva y que debe cerrar sesión y volver a entrar.

### D5. Reglas

- Función `isAdmin()` = `isAuthenticated() && request.auth.token.get('admin', false) == true` (con `get`, para no fallar si el token no trae el claim).
- Lectura adicional `|| isAdmin()` en: `users`, `appointments`, `coupons`, `rewards`, `payments`.
- `business_config`: `allow read: if true; allow write: if false;` (AD2).
- `adminLog/{id}`: `allow read, write: if false;` (solo servidor).
- `memberCodes` sigue cerrado (no aporta al panel).
- Storage `receipts/{uid}/{appointmentId}`: lectura también con `admin: true`.

### D6. Pruebas de las reglas

No hay emulador en el proyecto y agregarlo (Java + `@firebase/rules-unit-testing`) es un cambio de infraestructura aparte.

- Se agrega un test estático (`src/app/securityRules.test.ts`, mismo enfoque que `hostingCache.test.ts`) que lee `firestore.rules` y `storage.rules` y comprueba que:
  - cada colección del panel admite `isAdmin()` en `read`;
  - `business_config` y `adminLog` tienen `write: if false`;
  - ninguna regla da `write` al admin.
- Verificación real en dev tras `deploy:rules`, con una cuenta admin y una cliente (tarea manual del cambio).

### D7. Functions

- Nuevo `functions/src/access.ts` con los controles por rol de las llamables: `requireAdmin(request): string` (`unauthenticated` sin sesión, `permission-denied` sin `admin: true`; devuelve el `uid`). `requireClient` y `requireBarber` se mudan aquí desde `index.ts` para probarlos, sin cambiar su lógica: un cliente admin sigue reservando y un barbero admin sigue usando sus Functions.
- Nuevo `functions/src/admin/log.ts`: `logAdminAction(db, { adminId, action, target, details }, tx?)` crea un documento en `adminLog` con `at: FieldValue.serverTimestamp()`; con `tx`, dentro de la misma transacción que la acción (atómico).
- No se exporta ninguna callable nueva todavía; las usarán las demás tarjetas.

## Risks / Trade-offs

- **Claims cacheados:** el cambio de rol no se ve hasta que el usuario vuelve a iniciar sesión. Igual que con `set-barber`; el script lo avisa.
- **Test estático de reglas:** no prueba la evaluación real. Lo compensa la verificación en dev; un cambio futuro puede agregar el emulador.
- **Spec del barbero desactualizada:** "Barra inferior del barbero" decía "Agenda y Perfil, sin Caja", pero Caja ya está implementada y aprobada (`caja-y-cuentas`). La delta corrige ese escenario.
