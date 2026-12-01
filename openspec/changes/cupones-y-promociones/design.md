# Design: cupones-y-promociones

## D1 — Modelo

```ts
// coupons/{CODE}  (código en mayúsculas como id)
interface Coupon {
  type: 'upgrade' | 'pair';
  label: string;            // "2 personas por 70 Bs" · "Lavado con masaje gratis"
  serviceIds: string[];     // servicios para los que vale
  validFrom: string;        // "YYYY-MM-DD" (La Paz), inclusive
  validUntil: string;       // inclusive
  active: boolean;
  perk?: string;            // upgrade: "Lavado con masaje"
  price?: number;           // pair: precio total para 2 personas
}

// En la cita
coupon?: { code: string; type: 'upgrade' | 'pair'; label: string; perk?: string } | null;
extraSlots?: string[];      // pair: ["11:00"] → la cita ocupa 10:00 y 11:00
```

Reglas: `coupons` sin lectura ni escritura desde la app (`allow read, write: if false`).

## D2 — Validación (pura, `coupons.ts`)

`validateCoupon(coupon, { serviceId, date, uid, usedBefore })` → `{ ok, coupon } | { error }`:

- No existe o `active: false` → "Ese cupón no existe."
- Fuera de `validFrom`–`validUntil` (según la fecha de hoy en La Paz) → "Ese cupón venció." / "Ese cupón aún no está vigente."
- Servicio no incluido → "Ese cupón no vale para este servicio."
- `usedBefore` → "Ya usaste este cupón."

`usedBefore`: el cliente tiene otra cita con `coupon.code == CODE` en estado `awaiting_payment`, `payment_review`, `confirmed` o `completed` (consulta por `clientId` y `coupon.code`, filtrando el estado en código).

## D3 — `checkCoupon` (callable, cliente)

Entrada `{ code, serviceId, barberId }`. Devuelve `{ code, type, label, perk?, price? }` para mostrar en el paso 3. No reserva nada; `createBooking` vuelve a validar todo.

## D4 — `createBooking` con cupón

- `parseRequest` acepta `couponCode` opcional (se normaliza a mayúsculas).
- Upgrade: precio y adelanto del servicio base; `coupon` con `perk`.
- Pair:
  - `price = coupon.price`; adelanto `depositFor(price)`.
  - La hora siguiente debe ser del horario del barbero ese día, no estar bloqueada por regla y estar libre; si no: "Para 2 personas necesitas también la hora siguiente libre."
  - Se retienen los dos slots en la misma transacción; `extraSlots = [siguiente]`.
- `slotTimes(a) = [a.startTime, ...(a.extraSlots ?? [])]` y todos los cambios de slot (retener, reservar, vencer, cancelar, rechazar, cobro anticipado) recorren esa lista.
- Cobro anticipado (`slotReleased`): libera los bloques que aún no empezaron.

## D5 — Paso 3

- Debajo de los horarios: "¿Tienes un cupón?" → campo + "Aplicar". Aplicado: chip con la etiqueta y "Quitar".
- Pair: una hora solo se puede elegir si la siguiente del mismo día también está libre; el resumen dice "10:00 – 12:00 · 2 personas · 70 Bs". Si la hora elegida deja de servir, se deselecciona.
- El código vive en el store de la reserva (`couponCode` y el resultado de `checkCoupon`); cambiar de servicio o barbero lo quita.

## D6 — Dónde se ve

- `BookingSummary` (paso 4, turno confirmado): precio del cupón, "2 personas" o "+ Lavado con masaje (cupón)".
- Mis Citas (próximas y completadas): la mejora o "2 personas".
- Agenda: la cita aparece en sus bloques con "2 personas" y la mejora; los demás bloques ocupados por la misma cita muestran "Continúa: Juan Pérez (2 personas)".
- Cobro: precio de la cita (70 Bs) y la mejora como recordatorio.

## D7 — Seed

`coupons` en `seed-data.json`; validación: código `^[A-Z0-9-]{4,20}$`, tipo válido, servicios existentes, fechas `YYYY-MM-DD` con desde ≤ hasta, `perk` obligatorio en upgrade y `price` > 0 en pair. El seed escribe `coupons/{CODE}` con `merge`.
