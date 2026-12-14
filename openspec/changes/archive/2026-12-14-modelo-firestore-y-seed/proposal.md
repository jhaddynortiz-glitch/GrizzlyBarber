# Proposal: modelo-firestore-y-seed

> Tarjeta de Trello: [`[datos] modelo-firestore-y-seed`](https://trello.com/c/IBuCv2ji) · Épica: Fundación

## Why

Las pantallas de Inicio, Reservar y Agenda necesitan servicios y barberos reales en Firestore, y nadie puede entrar como barbero porque no hay forma de asignar ese rol (no hay panel de administración). Esta tarjeta define el modelo de datos del catálogo, los servicios de lectura para las pantallas y los scripts que cargan datos de ejemplo y asignan el rol de barbero.

## What Changes

- **Modelo de datos** (tipos TypeScript alineados con `docs/producto.md` §8):
  - `services/{id}`: catálogo base (nombre, descripción, categoría, precio y duración sugeridos, destacado "TOP", orden, activo).
  - `barbers/{id}`: perfil del barbero (nombre, rango, biografía, especialidades, turno, días laborables, sillón, rating, cortes realizados, activo) y su **oferta** de servicios con precio y duración propios.
  - `Appointment`: tipo actualizado al modelo del producto (lo usarán las tarjetas de reserva; sin lógica aquí).
- **Servicios de lectura** en `src/services/catalogService.ts`: servicios activos, barberos activos, barberos que ofrecen un servicio y precio "desde" por servicio. Con tests.
- **Reglas de Firestore:** lectura pública de `services` y `barbers` (el Inicio se ve sin sesión); escritura solo desde scripts de administración (Admin SDK). Se quitan las referencias al rol `admin`, que no existe.
- **Scripts de administración** (se ejecutan en la máquina del responsable con una cuenta de servicio):
  - `npm run seed`: carga servicios y barberos de ejemplo desde `scripts/seed-data.json`; idempotente (repetirlo no duplica).
  - `npm run set-barber -- <correo> <id-barbero>`: asigna el rol de barbero (custom claim) a un usuario existente y lo vincula a su perfil de barbero.
- **Datos de ejemplo** tomados del Figma (servicios y barberos de las pantallas), editables en `scripts/seed-data.json`.

**Fuera de alcance:**
- Imágenes de servicios y barberos (las incorpora la tarjeta `[cliente] inicio`).
- Escritura de la oferta por el propio barbero (pantalla sin diseño) y reglas de `appointments` (tarjetas de reserva).
- Cloud Functions.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `catalogo`: la oferta del barbero se guarda dentro de su documento (`barbers/{id}.offerings`) en lugar de una subcolección, y el catálogo base y los barberos se cargan con el script de seed.
- `auth`: el requisito "Asignación de roles" se precisa con el script `set-barber`.

## Impact

- **Código:** `src/types/index.ts`, `src/services/catalogService.ts` (+ tests), `scripts/seed.mjs`, `scripts/set-barber.mjs`, `scripts/admin.mjs`, `scripts/seed-data.json`.
- **Firestore:** colecciones `services` y `barbers` (primer uso); `firestore.rules` (bloques `services` y `barbers`).
- **Dependencias:** `firebase-admin` (solo desarrollo).
- **Secretos:** archivo de cuenta de servicio en `.secrets/` (excluido de git) y variable `FIREBASE_SERVICE_ACCOUNT` en `.env`.
