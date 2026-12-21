# Design: Configuración del negocio (`configuracion-del-negocio`)

## 1. Modelo de datos (`business_config`)

### `business_config/shop`
Extiende `ShopInfo` en `src/types/index.ts` (y el documento en Firestore):
- Campos existentes: `name`, `address`, `city`, `barberSharePercent` (default `70`), `depositAmount` (default `10`), `paymentAccount` (`bank`, `holder`, `accountNumber`, `concept`, `validUntil`, `qrImageUrl`), `location` (`{ lat, lng } | null`), `openingHours` (`WeeklySchedule | null`).
- Campos nuevos:
  - `holdMinutes`: `number` (entero `5..60`, default `10`).
  - `bookingDays`: `5 | 7 | 10 | 14 | 30` (default `10`).

### `business_config/loyalty`
Nueva interfaz `LoyaltyConfig` en `src/types/index.ts`:
- `cutsRequired`: `number` (entero `1..20`, default `5`).
- `rewardValidityDays`: `number` (entero `1..365`, default `90`).

## 2. Backend (Cloud Functions y Storage)

### `functions/src/admin/businessConfig.ts`
- Esquema Zod `updateBusinessConfigSchema`:
  - `shop`: `name`, `address`, `city`, `barberSharePercent` (int 1..100), `depositAmount` (number > 0), `holdMinutes` (int 5..60), `bookingDays` (literal union `5 | 7 | 10 | 14 | 30`), `paymentAccount` (campos string + `qrImageUrl`), `location` (`{ lat: -90..90, lng: -180..180 } | null`), `openingHours` (claves `"0".."6"`, `{ start: 0..23, end: 1..24 }` con `start < end`, o `null`).
  - `loyalty`: `cutsRequired` (int 1..20), `rewardValidityDays` (int 1..365).
- Validación de negocio en transacción/lectura previa:
  - Consultar servicios activos en `services` (`where('active', '==', true)`). Si hay servicios activos, verificar que `shop.depositAmount <= min(basePrice)` (o el precio mínimo configurado en servicios activos) y rechazar con `invalid-argument` si lo supera.
- Persistencia:
  - Validar `requireAdmin(request)` (helper compartido).
  - Escribir `business_config/shop` y `business_config/loyalty` con `{ merge: true }` + `updatedAt: FieldValue.serverTimestamp()`.
  - Registrar acción `update-business-config` en `adminLog` mediante `logAdminAction`.
- Exportar `updateBusinessConfig` en `functions/src/index.ts`.

### Firebase Storage (`storage.rules`)
- Agregar regla para `/config/qr-bnb/{fileName}`:
  - `allow read: if true;` (el cliente en Paso 4 necesita ver el QR).
  - `allow create, update, delete:` solo si `request.auth != null && request.auth.token.get('admin', false) == true` y (en escritura) imagen `< 5 MB`.

### Consumidores dinámicos en `functions/src/`
1. `functions/src/booking/rules.ts`:
   - `validateBooking(request, service, barber, now, bookingDays = BOOKING_DAYS)`: usa `bookingDays` en lugar de `BOOKING_DAYS` fijo.
   - `holdDeadline(now, holdMinutes = HOLD_MINUTES)`: usa `holdMinutes` en lugar de `HOLD_MINUTES` fijo.
   - Helper `parseBookingDays(value)` y `parseHoldMinutes(value)` con fallback a `10`.
2. `functions/src/booking/store.ts`:
   - Ya lee `business_config/shop`; pasar `parseBookingDays(shopSnap.get('bookingDays'))` a `validateBooking` y `parseHoldMinutes(shopSnap.get('holdMinutes'))` a `holdDeadline`.
3. `functions/src/barber/blockRules.ts` y `functions/src/barber/extraDays.ts`:
   - Leer `business_config/shop` (campo `bookingDays`, fallback `BOOKING_DAYS = 10`) para validar la ventana de días permitidos al bloquear horarios o habilitar días extra.
4. `functions/src/booking/complete.ts`:
   - Ya lee `business_config/loyalty` dentro de la transacción (`configSnap`).
   - Leer `rewardValidityDays` (fallback `90`) y al crear el documento en `rewards` calcular `expiresAt: Timestamp.fromDate(new Date(now.getTime() + rewardValidityDays * 86_400_000))`.

## 3. Frontend (`src/`)

