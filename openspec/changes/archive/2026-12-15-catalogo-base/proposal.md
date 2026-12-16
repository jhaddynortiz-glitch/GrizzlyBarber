# Proposal

## Why

Actualmente el catálogo base (`services`) solo puede editarse mediante el script de seed o manualmente en consola, y los servicios creados por barberos quedan sin foto, sin categoría ajustada ni lista *"¿Qué incluye?"*. Implementar la pestaña **Servicios** en `/admin/negocio` permite al Super Admin crear, editar, destacar (`TOP`), subir fotos a Storage y activar/desactivar servicios directamente desde el panel con validación en el servidor y auditoría en `adminLog`.

- **Tarjeta de Trello:** `[admin] catalogo-base` (https://trello.com/c/X8pp7YF2/114-admin-catalogo-base)
- **Figma:**
  - Lista de servicios: https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=46-7435
  - Hoja Configurar servicio: https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=52-7623

## What Changes

- **Pantalla `/admin/negocio` con pestañas (`Cupones` · `Servicios` · `Ajustes`):**
  - Reemplaza el marcador `AdminSectionPage` en `/admin/negocio` por `AdminBusinessPage` con `SegmentedTabs` (`Cupones` y `Ajustes` conservan su marcador `ComingSoon` hasta sus tarjetas). Mantiene `AreaSwitchLink` y `SignOutButton`.
- **Pestaña Servicios (`Catálogo base (N)`):**
  - Lista todos los servicios base (activos e inactivos) con foto (o ícono), nombre, descripción, precio base, interruptor activar/desactivar, duración, n.º de barberos que lo ofrecen, badge **`TOP`** si aplica y botón **"Editar →"**.
  - Botón **`+ Servicio`** para crear nuevos servicios.
- **Hoja `Configurar servicio` (`BottomSheet`):**
  - Foto del servicio con vista previa y botón **"Subir / cambiar foto"** (subida a Firebase Storage bajo `/services/{serviceId}/...`, permitida solo para `admin` en `storage.rules`).
  - Nombre del servicio, categoría (**`Combo · Cabello · Barba · Spa`**), descripción corta, precio base y duración (controles `−` / `+`), lista dinámica **"¿Qué incluye este servicio?"** (`+ Añadir` y quitar ítems), interruptor **"Destacar con badge TOP"** y botón **"Guardar servicio →"**.
- **Cloud Functions con validación Zod y registro en `adminLog` (`AD2`, `AD4`):**
  - `saveCatalogService`: crea o actualiza un servicio en `services/{id}` con validación Zod, nombres únicos y registro en `adminLog`.
  - `toggleCatalogService`: activa o desactiva un servicio en `services/{id}` sin afectar citas ya creadas (`S3`) y registra en `adminLog`.
- **Inicio y Paso 1 de reserva (`ServicesMenu` y `ServiceOption`):**
  - Mostrar la **categoría**, **"¿Qué incluye?"** y la insignia **`TOP`** cuando existan en el servicio.

### Out of Scope

- Pestañas **Cupones** (`[admin] cupones`) y **Ajustes** (`[admin] configuracion-del-negocio`), que quedan con su marcador `ComingSoon`.
- Subida de fotos de servicios por barberos (`[barbero] foto-al-crear-servicio`).

## Capabilities

### New Capabilities
<!-- Ninguna capacidad nueva -->

### Modified Capabilities
- `admin`: Gestión del catálogo base de servicios desde `/admin/negocio` (Servicios), validación Zod en Cloud Functions, auditoría en `adminLog` y permisos de Storage para fotos de servicios.
- `catalogo`: Visualización de categoría, "¿Qué incluye?" e insignia TOP en el Inicio y en el paso 1 de la reserva, además de la gestión de activación sin afectar citas existentes.

## Impact

- **Backend (`functions/`):** `functions/package.json` (`zod`), `functions/src/catalog/adminService.ts`, `functions/src/catalog/adminService.test.ts`, `functions/src/index.ts`.
- **Reglas (`storage.rules`):** Nueva regla para `/services/{serviceId}/{fileName}` (lectura pública, escritura solo `admin` para imágenes < 5 MB).
- **Frontend (`src/`):** `src/services/adminCatalogService.ts`, `src/services/catalogService.ts` (`listAllServices`), `src/components/admin/ServiceFormSheet.tsx`, `src/pages/admin/AdminBusinessPage.tsx`, `src/app/router.tsx`, `src/components/home/ServicesMenu.tsx`, `src/components/booking/ServiceOption.tsx`, y sus tests (`AdminBusinessPage.test.tsx`, `HomePage.test.tsx`, `ServiceStepPage.test.tsx`, `securityRules.test.ts`).
