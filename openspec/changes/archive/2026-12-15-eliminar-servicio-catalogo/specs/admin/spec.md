## ADDED Requirements

### Requirement: Eliminación segura de servicios del catálogo
The admin panel SHALL allow an administrator to permanently delete an existing base service from the "Configurar servicio" sheet after explicit confirmation, and the server Cloud Function SHALL reject deletion whenever at least one appointment references that `serviceId`, cleaning up barber offerings, coupon references, Storage images and logging the deletion in `adminLog` when allowed.

#### Scenario: Confirmación y eliminación de servicio sin citas
- **WHEN** el admin edita un servicio existente en `/admin/negocio`, pulsa "Eliminar servicio", confirma la acción y no existe ninguna cita en `appointments` con ese `serviceId`
- **THEN** la Cloud Function `deleteCatalogService` MUST eliminar `services/{serviceId}`, borrar `offerings.{serviceId}` en los barberos que lo tuvieran, retirar ese `serviceId` de `coupons.serviceIds` si aplica, limpiar su imagen en Storage y registrar `delete-service` en `adminLog` dentro de la transacción

#### Scenario: Rechazo cuando el servicio tiene citas asociadas
- **WHEN** el admin intenta eliminar un servicio para el cual existe al menos una cita en `appointments` (en cualquier estado)
- **THEN** la Cloud Function MUST rechazar la operación sin modificar `services`, `barbers`, `coupons` ni `adminLog`
- **AND** la hoja "Configurar servicio" MUST mostrar el mensaje de error indicando desactivar el servicio en lugar de eliminarlo

#### Scenario: Acceso denegado o parámetro inválido
- **WHEN** un usuario sin el claim `admin: true` invoca `deleteCatalogService` o envía un `serviceId` inválido o inexistente
- **THEN** la Cloud Function MUST rechazar la solicitud (`unauthenticated`, `permission-denied`, `invalid-argument` o `not-found`) sin modificar la base de datos
