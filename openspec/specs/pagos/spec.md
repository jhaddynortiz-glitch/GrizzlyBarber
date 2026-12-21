# pagos Specification

## Purpose
Cobro del adelanto de la reserva: QR estático del BNB con verificación del barbero, detrás de una interfaz de proveedor intercambiable (con un proveedor simulado para pruebas). No se usa Libélula. Fuente: `docs/producto.md` §6.1 y §7.

## Requirements

### Requirement: Abstracción del proveedor de pago
Payment logic SHALL depend on a `PaymentProvider` interface (create order, get status, refund) so that the payment method can be replaced without changing the booking flow. The current method is the shop's static BNB QR; no external gateway is integrated.

#### Scenario: Cambio de proveedor
- **WHEN** en el futuro se reemplaza el QR estático o el proveedor simulado por una pasarela externa
- **THEN** el flujo de reserva y las pantallas NO SHALL requerir cambios

### Requirement: Creación de la orden de pago en el servidor
Payment orders SHALL be created by a Cloud Function that computes the amount from the shop's fixed deposit (Bs 10 by default) and the stored appointment; the client MUST NOT send the amount. The same function SHALL create the appointment and hold its block.

#### Scenario: Crear orden
- **WHEN** el cliente llega al paso 4 con una cita `awaiting_payment`
- **THEN** el servidor MUST crear la orden por el adelanto fijo de la barbería (sin superar el precio guardado en la cita) y registrar un documento en `payments`
- **AND** MUST devolver al cliente solo el QR, el monto y la fecha límite

#### Scenario: Monto manipulado
- **WHEN** una solicitud del cliente incluye un monto distinto
- **THEN** el servidor MUST ignorarlo y usar el monto calculado

#### Scenario: Redondeo del adelanto
- **WHEN** el adelanto configurado o el precio que lo limita no es un monto entero en bolivianos
- **THEN** el servidor MUST redondearlo a 2 decimales

### Requirement: Confirmación por notificación del proveedor
If a payment gateway with notifications is used, its payments SHALL be confirmed only through the provider notification (webhook) received by a Cloud Function, verified for authenticity and processed idempotently. Authenticity SHALL be verified by querying the order status from the provider, never by trusting the notification body alone. With the static QR (current method) there is no notification: confirmation follows "Pago con QR estático y verificación del barbero".

#### Scenario: Notificación válida dentro del plazo
- **WHEN** llega una notificación auténtica de pago de una orden vigente
- **THEN** el servidor MUST marcar el pago como `paid` y la cita como `confirmed`

#### Scenario: Notificación duplicada
- **WHEN** la misma notificación llega más de una vez
- **THEN** el servidor MUST procesarla una sola vez

#### Scenario: Pago fuera de plazo
- **WHEN** llega una notificación de pago de una cita ya `expired`
- **THEN** el servidor MUST registrar el pago como `late` para devolución manual y NO SHALL confirmar la cita

#### Scenario: Notificación falsa
- **WHEN** llega una notificación de una orden que el proveedor no reporta como pagada
- **THEN** el servidor MUST ignorarla y NO SHALL modificar la cita

### Requirement: Devoluciones
When a deposit must be refunded (cancellation more than 2 hours before, or a late payment), the system SHALL mark it `refund_pending` until the refund is executed. For cancellations, the appointment `depositStatus` SHALL also be `refund_pending`. How the shop executes the refund is pending a decision by the owner (`docs/producto.md` §11).

#### Scenario: Devolución pendiente
- **WHEN** una cita se cancela con más de 2 horas de anticipación
- **THEN** el pago MUST pasar a `refund_pending`
- **AND** el mecanismo de devolución MUST definirse por el responsable antes de automatizarlo

#### Scenario: Adelanto perdido
- **WHEN** una cita se cancela con 2 horas o menos de anticipación
- **THEN** el pago MUST pasar a `forfeited` y NO SHALL devolverse

### Requirement: Proveedor simulado
For testing, the system SHALL offer a `MockPaymentProvider` available only outside production.

#### Scenario: Simular pago en desarrollo
- **WHEN** un desarrollador usa la acción "Simular pago recibido" o "Simular vencimiento"
- **THEN** el sistema MUST producir el mismo efecto que la confirmación o el vencimiento reales

