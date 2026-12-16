# Proposal: eliminar-servicio-catalogo

**Tarjeta Trello:** `#118 [admin] eliminar-servicio-catalogo` (https://trello.com/c/b5QpojRM/118-admin-eliminar-servicio-catalogo)

## Por qué

El catálogo base de `/admin/negocio` permite crear, editar, activar y desactivar servicios, pero si un administrador crea un servicio por error o desea retirar permanentemente un servicio que nunca tuvo reservas, hoy solo puede desactivarlo. Sin embargo, eliminar directamente un documento de `services/{id}` cuando existen citas asociadas rompería referencias en `appointments`, ofertas en `barbers/{id}.offerings`, `coupons` y archivos en Storage.

## Qué cambia

- **Cloud Function `deleteCatalogService` (`functions/src/catalog/adminService.ts` + `index.ts`):**
  - Protegida con `requireAdmin` y validación Zod (`serviceId`).
  - Verifica si existe al menos una cita en `appointments` (`where('serviceId', '==', serviceId).limit(1)`). Si existe alguna (de cualquier estado), rechaza la eliminación indicando que debe desactivarse para ocultarlo del catálogo.
  - Si no existen citas, ejecuta una transacción atómica que elimina `services/{serviceId}`, limpia `offerings.{serviceId}` en todos los documentos de `barbers`, remueve `serviceId` de `coupons.serviceIds` si algún cupón lo referenciaba y registra `delete-service` en `adminLog`.
  - Tras confirmar la transacción, elimina de forma tolerante a fallos la foto del servicio subida en Firebase Storage si pertenecía al catálogo (`services/...`).
- **Frontend (`/admin/negocio` → `Configurar servicio`):**
  - Nuevo método `deleteCatalogService(serviceId)` en `src/services/adminCatalogService.ts`.
  - En `ServiceFormSheet.tsx` (solo al editar un servicio existente), añadir el botón destructivo secundario **Eliminar servicio** con paso de confirmación explícito inline antes de llamar al servidor y manejo de error claro sin cerrar la hoja si tiene citas registradas.
- **Tests:** unitarios en `functions/src/catalog/adminService.test.ts` y `src/pages/admin/AdminBusinessPage.test.tsx`.

## Fuera de alcance

- Eliminación forzada o en cascada de servicios que ya tengan citas históricas o activas.
- Eliminación de servicios por parte de barberos desde `/barbero/perfil`.
