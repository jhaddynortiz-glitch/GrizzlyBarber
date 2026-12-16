# Tasks: eliminar-servicio-catalogo

## 1. Backend (Cloud Functions)

- [x] 1.1 Agregar `deleteCatalogServiceSchema`, `parseDeleteCatalogService`, helper de borrado de archivo en Storage y `deleteCatalogService` en `functions/src/catalog/adminService.ts` (validando `appointments` `limit(1)`, limpiando `barbers.*.offerings.{id}`, `coupons.serviceIds` y registrando `delete-service` en `adminLog`).
- [x] 1.2 Exportar `deleteCatalogService` protegida con `requireAdmin` en `functions/src/index.ts`.

## 2. Frontend (Servicio y Hoja Configurar servicio)

- [x] 2.1 Agregar `deleteCatalogService(serviceId)` en `src/services/adminCatalogService.ts`.
- [x] 2.2 Añadir en `src/components/admin/ServiceFormSheet.tsx` (solo en modo edición) el botón "Eliminar servicio" con confirmación inline, estado de carga y despliegue de error del servidor si el servicio tiene citas.

## 3. Tests y verificación

- [x] 3.1 Ampliar `functions/src/catalog/adminService.test.ts` (validación Zod, rechazo con citas existentes sin mutar BD, borrado limpio con limpieza de barberos/cupones/Storage y escritura en `adminLog`).
- [x] 3.2 Ampliar `src/pages/admin/AdminBusinessPage.test.tsx` (botón solo al editar, confirmación, eliminación exitosa con recarga, y error del servidor visible si tiene citas).
- [x] 3.3 Ejecutar Prettier en archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