#### Scenario: Producción
- **WHEN** la app corre en producción
- **THEN** el proveedor simulado y sus acciones MUST estar deshabilitados

#### Scenario: Simular una cita ajena
- **WHEN** un usuario intenta simular el pago de una cita que no es suya
- **THEN** el servidor MUST rechazar la acción

### Requirement: Credenciales
Payment provider credentials SHALL live only in Cloud Functions secrets and MUST NOT be exposed to the frontend or the repository.

#### Scenario: Build del frontend
- **WHEN** se compila el frontend
- **THEN** el bundle NO SHALL contener credenciales de la pasarela

### Requirement: Pago con QR estático y verificación del barbero

Bookings SHALL require a fixed deposit (Bs 10 by default) paid through the shop's static BNB QR; the client MUST report the payment within the hold time and the barber MUST verify it before the appointment is confirmed.

#### Scenario: Cliente informa el pago
- **WHEN** el cliente paga con el QR y toca "Ya pagué" dentro de los 10 minutos
- **THEN** la cita queda "Por verificar" y el horario queda ocupado

#### Scenario: Barbero confirma
- **WHEN** el barbero confirma el pago de una cita "Por verificar"
- **THEN** la cita queda confirmada con su código y el adelanto como pagado

#### Scenario: Barbero rechaza
- **WHEN** el barbero rechaza el pago
- **THEN** la cita se cancela como "Pago no verificado" y el horario se libera

#### Scenario: Sin informar el pago
- **WHEN** pasan 10 minutos sin que el cliente toque "Ya pagué"
- **THEN** la retención vence y el horario se libera

### Requirement: Cupón de upgrade

A client SHALL be able to apply an upgrade coupon code while booking an eligible service; the server MUST validate it (exists, active, within dates, eligible service, one use per client), the client MUST pay the base service price, and the appointment MUST record the free upgrade so both client and barber see it.

#### Scenario: Cupón válido
- **WHEN** el cliente aplica `UPGRADEMASAJE` al reservar Platinum Experience
- **THEN** paga el precio de Platinum Experience y su cita muestra "+ Lavado con masaje (cupón)" en Mis Citas y en la agenda del barbero

#### Scenario: Cupón ya usado
- **WHEN** el cliente aplica un cupón que ya usó en otra cita activa o completada
- **THEN** se rechaza con "Ya usaste este cupón."

### Requirement: Cupón para dos personas

A client SHALL be able to apply a pair coupon to book two consecutive hours with the same barber for themselves and a companion at the coupon's total price, as a single appointment that holds both blocks with one deposit and one payment.

#### Scenario: Reserva para dos personas
- **WHEN** el cliente aplica `GRIZZLY2X70` y elige las 10:00 con Marco, con las 11:00 también libre
- **THEN** se crea una cita de 10:00 a 12:00 para 2 personas por 70 Bs que ocupa ambos bloques

#### Scenario: Hora siguiente ocupada
- **WHEN** con el cupón para dos personas la hora siguiente a la elegida no está libre
- **THEN** esa hora no se puede elegir y el servidor rechaza la reserva si se intenta

### Requirement: Cálculo de precio, adelanto y reparto con cupón de descuento
When a `discount` coupon is applied, the server SHALL compute `finalPrice = max(0, basePrice - discountBs)` and `depositAmount = min(configDeposit, finalPrice)` (setting `depositStatus: 'waived'` and skipping QR payment when `finalPrice === 0`). The barber's share in cash/summary calculations MUST be computed on the base price before the coupon discount, with 100% of `discountBs` absorbed by the salon.

#### Scenario: Descuento absorbe el adelanto o deja saldo en 0
- **WHEN** un cupón de descuento iguala o supera el precio del servicio (`finalPrice === 0`)
- **THEN** la cita MUST confirmarse sin cobro de adelanto (`depositStatus: 'waived'`)
- **AND** el cupón NO SHALL acumularse con un servicio gratis de Tarjeta Grizzly

#### Scenario: Reparto barbero/salón con cupón de descuento
- **WHEN** se completa una cita con `discountBs`
- **THEN** la comisión del barbero MUST calcularse sobre el precio base (`basePrice * barberSharePercent / 100`) y el descuento `discountBs` MUST descontarse íntegramente de la parte del salón
