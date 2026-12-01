# Proposal: cupones-y-promociones

> Tarjeta de Trello: [`[pagos] cupones-y-promociones`](https://trello.com/c/SRHTCphy) · Fuente: "Especificaciones Web - Grizzly Barber: Configuración, Horarios, Cupones y Pagos" (2026-11-30), sección 5 · Decisiones del responsable (2026-12-01)

## Why

El documento pide dos promociones: un cupón de upgrade (se paga el servicio base y se recibe una mejora gratis) y un cupón para compartir (precio especial para dos personas, ej. 2x70 Bs) para atraer clientes nuevos por recomendación.

## What Changes

- **Cupones por código:** el cliente escribe un código (ej. `GRIZZLY2X70`) en el **paso 3**, debajo de los horarios, y toca **"Aplicar"**.
  - Se valida en el servidor; si no aplica, se explica por qué (no existe, venció, no vale para ese servicio, ya lo usaste).
  - Se puede quitar antes de continuar.
- **Los define el responsable** en `seed-data.json` (`coupons`) y se cargan con `npm run seed`. Cada cupón tiene:
  - código, tipo (`upgrade` o `pair`), servicios para los que vale, vigencia (desde / hasta) y si está activo;
  - **1 uso por cliente** (una reserva cancelada, vencida o con pago rechazado devuelve el uso).
- **Cupón de upgrade:**
  - Se paga el precio del servicio base; la cita lleva la mejora anotada, por ejemplo **"+ Lavado con masaje (cupón)"**.
  - La ven el cliente (paso 4, turno confirmado, Mis Citas) y el barbero (agenda y cobro). No cambia la duración.
- **Cupón para compartir (2 personas):**
  - El cliente reserva para él y un acompañante: **dos horas seguidas con el mismo barbero**, por el precio del cupón (ej. 70 Bs en total).
  - En el paso 3, con el cupón aplicado, solo se pueden elegir horas cuya hora siguiente también esté libre, y se muestra "10:00 – 12:00 · 2 personas".
  - Es **una sola cita** que ocupa los dos bloques: un adelanto (Bs 10), un pago, un código de turno y un cobro.
  - El barbero la ve en su agenda como "2 personas" en ambos bloques. Cancelar, vencer o rechazar el pago libera los dos.
- **Ejemplos en el seed** (✏️ a confirmar con el dueño: códigos, servicios, precio y fechas):
  - `GRIZZLY2X70`: 2 personas, 70 Bs, Gold Experience, hasta el 31/12/2026.
  - `UPGRADEMASAJE`: Platinum Experience + "Lavado con masaje", hasta el 31/12/2026.

**Fuera de alcance:**
- Pantalla para crear cupones o ver sus usos.
- Límite total de usos por cupón, descuentos en porcentaje y cupones automáticos.
- Cupón para dos personas con barberos distintos o en horas no seguidas.
- Nombre del acompañante.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `pagos`: nuevos requisitos "Cupón de upgrade" y "Cupón para dos personas".

## Impact

- **Functions:**
  - Nuevo `booking/coupons.ts` (validación pura) y callable `checkCoupon`.
  - `createBooking` acepta `couponCode`: valida, aplica precio o mejora y, para 2 personas, retiene dos bloques.
  - Todo lo que toca `slots` usa los bloques de la cita (`slotTimes`): vencimiento, cancelar (cliente y barbero), rechazo de pago y cobro.
- **Firestore:** colección `coupons` (sin lectura pública: se valida con la callable); campos `coupon` y `extraSlots` en la cita.
- **Frontend:** campo de cupón en el paso 3 y estado en el store de la reserva; resumen con mejora o "2 personas"; agenda, cobro, Mis Citas y turno confirmado.
- **Datos:** `coupons` en `seed-data.json` y su validación.
- **Deploy:** `npm run seed`, `deploy:backend`, `deploy:hosting`.
