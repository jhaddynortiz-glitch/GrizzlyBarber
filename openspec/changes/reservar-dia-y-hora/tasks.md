## 1. Modelo y reglas

- [x] 1.1 Tipos `Slot`, `SlotStatus` y `blockedDates?` en `Barber`
- [x] 1.2 Bloque `slots` en `firestore.rules`: lectura pública, escritura bloqueada (D1)

## 2. Disponibilidad

- [x] 2.1 `availabilityService`: `bookingDays`, `blockStarts`, `isSlotTaken`, `dayAvailability` con tests (turnos, domingo, no laborable, bloqueado, hoy, retención vencida/vigente) (D2)
- [x] 2.2 `watchTakenSlots` + hook `useAvailability` con reloj de 1 minuto (D3)

## 3. Paso 3

- [x] 3.1 `selectSlot` / `clearSlot` en el store (D5) + tests
- [x] 3.2 `DayPicker` y `TimeSlotGrid` (D4)
- [x] 3.3 `ScheduleStepPage`: guardas, resumen, día inicial, selección, aviso de bloque perdido, "Continuar" → `/reservar/pago`; ruta (D4, D6)
- [x] 3.4 Tests de la página

## 4. Verificación

- [x] 4.1 `npm run check` en verde
- [x] 4.2 El responsable ejecuta `npm run deploy:rules`; revisión en el navegador contra el Figma `269-5816` (con un slot de prueba creado en la consola) — ✅ reglas publicadas; revisado y aprobado por el responsable
