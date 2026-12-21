# Proposal: Servicios de varios bloques (`[reservas] servicios-de-varios-bloques`)

- **Tarjeta de Trello:** [`[reservas] servicios-de-varios-bloques`](https://trello.com/c/VBe427Ey/116-reservas-servicios-de-varios-bloques)
- **Specs afectadas:** `openspec/specs/reservas/spec.md`, `openspec/specs/catalogo/spec.md`
- **Decisión de producto:** `docs/producto.md` §6.3 (A2, A4b) y §10 (2026-12-21)

## Qué se va a hacer

Permitir configurar servicios con duración variable entre **30 y 360 minutos** (atajos rápidos `30`, `60`, `120` min y entrada libre para otras duraciones) y hacer que las reservas, retenciones, disponibilidad del cliente y agenda del barbero reserven y liberen todos los bloques consecutivos de 1 hora que correspondan (`Math.ceil(durationMinutes / 60)`).

1. **Catálogo y oferta del barbero:**
   - Ampliar el rango válido de `durationMinutes` / `baseDuration` de `30–60` a `30–360` minutos en `createService`, `setOffering` y `saveCatalogService`.
   - En `OfferingSheet`, ofrecer atajos rápidos `30 min`, `60 min`, `120 min` más un campo numérico para otra duración (ej. `90`, `150`, `180`), mostrando cuántos bloques de 1 h ocupa.
   - En `ServiceFormSheet` (Admin), ampliar el stepper de duración hasta `360` min.
2. **Disponibilidad y Paso 3 (cliente):**
   - Calcular los bloques consecutivos requeridos (`blocksForDuration(durationMinutes) * (coupon?.type === 'pair' ? 2 : 1)`).
   - Un horario de inicio solo aparece libre si él y los bloques consecutivos siguientes están dentro de la jornada del barbero, sin bloqueos ni citas activas.
3. **Servidor (`createBooking`, `walkIn`, expiración, cancelación y cobro):**
   - Reutilizar `extraSlots` para almacenar los bloques consecutivos adicionales (`totalBlocks - 1`).
   - Validar que todos los bloques consecutivos estén dentro de la jornada y libres al crear la cita o registrar walk-in; al expirar, cancelar, liberar o cobrar anticipadamente, todos los `slotTimes` se manejan juntos.

## Por qué

Los barberos necesitan ofrecer tratamientos largos (como combos completos o colorimetría de 2 o más horas) que ocupen más de 1 bloque de 1 hora en la agenda sin permitir reservas superpuestas.

## Fuera de alcance

- Bloques menores a 1 hora (ej. turnos de 30 min): la agenda sigue dividida en bloques de 1 hora (A2).
