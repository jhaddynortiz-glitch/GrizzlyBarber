# Proposal: Cupones de descuento y flujo guiado (`[feat] cupones-descuento-flujo-guiado`)

- **Tarjeta de Trello:** [`[feat] cupones-descuento-flujo-guiado`](https://trello.com/c/M5Wd6npX/121-feat-cupones-descuento-flujo-guiado)
- **Specs afectadas:** `admin`, `reservas`, `pagos`, `citas-cliente`, `agenda-barbero` (AD10)
- **Figma:** `46-7211`, `54-11192`, `1-882`, `151-6363`

## Qué se va a hacer

1. **Panel Admin (`/admin/negocio?tab=cupones`):**
   - CRUD completo de cupones vía Cloud Functions (`listAdminCoupons`, `saveAdminCoupon`, `toggleAdminCoupon`) validando claim `admin: true` y registrando en `adminLog`.
   - Soporte para cupones de descuento en Bs (`type: 'discount'`, `discountBs`) además de los existentes (`upgrade`, `pair`), con restricciones opcionales: `maxUses` (o sin límite), `maxUsesPerClient`, `serviceIds`, `barberIds`, `validDays` (`0..6`), `validHours` (`09:00..20:00`) y vigencia (`validFrom..validUntil`), más contador `usedCount`.
   - Pre-relleno desde Resumen › Demanda (`?dias=...&horas=...`) y copia rápida del enlace `/reservar?cupon=CODIGO`.
2. **Flujo guiado del Cliente (Pasos 1, 2, 3 y 4):**
   - Mover el input `¿Tienes un cupón?` del Paso 3 al **Paso 1 (`/reservar/servicio`)** y soportar pre-aplicación por URL (`/reservar?cupon=CODIGO`).
   - Banner superior en Pasos 1, 2 y 3 con código, resumen contextual y botón **`Quitar`**.
   - Filtrado visual (`opacity-35`, deshabilitado, etiqueta `"No aplica con este cupón"` / `"No aplica"`) en servicios (Paso 1, mostrando `~~precio~~ precioConDescuento`), barberos (Paso 2) y días/horas (Paso 3).
3. **Validación en servidor, reparto y devolución de usos:**
   - `checkCoupon` y `createBooking` validan todas las restricciones (contra la fecha de la cita, `usedCount < maxUses`, `maxUsesPerClient`, `serviceIds`, `barberIds`, `validDays`, `validHours`), con `discountBs` aplicado al precio (`finalPrice = max(0, price - discountBs)`), adelanto `min(deposit, finalPrice)` (`waived` si `0`), y no acumulable con servicio gratis.
   - Reparto de caja: el descuento en Bs sale **100 % de la parte de la barbería (salón)**; la comisión del barbero se calcula íntegra sobre el precio base.
   - Devolución atómica de `usedCount - 1` cuando la cita con cupón expira, se libera en Paso 4 o el barbero/admin rechaza el pago QR.
   - `ChargeSheet`, Agenda del barbero y Mis Citas reflejan el descuento y saldo real.

## Por qué

Los cupones actuales solo admiten `upgrade`/`pair` cargados por seed y se ingresan en Paso 3, lo que obliga al cliente a retroceder si el servicio o barbero no aplica, y no permite al admin crear promociones con descuento en Bs ni segmentar por barbero, día o hora.

## Fuera de alcance

- Acumulación de cupón de descuento con servicio gratis de Tarjeta Grizzly.
