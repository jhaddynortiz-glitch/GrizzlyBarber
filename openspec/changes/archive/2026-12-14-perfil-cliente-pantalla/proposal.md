# Proposal: perfil-cliente-pantalla

> Tarjeta de Trello: [`[cliente] perfil`](https://trello.com/c/H3G1ipCG) · Épica: Cliente · Figma `269-10077`

## Why

`/perfil` del cliente es un placeholder con "Cerrar sesión". El cliente no ve su código de miembro ni su tarjeta de sellos completa, no puede corregir sus datos ni dejar su **ficha técnica de corte**, y el barbero tiene "Ver ficha" deshabilitado.

## What Changes

- **Pantalla Perfil** según Figma (sin "Nivel Black" ni "250/300 pts"):
  - Avatar con iniciales, nombre, **código de miembro `#GZ-XXXX`** y "Miembro desde 2026".
  - **Tarjeta Grizzly:** sellos sobre 5 (como en el Inicio) y **servicios gratis disponibles** ("Tienes 1 servicio gratis").
  - **Mis datos:** correo (solo lectura), nombre y celular editables en una hoja (+591, 8 dígitos).
  - **Ficha técnica de corte:** estilo habitual, laterales, barba y líneas, acabado; "Actualizar mi fórmula de corte" abre una hoja para editarla.
  - **Recordatorios:** interruptor "Recordarme 2 h antes"; guarda la preferencia y pide permiso de notificaciones del navegador. *El envío de la notificación sigue pendiente (spec `perfil-cliente`).*
  - **Cerrar sesión** (ya existe).
- **Código de miembro:** Cloud Function `ensureMemberCode` (llamable, idempotente) asigna un código único `#GZ-XXXX` al primer ingreso al perfil (y a los usuarios existentes).
- **Ficha para el barbero:** Cloud Function `getClientProfile(appointmentId)` (solo el barbero asignado) devuelve nombre, ficha y nota. Se habilita **"Ver ficha"** en la agenda y el cobro muestra las **preferencias** del cliente.
- **Reglas de `users`:** el cliente no puede escribir `memberCode` (además de `role`, `createdAt` y `loyalty`); `haircutProfile` y `reminders` se validan (textos cortos, booleano).

**Supuesto a confirmar:** las cuatro opciones de la ficha son **texto libre corto** (máx. 60 caracteres) con ejemplos de ayuda ("Fade medio", "Tijera, 2 cm", "Perfilada", "Mate"), porque no pude ver el Figma. Si el diseño usa opciones fijas, se cambia.

- **Cuenta sin perfil** (entró con Google desde el login, que no crea el perfil): la pantalla pide completarlo con nombre, celular y aceptación de términos.

**Fuera de alcance:** foto de perfil (no hay Storage), envío de recordatorios, vencimiento de servicios gratis (§6.6 F5), cambiar correo o contraseña.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `perfil-cliente`: código de miembro asignado por el servidor, avatar con iniciales, ficha de texto corto, y la ficha visible al barbero vía servidor.

## Impact

- **Functions:** `functions/src/profile/{memberCode,clientProfile}.ts` (+ tests), exportadas en `index.ts`.
- **Reglas:** `users` (campos protegidos y validación de ficha y recordatorios).
- **Código:** `src/pages/ProfilePage.tsx` (+ test), `src/components/profile/*`, `src/services/userProfileService.ts` (lectura/edición de ficha, datos, recordatorios, servicios gratis), agenda ("Ver ficha" y preferencias en el cobro), tipos.
- **Despliegue (responsable):** `npm run deploy:backend`.
