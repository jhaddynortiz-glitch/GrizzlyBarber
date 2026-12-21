# Proposal: Configuración del negocio (`[admin] configuracion-del-negocio`)

- **Tarjeta de Trello:** [`[admin] configuracion-del-negocio`](https://trello.com/c/gI24Oyf8/99-admin-configuracion-del-negocio)
- **Specs afectadas:** `openspec/specs/admin/spec.md` (principal; impacta dinámicamente en la lectura de parámetros por `reservas`, `pagos`, `agenda-barbero` y `fidelizacion`)
- **Figma:** [`46-7646`](https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=46-7646) (página Producción)

## Qué se va a hacer

Implementar la pestaña **Ajustes** dentro de **Negocio** (`/admin/negocio?tab=ajustes`) para que el administrador pueda editar sin desplegar código los parámetros operativos del negocio almacenados en `business_config/shop` y `business_config/loyalty`:

1. **Pagos QR y reservas:**
   - Adelanto fijo en Bs (debe ser mayor a 0 y no superar el precio mínimo de los servicios activos).
   - Tiempo para pagar el QR en minutos (10 por defecto).
   - Cuenta QR del BNB (banco, titular, número de cuenta, concepto, vigencia) y subida/reemplazo de la imagen del QR BNB a Firebase Storage (solo admin).
   - Reparto barbero/salón (% del barbero, 70 % por defecto).
2. **Ventana de reservas:**
   - Selector de días de anticipación entre **5, 7, 10, 14 o 30** (10 por defecto).
   - Sustituir el uso fijo de `BOOKING_DAYS` en el flujo de reserva, disponibilidad del cliente, agenda/bloqueos/días extra del barbero y validaciones del servidor para leer el valor configurado (con 10 como respaldo).
   - Sustituir el uso fijo de `HOLD_MINUTES` en la creación de citas para leer los minutos configurados al momento de crearla.
3. **Tarjeta Grizzly (fidelización):**
   - Cortes necesarios para 1 servicio gratis (`cutsRequired`, 5 por defecto).
   - Vigencia del premio en días (`rewardValidityDays`, 90 por defecto); al generarse un premio en `rewards`, guardar `expiresAt` calculado desde la fecha de creación.
   - Mostrar la meta configurada en la UI del cliente (`LoyaltyCard` y textos de fidelización).
4. **Ubicación y horario de atención:**
   - Nombre, dirección, ciudad, coordenadas (`lat`, `lng`) y horario semanal de atención (`openingHours`) consumidos por la sección **Nuestra ubicación** del Inicio.
5. **Persistencia y auditoría:**
   - Nueva Cloud Function `updateBusinessConfig` validada con Zod, restringida a usuarios con claim `admin: true`, que actualiza `business_config/shop` y `business_config/loyalty` y registra el cambio en `adminLog`.
   - Mantener el botón **Cerrar sesión** accesible en Negocio › Ajustes y respetar que los cambios aplican a reservas/premios nuevos sin alterar citas ya creadas (S3, AD8).

## Por qué

Actualmente la pestaña **Ajustes** de `/admin/negocio` muestra "Pantalla en construcción" y varios parámetros críticos (`BOOKING_DAYS = 10`, `HOLD_MINUTES = 10`, `CUTS_REQUIRED = 5`, `rewardValidityDays = 90`, reparto barbero/salón, cuenta QR BNB, ubicación) están fijos en código o requieren editar Firestore manualmente. Esto impide al dueño ajustar la operación del salón sin un deploy.

## Fuera de alcance

- Selector de flujo QR manual vs. automático (`qrVerificationMode`): pertenece a la tarjeta `[pagos] flujo-qr-manual-y-automatico`.
- Pestaña **Cupones** en `/admin/negocio`: pertenece a `[admin] cupones-y-promociones`.
- Expiración automática programada de premios vencidos si no existe ya (este cambio guarda `expiresAt` al emitir el premio y lo valida/muestra según la regla vigente).
- Despliegue a producción (se documentará en `tasks.md` cualquier dato inicial necesario en `scripts/seed-data.json`).
