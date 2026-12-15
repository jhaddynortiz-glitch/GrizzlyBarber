## 1. Tipos, sesión y ruteo

- [x] 1.1 `UserRole` (`src/types/index.ts`) y `Role` (`src/store/session.ts`) incluyen `'admin'`; `readRole` reconoce el claim `admin` (D1). Actualizar `session.test.ts` (hoy espera que `admin` sea cliente).
- [x] 1.2 `src/app/redirect.ts`: `HOME_BY_ROLE.admin = '/admin'`, `areaOfPath` reconoce `/admin/**`, y el área `guest` manda al admin a `/admin` (D2). Tests en `redirect.test.ts`: login admin, admin en `/`, `/reservar` y `/barbero/agenda`, cliente y barbero en `/admin`, visitante en `/admin/usuarios` con `?redirect=`.

## 2. Marco del panel

- [x] 2.1 `NAV_ITEMS.admin` con las 5 pestañas e iconos de D3; `BottomNav` usa `end` también para `/admin`.
- [x] 2.2 `AppHeader` con prop opcional `eyebrow`; `RoleLayout` acepta `admin` y calcula "SUPER ADMIN · <SECCIÓN>"; exportar `AdminLayout`.
- [x] 2.3 `src/pages/admin/AdminSectionPage.tsx` (reutiliza `ComingSoon`; en Negocio, además `SignOutButton`) y rutas lazy `/admin`, `/admin/barberos`, `/admin/reservas`, `/admin/usuarios`, `/admin/negocio` bajo `RouteGuard area="admin"`.
- [x] 2.4 Tests: barra del admin (5 pestañas, actual con `aria-current`), header con "SUPER ADMIN · RESUMEN" y "SUPER ADMIN · USUARIOS", cliente y barbero sin cambios, cerrar sesión desde Negocio.

## 3. Seguridad

- [x] 3.1 `firestore.rules`: `isAdmin()`, lectura del admin en `users`, `appointments`, `coupons`, `rewards`, `payments`; `business_config` con `write: if false`; `adminLog` cerrado (D5).
- [x] 3.2 `storage.rules`: el admin lee `receipts/**`.
- [x] 3.3 `src/app/securityRules.test.ts`: test estático de las reglas (D6).

## 4. Functions

- [x] 4.1 `functions/src/access.ts` (`requireAdmin`) y `functions/src/admin/log.ts` (`logAdminAction`) (D7), con tests (sin sesión, cliente, barbero, admin; documento de `adminLog` con `at` del servidor; uso dentro de una transacción).
- [x] 4.2 `requireClient` rechaza también al admin; test de la regla de rechazo.

## 5. Script

- [x] 5.1 `scripts/lib/set-admin-args.mjs` (`parseSetAdminArgs`, `adminClaims`) con tests en `scripts/lib/scripts.test.mjs`.
- [x] 5.2 `scripts/set-admin.mjs` (D4) y entradas `set-admin` / `set-admin:prod` en `package.json`.

## 6. Documentación y cierre

- [x] 6.1 `docs/componentes.md`: marco del admin (`AdminLayout`, `eyebrow` del header, `NAV_ITEMS.admin`, `AdminSectionPage`).
- [x] 6.2 `npm run check` pasa.
- [x] 6.3 Desplegar en dev (`deploy:rules`, `deploy:backend`, `deploy:hosting`), asignar `set-admin` a una cuenta de prueba y verificar: entra a `/admin`, navega las 5 pestañas, lee citas de otros (consola), no escribe `business_config`; un cliente no entra a `/admin`.

## 7. Acceso admin como permiso (cambio pedido el 2026-12-15)

- [x] 7.1 Sesión con rol base + `isAdmin` (`readAccess`); ruteo con `homeFor` y áreas que respetan el rol base (D1, D2).
- [x] 7.2 `AreaSwitchLink` en Perfil (cliente y barbero) y en Negocio del panel (D3).
- [x] 7.3 Reglas, Storage y `requireAdmin` con `admin: true`; `requireClient` vuelve a aceptar al cliente admin (D5, D7).
- [x] 7.4 `set-admin` suma o quita `admin: true` conservando el rol base (D4).
- [x] 7.5 `npm run check`, desplegar en dev y verificar permisos con un cliente admin y un barbero admin.
