# Delta Specification: `admin` (`configuracion-del-negocio`)

## ADDED Requirements

### Requirement: Configuración del negocio en Ajustes
The admin panel under `/admin/negocio?tab=ajustes` SHALL display and allow editing the business configuration stored in `business_config/shop` and `business_config/loyalty` through a server Cloud Function validated with Zod (admin-only) and logged in `adminLog`. Changes MUST apply only to new bookings and newly issued rewards without altering existing appointments or issued rewards.

#### Scenario: Cargar valores actuales en Negocio › Ajustes
- **WHEN** el admin abre `/admin/negocio?tab=ajustes`
- **THEN** el sistema MUST cargar `business_config/shop` y `business_config/loyalty` (usando valores por defecto cuando falte algún campo opcional) y mostrar los bloques de **Pagos QR y reservas**, **Ventana de reservas**, **Tarjeta Grizzly**, **Reparto barbero/salón** y **Ubicación y horario**, además de **Cerrar sesión**

#### Scenario: Editar pagos QR, cuenta BNB y reparto barbero/salón
- **WHEN** el admin modifica el adelanto fijo en Bs, el tiempo para pagar el QR en minutos, los datos de la cuenta QR del BNB (banco, titular, número de cuenta, concepto, vigencia), la imagen del QR BNB o el porcentaje de reparto del barbero y pulsa "Guardar cambios"
- **THEN** la Cloud Function `updateBusinessConfig` MUST validar con Zod que el adelanto sea positivo y no supere el precio mínimo de los servicios activos, que el tiempo de pago sea un entero válido (entre 5 y 60 min) y que el reparto esté entre 1 y 100 %
- **AND** MUST actualizar `business_config/shop` y registrar la acción en `adminLog`
- **AND** las citas ya creadas MUST conservar su adelanto, plazo de pago y reparto originales

#### Scenario: Subir imagen del QR BNB a Storage
- **WHEN** el admin selecciona una nueva imagen de QR BNB en Ajustes
- **THEN** Firebase Storage MUST permitir la subida únicamente a usuarios con el claim `admin: true` (imagen menor a 5 MB en `/config/qr-bnb/...`) y rechazar a clientes o barberos sin acceso admin

#### Scenario: Configurar ventana de reservas
- **WHEN** el admin selecciona los días de anticipación entre `5`, `7`, `10`, `14` o `30` (10 por defecto) y guarda
- **THEN** la Cloud Function MUST persistir `bookingDays` en `business_config/shop`
- **AND** el selector de días del cliente, la disponibilidad en vivo, los bloqueos y días extra del barbero y las validaciones del servidor MUST usar el `bookingDays` configurado en lugar de un valor fijo

#### Scenario: Aplicar el tiempo de pago configurado a citas nuevas
- **WHEN** un cliente crea una reserva en el paso 4
- **THEN** el servidor MUST calcular `paymentDeadline` y `heldUntil` usando `holdMinutes` vigente en `business_config/shop` (10 minutos por defecto) en lugar de una constante fija

#### Scenario: Configurar Tarjeta Grizzly y vencimiento de premios
- **WHEN** el admin edita los cortes requeridos para 1 servicio gratis (`cutsRequired`, 5 por defecto) y la vigencia del premio en días (`rewardValidityDays`, 90 por defecto) y guarda
- **THEN** la Cloud Function MUST validar ambos enteros positivos y actualizar `business_config/loyalty`
- **AND** al completar un corte que otorgue un premio, el servidor MUST leer `cutsRequired` y `rewardValidityDays` de `business_config/loyalty` y guardar `expiresAt` en el documento creado en `rewards`
- **AND** la interfaz del cliente MUST mostrar la meta `cutsRequired` configurada

#### Scenario: Configurar ubicación y horario de atención
- **WHEN** el admin edita nombre, dirección, ciudad, coordenadas (`lat`, `lng`) o el horario semanal de atención en Ajustes y guarda
- **THEN** la Cloud Function MUST validar los rangos de coordenadas y bloques horarios y actualizar `business_config/shop`
- **AND** la sección "Nuestra ubicación" en el Inicio MUST reflejar los datos actualizados

#### Scenario: Validación y control de acceso en Cloud Function
- **WHEN** un usuario sin el claim `admin: true` invoca `updateBusinessConfig`, o un admin envía valores fuera de rango (ej. adelanto mayor al servicio activo más barato, `bookingDays` fuera de `{5, 7, 10, 14, 30}`)
- **THEN** la Cloud Function MUST rechazar la operación (`permission-denied` o `invalid-argument`) sin modificar `business_config` ni escribir en `adminLog`
