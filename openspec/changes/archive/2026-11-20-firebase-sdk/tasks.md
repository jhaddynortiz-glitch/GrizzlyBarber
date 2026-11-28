# Tasks: firebase-sdk

## 1. Dependencias y despliegue

- [x] 1.1 Instalar `firebase` (dependencia) y `firebase-tools` (devDependency); verificar que `npm ls firebase firebase-tools` los lista sin errores
- [x] 1.2 Crear `.firebaserc` con `prueba-435d6` y el script `deploy:hosting` (`npm run check && firebase deploy --only hosting`); verificar con el primer despliegue a Hosting

## 2. Cliente Firebase

- [x] 2.1 Tipar las variables `VITE_*` en `src/vite-env.d.ts` (`ImportMetaEnv`); verificar con `npm run typecheck`
- [x] 2.2 Implementar `readFirebaseEnv()` en `src/config/firebase.ts` que valida las variables obligatorias y lanza un error con la lista de faltantes; verificar con los tests de `src/config/firebase.test.ts`
- [x] 2.3 Inicializar y exportar `app`, `auth`, `db` y `functions` (región desde `VITE_FIREBASE_FUNCTIONS_REGION`, por defecto `us-central1`) e importar el módulo en `main.tsx`; verificar que con el `.env` local la app se inicializa con el proyecto `prueba-435d6`

## 3. Documentación

- [x] 3.1 Actualizar `.env.example` con todas las variables y su descripción; verificar que cada `import.meta.env.VITE_*` del código aparece en el archivo
- [x] 3.2 Agregar al `README.md` la sección "Entorno Local" (configurar `.env`, activar Auth y Firestore, desplegar); verificar que los comandos documentados existen en `package.json`

## 4. Verificación integral

- [x] 4.1 `npm run check` pasa (lint, formato, tipos, tests y build)

## Workflow follow-up

- Ejecutar `/opsx-verify` y `/opsx-archive`, y mover la tarjeta a "✅ hecho".
