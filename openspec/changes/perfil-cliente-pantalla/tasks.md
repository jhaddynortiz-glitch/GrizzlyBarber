## 1. Backend

- [x] 1.1 `ensureMemberCode` con reserva única + tests de generación (D1)
- [x] 1.2 `getClientProfile` para el barbero asignado (D6)
- [x] 1.3 Reglas de `users` (campos protegidos, ficha, recordatorios) y `memberCodes` (D3)

## 2. Datos (frontend)

- [x] 2.1 Tipos y `userProfileService`: leer/guardar ficha, datos y recordatorios; `watchAvailableRewards` + tests (D2, D4, D5)

## 3. Pantalla Perfil

- [x] 3.1 Encabezado (iniciales, nombre, código, miembro desde) y Tarjeta Grizzly con servicios gratis
- [x] 3.2 Mis datos + hoja de edición (D4)
- [x] 3.3 Ficha técnica + hoja "Actualizar mi fórmula de corte"
- [x] 3.4 Recordatorios (D7) y Cerrar sesión
- [x] 3.5 Tests de la página

## 4. Barbero

- [x] 4.1 "Ver ficha" en la agenda y preferencias en el cobro (D6) + tests

## 4b. Hallado al revisar

- [x] 4b.1 Cuenta sin `users/{uid}` (entró con Google desde el login): tarjeta "Completa tu perfil" (nombre, celular, términos) + test
- [x] 4b.2 Perfil obligatorio (pedido del responsable): `ProfileGate` en Reservar/Mis Citas/Perfil → `/completar-perfil?redirect=…`; `createBooking` rechaza reservas sin perfil + tests
- [x] 4b.3 Ficha del barbero con nombre y celular actuales del perfil
- [x] 4b.4 Trigger `syncClientContactOnProfile`: al crear/editar el perfil, copia nombre y celular a todas las citas del cliente (pedido del responsable: el nombre puede llegar después de la primera reserva) + tests

## 5. Verificación

- [x] 5.1 `npm run check` en verde
- [x] 5.2 Responsable: `npm run deploy:backend`; revisar perfil, editar datos y ficha, y verla como barbero — ✅ desplegado y aprobado por el responsable
