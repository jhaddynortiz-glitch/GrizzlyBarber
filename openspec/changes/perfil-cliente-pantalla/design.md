# Design: perfil-cliente-pantalla

## Context

`users/{uid}` lo crea el cliente (`crear-cuenta`) con nombre, correo, celular, proveedor y `termsAcceptedAt`; `loyalty` lo escribe el servidor (`cobro-de-cita`); `rewards` legible por su dueño. `LoyaltyCard`, `BottomSheet`, `TextField`, `PhoneField`, `Toggle`, `SignOutButton` existen. El barbero no puede leer `users`. Figma `269-10077` bloqueado por la API. Motivación: ver `proposal.md`.

## Decisions

### D1. Código de miembro (`ensureMemberCode`, onCall, cliente)
Transacción: si `users/{uid}.memberCode` existe → lo devuelve. Si no, genera `#GZ-` + 4 caracteres (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) y reserva `memberCodes/{código}` con `tx.create` (unicidad); hasta 5 intentos. Escribe `memberCode` en el perfil. `memberCodes` sin acceso desde la app.

### D2. Ficha y recordatorios en el perfil
```ts
haircutProfile?: { style?: string; sides?: string; beard?: string; finish?: string }  // ≤ 60 c/u
reminders?: { push2h: boolean }
```
El cliente los escribe con `updateDoc` (reglas validan tipos y largos). Etiquetas en pantalla: "Estilo habitual", "Laterales", "Barba y líneas", "Acabado".

### D3. Reglas de `users`
- create/update: sin `role`, `loyalty`, `memberCode` (update tampoco `createdAt`).
- `validExtras()`: si viene `haircutProfile`, es mapa con solo esas claves y strings ≤ 60; si viene `reminders`, `push2h` es bool.

### D4. Datos editables
Hoja "Editar mis datos": nombre (3–60) y celular (`PhoneField`, +591). Guarda en `users` y actualiza el `displayName` de Firebase Auth y el store de sesión (`updateUser`).

### D5. Servicios gratis
`watchAvailableRewards(uid)`: `rewards where userId == uid and status == 'available'` (índices simples). En la tarjeta: "Tienes N servicio(s) gratis disponible(s)".

### D6. Ficha para el barbero (`getClientProfile`, onCall, barbero)
Entrada `{ appointmentId }`; verifica `token.barberId == cita.barberId`; devuelve `{ name, phone, haircutProfile, clientNote, memberCode }` del cliente de la cita (nombre y celular actuales del perfil; los de la cita solo si faltan). En la agenda: "Ver ficha" (citas pendientes y finalizadas) abre una hoja de solo lectura; el cobro muestra la ficha bajo "Preferencias del cliente". Sin ficha: "El cliente aún no completó su ficha".

### D7. Recordatorios
`Toggle` "Recordarme 2 h antes de mi cita". Al activar: guarda `reminders.push2h = true` y llama `Notification.requestPermission()` si existe; si el permiso se niega, se guarda igual y se avisa "Activa las notificaciones del navegador para recibirlos". Texto aclaratorio: los recordatorios se enviarán cuando esté lista la función de notificaciones.

## Risks / Trade-offs

- **Ficha en texto libre** → flexible; si el Figma tiene opciones fijas se cambia el control sin cambiar el modelo.
- **Avatar con iniciales** hasta que exista Storage.

## Migration Plan

`npm run check`; el responsable ejecuta `npm run deploy:backend`.

## Open Questions

Ninguna: ficha en texto libre aprobada por el responsable (2026-11-23).
