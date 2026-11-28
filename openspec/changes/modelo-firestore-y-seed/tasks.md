# Tasks: modelo-firestore-y-seed

## 1. Tipos y servicios de datos

- [x] 1.1 Actualizar `src/types/index.ts` con `ServiceItem`, `Barber`, `Offering` y `Appointment` según D1 y `docs/producto.md` §8; verificar con `npm run typecheck`
- [x] 1.2 Crear `src/services/catalogService.ts` (D3) con funciones puras testeadas (catálogo visible, precio "desde", barberos por servicio) y consultas a Firestore simuladas; verificar con `npm test`

## 2. Reglas

- [x] 2.1 Actualizar los bloques `services` y `barbers` de `firestore.rules` (D4); verificar revisando el archivo y, tras `npm run deploy:rules`, que una escritura desde la app es rechazada — ✅ publicadas; escritura sin sesión a `services` → 403

## 3. Scripts de administración

- [x] 3.1 Instalar `firebase-admin`; crear `scripts/admin.mjs` (D5) con validación del proyecto, agregar `.secrets/` a `.gitignore` y `FIREBASE_SERVICE_ACCOUNT` a `.env.example`; verificar que `git check-ignore .secrets/x.json` lo ignora
- [x] 3.2 Crear `scripts/seed-data.json` (D8) y `scripts/seed.mjs` con validación y `--dry-run` (D6); tests de la validación; verificar con `npm test` y `npm run seed -- --dry-run`
- [x] 3.3 Crear `scripts/set-barber.mjs` (D7) con `--remove` y errores claros; verificar con `npm test` (lógica de argumentos y validación)

## 4. Documentación y verificación

- [x] 4.1 Documentar en el `README.md` cómo generar la clave, ejecutar el seed y asignar un barbero; verificar que los comandos existen en `package.json`
- [x] 4.2 El responsable ejecuta `npm run deploy:rules`, `npm run seed` y `npm run set-barber`; comprobar en el navegador que los servicios y barberos se leen sin sesión y que el usuario barbero entra a `/barbero/agenda` — ✅ 6 servicios y 3 barberos leídos sin sesión (200), `mateo-silva` vinculado a un usuario
- [x] 4.3 `npm run check` pasa

## Workflow follow-up

- Mover la tarjeta a "🧪 QA" al terminar.
