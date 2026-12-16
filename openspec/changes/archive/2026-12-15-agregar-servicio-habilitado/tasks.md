# Tasks: agregar-servicio-habilitado

## 1. Backend: Cloud Function (Functions)

- [x] 1.1 Crear `functions/src/catalog/service.ts` con `parseService`, `nameKey`, `slugOf` y `createService` (transacción: nombres únicos, crea `services/{id}` activo, oferta activa para el creador e inactiva para los demás barberos).
- [x] 1.2 Exportar la Cloud Function `createService` (con `requireBarber`) en `functions/src/index.ts`.

## 2. Frontend: servicio y UI

- [x] 2.1 Agregar `createService` en `src/services/barberProfileService.ts` (callable `createService`, propaga el mensaje del servidor).
- [x] 2.2 Actualizar `src/components/barber-profile/OfferingSheet.tsx`: modo crear directo (nombre, descripción corta, precio, selector táctil `30 min` / `60 min`) y modo editar con selector táctil.
- [x] 2.3 Actualizar `src/pages/BarberProfilePage.tsx` y `src/hooks/useCatalog.ts`: "Agregar servicio" siempre activo, lista completa del catálogo en "Mis servicios" (desactivados visibles para activar) y recarga del catálogo tras crear.

## 3. Tests unitarios y verificación

- [x] 3.1 Crear `functions/src/catalog/service.test.ts`: validación de campos (30–60 min), nombres duplicados (mayúsculas/tildes/espacios), id único, creación del servicio y ofertas para creador y demás barberos en la misma transacción.
- [x] 3.2 Actualizar `src/pages/BarberProfilePage.test.tsx`: botón siempre activo, creación de servicio nuevo, activación de servicio desactivado y error del servidor.
- [x] 3.3 Actualizar `src/app/securityRules.test.ts`: nadie escribe `services` desde la app.
- [x] 3.4 Ejecutar Prettier en los archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
