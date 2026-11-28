# Proposal: firebase-sdk

> Tarjeta de Trello: [`[infra] firebase-sdk`](https://trello.com/c/9BUQHS0R) · Épica: Fundación

## Why

Todas las funcionalidades de Grizzly Barber (auth, catálogo, reservas, pagos, agenda) dependen de Firebase, pero `src/config/firebase.ts` solo exportaba un objeto de configuración y el SDK no estaba instalado. Es la primera tarjeta de la Fundación porque desbloquea a todas las demás.

## What Changes

- Instalar el SDK modular de Firebase y exponer desde `src/config/firebase.ts` las instancias únicas de **App**, **Auth**, **Firestore** y **Functions**.
- Leer la configuración solo de variables de entorno y **detener la app al iniciar** con un mensaje claro si falta alguna variable obligatoria.
- Conectar la app al proyecto de Firebase `prueba-435d6` mediante el `.env` local (no versionado).
- Agregar `firebase-tools` como dependencia de desarrollo para los despliegues, con `.firebaserc` y el script `deploy:hosting` (ejecuta `npm run check` y publica solo Hosting).
- Documentar todas las variables en `.env.example` y el flujo en el `README.md`.

**Fuera de alcance:**
- **Emuladores locales de Firebase:** decisión del responsable (2026-11-20). Se desarrolla directamente contra `prueba-435d6`.
- Crear la carpeta `functions/` o escribir Cloud Functions, y el script de seed (tarjeta `[infra] cloud-functions-y-seed`).
- Cambios en `firestore.rules` y despliegue de reglas (se abordan después).
- Firebase Analytics.
- Servicios de datos, autenticación de usuarios o pantallas.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `platform-architecture`: se agregan requisitos sobre la configuración del cliente Firebase por variables de entorno y la documentación de esas variables.

## Impact

- **Código:** `src/config/firebase.ts`, `src/main.tsx` (inicialización al arrancar), `src/vite-env.d.ts` (tipos de `import.meta.env`).
- **Configuración:** `package.json` (dependencia `firebase`, devDependency `firebase-tools`, script `deploy:hosting`), `.firebaserc`, `.env.example`.
- **Documentación:** `README.md`.
- **Datos:** el desarrollo local escribe en el proyecto real `prueba-435d6`; no hay datos de clientes aún.
