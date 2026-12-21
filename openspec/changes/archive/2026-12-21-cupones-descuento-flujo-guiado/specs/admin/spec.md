# Delta Specification: `admin` (`cupones-descuento-flujo-guiado`)

## ADDED Requirements

### Requirement: Gestión de cupones desde Negocio › Cupones
The admin panel under `/admin/negocio?tab=cupones` SHALL list all coupons with status toggle, usage progress (`usedCount / maxUses`), summary, copyable `/reservar?cupon=CODE` link, and a "Configurar cupón" sheet (`saveAdminCoupon`) validated with Zod (admin-only, logged in `adminLog`) supporting `discount` (Bs), `serviceIds`, `barberIds`, `validDays`, `validHours`, `validFrom..validUntil`, `maxUses` and `maxUsesPerClient`. Query params `?dias=...&horas=...` from Demanda SHALL prefill the creation sheet.

#### Scenario: Crear y editar cupón de descuento
- **WHEN** el admin abre `/admin/negocio?tab=cupones`, pulsa "+ Cupón" (o "Editar"), configura código, descuento en Bs, texto visible, límites, servicios, barberos, días, horarios y vigencia, y guarda
- **THEN** la Cloud Function `saveAdminCoupon` MUST validar los datos con Zod, guardar en `coupons/{CODE}` y registrar la acción en `adminLog`

#### Scenario: Activar o desactivar cupón
- **WHEN** el admin cambia el interruptor de un cupón
- **THEN** `toggleAdminCoupon` MUST actualizar `coupons/{CODE}.active` y registrar en `adminLog` sin afectar citas ya creadas
