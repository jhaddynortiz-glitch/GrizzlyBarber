# Tasks: Configuración del negocio (`configuracion-del-negocio`)

## 1. Tipos y reglas de seguridad
- [x] Agregar `holdMinutes` y `bookingDays` a `ShopInfo` y definir `LoyaltyConfig` (`cutsRequired`, `rewardValidityDays`) en `src/types/index.ts`.
- [x] Agregar regla de Firebase Storage para `/config/qr-bnb/{fileName}` (lectura pública, escritura/borrado solo `admin: true` e imagen < 5 MB) en `storage.rules`.

## 2. Backend (Cloud Functions)
- [x] Crear `functions/src/admin/businessConfig.ts` con esquema Zod, validación de `admin: true`, validación de `depositAmount` frente al precio mínimo de servicios activos, escritura en `business_config/shop` y `business_config/loyalty` y registro en `adminLog`.
- [x] Exportar `updateBusinessConfig` en `functions/src/index.ts`.
- [x] Actualizar `functions/src/booking/rules.ts` y `functions/src/booking/store.ts` para usar `bookingDays` y `holdMinutes` desde `business_config/shop` (con respaldo `10`).
- [x] Actualizar `functions/src/barber/blockRules.ts` y `functions/src/barber/extraDays.ts` para leer `bookingDays` desde `business_config/shop` (con respaldo `10`).
- [x] Actualizar `functions/src/booking/complete.ts` para leer `rewardValidityDays` de `business_config/loyalty` (respaldo `90`) y guardar `expiresAt` al crear documentos en `rewards`.

## 3. Frontend (servicios y consumidores dinámicos)
- [x] Actualizar `src/services/shopService.ts` para parsear `holdMinutes` y `bookingDays`, añadir `getLoyaltyConfig()` y exponer `invalidateShopCache()` / `invalidateLoyaltyCache()`.
- [x] Crear `src/services/adminConfigService.ts` con `uploadQrBnbImage` y `saveBusinessConfig`.
- [x] Actualizar `src/services/availabilityService.ts`, `src/hooks/useAvailability.ts` y `src/pages/booking/ScheduleStepPage.tsx` para usar `bookingDays` configurado.
- [x] Actualizar `src/components/home/LoyaltyCard.tsx` (y sus callers en `HomePage.tsx` / `ProfilePage.tsx`) para usar `cutsRequired` de `business_config/loyalty`.

## 4. UI de Negocio › Ajustes
- [x] Crear `src/components/admin/BusinessSettingsTab.tsx` con los bloques: Pagos QR y reservas (incluyendo subida de imagen QR BNB), Ventana de reservas (5, 7, 10, 14, 30), Tarjeta Grizzly, Reparto barbero/salón, Ubicación y horario de atención, Guardar cambios y Cerrar sesión.
- [x] Integrar `BusinessSettingsTab` en `src/pages/admin/AdminBusinessPage.tsx` dentro de la pestaña `ajustes`.
- [x] Actualizar `docs/componentes.md` con `BusinessSettingsTab`.

## 5. Pruebas, seed y verificación
- [x] Agregar tests unitarios en `functions/src/admin/businessConfig.test.ts` (rol admin, rangos Zod, validación de adelanto vs servicio activo, `adminLog`) y tests en `booking/rules`, `booking/store`, `booking/complete` verificando que leen `bookingDays`, `holdMinutes`, `cutsRequired` y `rewardValidityDays`.
- [x] Agregar tests en `src/components/admin/BusinessSettingsTab.test.tsx` / `src/pages/admin/AdminBusinessPage.test.tsx` y actualizar tests existentes afectados.
- [x] Actualizar `scripts/seed-data.json` y `scripts/seed.mjs` con `holdMinutes`, `bookingDays` y `business_config/loyalty` (y documentar la carga de datos en prod).
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate` y `npm run check` hasta pasar sin errores.
