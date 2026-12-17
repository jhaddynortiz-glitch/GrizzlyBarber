# Tasks: agregar-barbero

## 1. Backend (Cloud Functions)

- [x] 1.1 Agregar esquemas Zod, `lookupUserByEmail` y `assignBarber` en `functions/src/admin/barbers.ts` (reutilizando `slugOf` y `logAdminAction`, preservando claim `admin: true` y validando sillón ocupado).
- [x] 1.2 Exportar `lookupUserByEmail` y `assignBarber` protegidas con `requireAdmin` en `functions/src/index.ts`.

## 2. Frontend: visibilidad, servicios y hoja Agregar barbero

- [x] 2.1 Agregar `hasConfiguredSchedule` e `isBarberBookable` en `src/services/catalogService.ts` y filtrar barberos no configurados en `BarbersCarousel.tsx`, `ServiceStepPage.tsx` y `BarberStepPage.tsx`.
- [x] 2.2 Agregar `lookupUserByEmail` y `assignBarber` en `src/services/adminBarbersService.ts`.
- [x] 2.3 Crear `src/components/admin/barbers/AddBarberSheet.tsx` según Figma `37:6838` y conectarlo en `src/pages/admin/AdminBarbersPage.tsx` (reemplazando `ComingSoon`).
- [x] 2.4 Actualizar `docs/componentes.md` con `AddBarberSheet`.

## 3. Tests y verificación

- [x] 3.1 Ampliar `functions/src/admin/barbers.test.ts` (`lookupUserByEmail`, `assignBarber`, preservación de claim `admin`, sillón ocupado, cuenta ya barbero y registro en `adminLog`).
- [x] 3.2 Ampliar `src/services/catalogService.test.ts` para verificar que barberos sin jornada o sin servicios activos no aparecen como reservables.
- [x] 3.3 Ampliar `src/pages/admin/AdminBarbersPage.test.tsx` (buscar correo, errores de correo inexistente o ya barbero, sillón ocupado, asignación exitosa y recarga con aviso).
- [x] 3.4 Ejecutar Prettier en archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