### Servicios y estado
- `src/services/shopService.ts`:
  - Actualizar `getShop()` para incluir `holdMinutes` (default `10`) y `bookingDays` (default `10`).
  - Exportar `invalidateShopCache()` para limpiar caché tras guardar en Ajustes.
  - Agregar `getLoyaltyConfig()` (lee `business_config/loyalty`, defaults `cutsRequired: 5`, `rewardValidityDays: 90`) e `invalidateLoyaltyCache()`.
- `src/services/adminConfigService.ts`:
  - `uploadQrBnbImage(file)`: sube la imagen a Storage en `config/qr-bnb/<timestamp>-<filename>` y retorna `getDownloadURL`.
  - `saveBusinessConfig(payload)`: llama a `httpsCallable(functions, 'updateBusinessConfig')` e invalida las cachés locales (`invalidateShopCache`, `invalidateLoyaltyCache`).
- Consumidores en cliente:
  - `src/services/availabilityService.ts`: `bookingDays(now, count = BOOKING_DAYS)` y `weekAvailability(..., daysCount?)` aceptan el número de días configurado.
  - `src/hooks/useAvailability.ts` y `src/pages/booking/ScheduleStepPage.tsx`: leen `bookingDays` desde `getShop()` (con `10` mientras carga o si falta) y actualizan el texto `"en los próximos {days} días"`.
  - `src/components/home/LoyaltyCard.tsx` y `src/pages/HomePage.tsx` / `src/pages/ProfilePage.tsx`: reciben `cutsRequired` desde `getLoyaltyConfig()` (fallback `CUTS_REQUIRED = 5`).

### UI en `/admin/negocio?tab=ajustes` (Figma `46:7646`)
- Componente `src/components/admin/BusinessSettingsTab.tsx` montado en `AdminBusinessPage.tsx` dentro de `<SegmentedTabs.Panel value="ajustes">`:
  - Bloques en tarjetas `bg-surface-low` con encabezado dorado en mayúsculas (`font-display text-primary`), filas internas `bg-surface` con controles stepper `− / +` (botón `−` oscuro, valor en dorado, botón `+` dorado) y tokens de `src/theme/tokens.ts`:
    1. **PAGOS QR Y RESERVAS:**
       - `Adelanto fijo` ("Monto para confirmar turno") con stepper `− / +` en `Bs`.
       - `Tiempo para pagar QR` ("Antes de liberar el horario") con stepper `− / +` en `min` (`10 min` por defecto, aunque Figma muestre `15 min` de ejemplo).
       - *(Nota: el bloque `Flujo de verificación QR` del Figma corresponde a `[pagos] flujo-qr-manual-y-automatico` y queda fuera de este cambio.)*
       - `Cuenta QR BNB · <accountNumber>` ("`<holder>` · Vigente `<validUntil>`") con campos editables para banco, titular, n.º de cuenta, concepto y vigencia, previsualización del QR actual y botón de ancho completo **"Actualizar imagen del QR BNB"** (subida a Storage).
    2. **VENTANA DE RESERVAS:**
       - `Días de anticipación` ("Ventana visible al cliente") con stepper `− / +` entre los valores permitidos y fila de pills seleccionables **`5 días` · `7 días` · `10 días` · `14 días` · `30 días`** (`10 días` por defecto, resaltado en dorado cuando está activo) + texto de ayuda.
    3. **TARJETA GRIZZLY:**
       - `Cortes para 1 gratis` ("Sellos requeridos") con stepper `− / +` (`5` por defecto).
       - `Vigencia del premio` ("Días para canjear") con stepper `− / +` en días (`90 días` por defecto).
    4. **REPARTO BARBERO / SALÓN** *(agregado por AD8 con el mismo estilo de bloque)*:
       - `Porcentaje del barbero` con stepper `− / +` (`70 %` por defecto) y vista calculada del `%` para el salón (`30 %`).
    5. **UBICACIÓN Y HORARIO** *(agregado por U1 con el mismo estilo de bloque)*:
       - Nombre, dirección, ciudad, coordenadas (`lat`, `lng`) y grilla semanal L–D para abrir/cerrar días y ajustar horario (`start`–`end`).
  - Acciones finales: botón primario dorado **"Guardar cambios →"** (estado `loading`, feedback de éxito/error) y botón secundario **"Cerrar sesión"** (`SignOutButton` / `AreaSwitchLink`).

## 4. Documentación y datos iniciales
- Actualizar `docs/componentes.md` agregando `BusinessSettingsTab`.
- Actualizar `scripts/seed-data.json` (y `scripts/seed.mjs` si aplica) para incluir `holdMinutes: 10`, `bookingDays: 10` en `shop` y `loyalty: { cutsRequired: 5, rewardValidityDays: 90 }`.
