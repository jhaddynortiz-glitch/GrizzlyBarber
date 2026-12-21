# Delta Specification: `reservas` (`cupones-descuento-flujo-guiado`)

## ADDED Requirements

### Requirement: Flujo guiado de cupones desde el Paso 1
The client SHALL enter or pre-apply a coupon code only in Step 1 (`/reservar/servicio` or via `?cupon=CODE`), see an active coupon banner across Steps 1, 2 and 3 with a "Quitar" action, and see non-matching services, barbers, days or hours visually dimmed (`opacity: 0.35`) and disabled. Matching services in Step 1 SHALL display the original price struck through next to the discounted price.

#### Scenario: Aplicar cupón en Paso 1 y filtrar Pasos 1, 2 y 3
- **WHEN** el cliente ingresa o llega con `?cupon=CODE` en el Paso 1 y el cupón es válido
- **THEN** Pasos 1, 2 y 3 MUST mostrar el banner superior con código, resumen y botón "Quitar"
- **AND** los servicios, barberos, días y horas que no cumplen las restricciones del cupón MUST mostrarse atenuados y deshabilitados

#### Scenario: Validación atómica y devolución de uso
- **WHEN** `createBooking` crea una cita con cupón
- **THEN** MUST validar todas las restricciones contra la fecha y hora de la cita, incrementar `usedCount` atómicamente si tiene `maxUses`, y decrementar `usedCount` si la cita expira, es liberada en Paso 4 o su pago QR es rechazado
