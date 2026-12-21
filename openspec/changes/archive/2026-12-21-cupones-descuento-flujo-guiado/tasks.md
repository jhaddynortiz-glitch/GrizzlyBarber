# Tasks: Cupones de descuento y flujo guiado (`cupones-descuento-flujo-guiado`)

## 1. Tipos y Backend (Cupones, Validación, Reparto y Devolución)
- [x] Actualizar tipos (`CouponType`, `AdminCoupon`, `AppliedCoupon`, `Appointment.basePrice`) en `src/types/index.ts`.
- [x] Crear `functions/src/admin/coupons.ts` (`listAdminCoupons`, `saveAdminCoupon`, `toggleAdminCoupon`) con Zod + `adminLog` y exportarlas en `functions/src/index.ts`.
- [x] Extender `functions/src/booking/coupons.ts` y `functions/src/index.ts` (`checkCoupon`) para cupones `discount` (Bs), `barberIds`, `validDays`, `validHours`, `maxUses`, `maxUsesPerClient` y validación contra fecha/hora de la cita.
- [x] Actualizar `functions/src/booking/store.ts`, `release.ts` y `paymentReview.ts` para cálculo de precio/adelanto, incremento/devolución idempotente de `usedCount`, y no acumulación con servicio gratis.
- [x] Actualizar cálculo de reparto en `functions/src/admin/summary.ts` y `functions/src/admin/barbers.ts` para calcular comisión del barbero sobre `basePrice ?? price`.

## 2. Admin UI (Negocio › Cupones)
- [x] Crear `src/services/adminCouponsService.ts`.
- [x] Crear `src/components/admin/coupons/AdminCouponsTab.tsx` y `CouponFormSheet.tsx` (Figma `46:7211` y `54:11192`), con soporte para `?dias=...&horas=...` y copia de enlace `/reservar?cupon=CODE`.
- [x] Integrar `AdminCouponsTab` en `src/pages/admin/AdminBusinessPage.tsx` y documentar en `docs/componentes.md`.

## 3. Flujo guiado Cliente y Cobro Barbero
- [x] Actualizar `src/store/booking.ts` para mantener el cupón al elegir servicio/barbero/horario y actualizar `src/services/bookingService.ts`.
- [x] Crear `src/components/booking/CouponBanner.tsx` y mover el input de cupón al Paso 1 (`ServiceStepPage.tsx`, con soporte `?cupon=CODIGO`, precio tachado y filtrado).
- [x] Actualizar `BarberStepPage.tsx`, `ScheduleStepPage.tsx`, `DayPicker.tsx` y `TimeSlotGrid.tsx` para filtrar y atenuar opciones no válidas con el cupón.
- [x] Actualizar `PaymentStepPage.tsx`, `BookingSummary.tsx`, `AppointmentCard.tsx`, `UpcomingAppointmentCard.tsx`, `ChargeSheet.tsx` y `BarberAgendaPage.tsx` para mostrar el descuento y saldo real.

## 4. Pruebas y verificación
- [x] Agregar tests unitarios en `functions/src/admin/coupons.test.ts`, `functions/src/booking/coupons.test.ts` y tests de UI en `AdminBusinessPage.test.tsx` / `ServiceStepPage.test.tsx` / `ScheduleStepPage.test.tsx`.
- [x] Ejecutar `npx.cmd @fission-ai/openspec validate cupones-descuento-flujo-guiado` y `npm.cmd run check` hasta pasar sin errores.
