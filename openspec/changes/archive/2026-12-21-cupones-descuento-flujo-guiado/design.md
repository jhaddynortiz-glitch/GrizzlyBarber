# Design: Cupones de descuento y flujo guiado (`cupones-descuento-flujo-guiado`)

## 1. Modelo de datos (`coupons/{code}` y `appointments/{id}`)
- `CouponType`: `'discount' | 'upgrade' | 'pair'` (en `src/types/index.ts` y `functions/src/booking/coupons.ts`).
- `CouponData`:
  - `code`: string (doc id en mayúsculas)
  - `type`: `CouponType`
  - `label`: string (texto visible para el cliente)
  - `discountBs?`: number (`type === 'discount'`)
  - `perk?`: string (`type === 'upgrade'`)
  - `price?`: number (`type === 'pair'`)
  - `serviceIds`: string[] (vacío = todos los servicios)
  - `barberIds?`: string[] (vacío o ausente = todos los barberos)
  - `validDays?`: number[] (`0..6`; vacío o ausente = todos los días)
  - `validHours?`: string[] (`"09:00".."20:00"`; vacío o ausente = todas las horas)
  - `maxUses?`: number | null (`null` = sin límite global)
  - `maxUsesPerClient?`: number (default `1`)
  - `usedCount?`: number (incrementado/decrementado atómicamente en servidor)
  - `validFrom`: string (`"YYYY-MM-DD"`)
  - `validUntil`: string (`"YYYY-MM-DD"`)
  - `active`: boolean
- `AppliedCoupon` (guardado en `appointments/{id}.coupon` y en `useBooking` store):
  - `code`, `type`, `label`, `discountBs?`, `perk?`, `price?`, más restricciones resumidas para el flujo guiado (`serviceIds?`, `barberIds?`, `validDays?`, `validHours?`, `validFrom?`, `validUntil?`).
- `appointments/{id}`:
  - `basePrice?`: number (precio del servicio antes del descuento)
  - `price`: number (`max(0, basePrice - discountBs)` si es `discount`)
  - `couponUseCounted?`: boolean (para garantizar devolución idempotente de `usedCount - 1` una sola vez por cita).

## 2. Backend (`functions/src/`)
1. `functions/src/admin/coupons.ts`:
   - `listAdminCoupons(db)`: lista todos los cupones ordenados por `active` y `validUntil`.
   - `saveAdminCoupon(db, adminId, input)` (Zod): crea o edita `coupons/{CODE}`, preserva `usedCount` existente y registra `save-coupon` en `adminLog`.
   - `toggleAdminCoupon(db, adminId, code, active)`: actualiza `active` y registra `toggle-coupon` en `adminLog`.
   - Exportar `listAdminCoupons`, `saveAdminCoupon`, `toggleAdminCoupon` en `functions/src/index.ts`.
2. `functions/src/booking/coupons.ts`:
   - Extender `validateCoupon` y `resolveCoupon`:
     - Validar `usedCount < maxUses` (cuando `maxUses > 0`).
     - Contar usos del cliente en `COUPON_USING_STATUSES` y validar `< maxUsesPerClient`.
     - En `checkCoupon` (Paso 1): validar código activo, vigencia general (`today <= validUntil`), cupo global y por cliente, y devolver `AppliedCoupon` con sus restricciones (`serviceIds`, `barberIds`, `validDays`, `validHours`, `validFrom`, `validUntil`) para filtrar Pasos 1, 2 y 3.
     - En `createBooking` (Paso 4): validar todas las restricciones contra `serviceId`, `barberId`, `date` (`validFrom <= date <= validUntil` y `validDays`), `startTime` (`validHours`), incrementar `usedCount` atómicamente y marcar `couponUseCounted: true`.
   - Exportar helper `releaseCouponUse(tx, db, appointmentData)` usado en `expireAppointment`, `releaseHold` y `reviewPayment` (cuando `rejected`) para decrementar `usedCount` de forma idempotente si `couponUseCounted === true`.
3. `functions/src/booking/store.ts` y `functions/src/admin/summary.ts` / `src/components/cash/BarberCashView.tsx`:
   - `createBooking`: si `coupon.type === 'discount'`, guardar `basePrice`, `price = Math.max(0, basePrice - discountBs)` y `depositAmount = depositFor(price, shopDeposit)`. Si `price === 0`, confirmar sin cobro (`depositStatus: 'waived'`, `status: 'confirmed'`). No permitir usar `rewardId` junto con cupón `discount`.
   - Reparto en `summary.ts` y `barbers.ts`: la comisión del barbero usa `(appt.basePrice ?? appt.price) * sharePercent / 100`, de modo que `discountBs` sale 100 % de la parte del salón.

## 3. Frontend (`src/`)
1. **Admin (`AdminBusinessPage` › Cupones, Figma `46:7211` y `54:11192`):**
   - `src/services/adminCouponsService.ts`
   - `src/components/admin/coupons/AdminCouponsTab.tsx`: resumen (`N activos · M usos`), botón `+ Cupón`, tarjetas con código, badge (`10 Bs OFF` / `2x 70 Bs` / `Mejora gratis`), toggle activo, resumen de restricciones, barra de usos, enlace copiable `/reservar?cupon=CODE`, y `Editar →`.
   - `src/components/admin/coupons/CouponFormSheet.tsx`: hoja modal con Código + Generar, Descuento (`Bs`), Texto visible, Límite (`Sin límite`), Por cliente, Servicios, Barberos, Días (`L..D` + `Todos`), Horarios (`09:00..20:00` + `Todas`), Vigencia (calendario de rango) y pre-relleno desde `?dias=...&horas=...`.
2. **Cliente (`ServiceStepPage`, `BarberStepPage`, `ScheduleStepPage`, `PaymentStepPage`):**
   - `src/components/booking/CouponBanner.tsx`: banner superior reutilizable en Pasos 1, 2 y 3 con código, resumen contextual y botón `× Quitar`.
   - `src/pages/booking/ServiceStepPage.tsx`: lee `?cupon=CODIGO` si viene en la URL, muestra input `¿Tienes un cupón?` + `Aplicar`, muestra `CouponBanner`, atenúa servicios que no aplican (`opacity-35`, deshabilitado, `"No aplica con este cupón"`) y muestra `~~precio~~ precioConDescuento` en servicios válidos.
   - `src/pages/booking/BarberStepPage.tsx`: muestra `CouponBanner` y atenúa barberos fuera de `coupon.barberIds`.
   - `src/pages/booking/ScheduleStepPage.tsx`: retira `CouponField`, muestra `CouponBanner`, filtra días fuera de `[validFrom..validUntil]` o `validDays` (`"No aplica"`) y horas fuera de `validHours` (`"NO APLICA"`).
   - `src/components/booking/BookingSummary.tsx`, `PaymentStepPage.tsx`, `AppointmentCard.tsx`, `UpcomingAppointmentCard.tsx`, `ChargeSheet.tsx`, `BarberAgendaPage.tsx`: muestran el cupón y el desglose real con `discountBs` / `basePrice` / `price`.
