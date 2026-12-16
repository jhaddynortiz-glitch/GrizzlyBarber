# Tasks: catalogo-base

## 1. Backend: dependencias, reglas de Storage y Cloud Functions (Functions)

- [x] 1.1 Instalar `zod` en `functions/` (`npm --prefix functions install zod`).
- [x] 1.2 Actualizar `storage.rules` para permitir lectura pública en `/services/{serviceId}/{fileName}` y escritura/borrado únicamente para `admin: true` (imágenes `< 5 MB`).
- [x] 1.3 Crear `functions/src/catalog/adminService.ts` con esquemas Zod, `saveCatalogService` (crear/editar, nombres únicos, preserva citas) y `toggleCatalogService` (activar/desactivar), ambos registrando en `adminLog` dentro de la transacción.
- [x] 1.4 Exportar `saveCatalogService` y `toggleCatalogService` con `requireAdmin` en `functions/src/index.ts`.

## 2. Frontend: servicios y etiquetas compartidas

- [x] 2.1 Crear `src/lib/serviceLabels.ts` con `CATEGORY_LABEL` (`combo`, `hair`, `beard`, `spa`) y opciones ordenadas.
- [x] 2.2 Agregar `listAllServices()` en `src/services/catalogService.ts` para listar servicios activos e inactivos en el panel admin.
- [x] 2.3 Crear `src/services/adminCatalogService.ts` con `uploadServiceImage`, `saveCatalogService` y `toggleCatalogService`.

## 3. Frontend: UI de Admin, Inicio y Paso 1

- [x] 3.1 Crear `src/components/admin/ServiceFormSheet.tsx` (hoja "Configurar servicio" según Figma `52:7623`: foto a Storage, nombre, categoría, descripción, precio y duración `−/+`, lista "¿Qué incluye?" con `+ Añadir`/quitar y toggle "Destacar con badge TOP").
- [x] 3.2 Crear `src/pages/admin/AdminBusinessPage.tsx` (pestañas `Cupones · Servicios · Ajustes`, lista `CATÁLOGO BASE (N)` según Figma `46:7435` con toggle activo/inactivo, conteo de barberos, badge TOP y "+ Servicio" / "Editar", más `AreaSwitchLink` y `SignOutButton`) y conectarla en `src/app/router.tsx` para `/admin/negocio`.
- [x] 3.3 Actualizar `src/components/home/ServicesMenu.tsx` y `src/components/booking/ServiceOption.tsx` para mostrar la categoría, "¿Qué incluye?" y el badge `TOP` cuando existen.
- [x] 3.4 Actualizar `docs/componentes.md` con `ServiceFormSheet` si aplica.

## 4. Tests unitarios y verificación

- [x] 4.1 Crear `functions/src/catalog/adminService.test.ts` (validación Zod, nombres duplicados, creación/edición, toggle activo/inactivo y escritura en `adminLog`).
- [x] 4.2 Crear `src/pages/admin/AdminBusinessPage.test.tsx` (lista con activos/inactivos y conteo de barberos, crear/editar servicio con categoría/includes/TOP/foto, toggle y error del servidor).
- [x] 4.3 Actualizar `src/app/securityRules.test.ts` para verificar que solo `admin` sube/borra fotos en `storage.rules` (`/services/`).
- [x] 4.4 Actualizar `src/pages/HomePage.test.tsx` y `src/pages/booking/ServiceStepPage.test.tsx` para verificar categoría, "¿Qué incluye?" y badge `TOP`.
- [x] 4.5 Ejecutar Prettier en archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
