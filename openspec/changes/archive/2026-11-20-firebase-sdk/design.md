# Design: firebase-sdk

## Context

- `src/config/firebase.ts` solo exportaba `firebaseConfig`; el paquete `firebase` no estaba instalado.
- El proyecto de Firebase es **`prueba-435d6`** (Auth y Firestore a activar en la consola). Todavía no existe la carpeta `functions/`.
- Por decisión del responsable (2026-11-20) **no se usan emuladores**: el desarrollo local trabaja contra el proyecto real.
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Un único punto de inicialización de Firebase, tipado y con errores claros si falta configuración.
- Que ninguna credencial quede en el código ni en el repositorio.

**Non-Goals:**
- Emuladores locales.
- Servicios de datos, stores de Zustand, hooks, componentes o estilos.
- Colecciones de Firestore: no se crea ni modifica ninguna; el modelo vigente sigue en `docs/producto.md` §8.

## Decisions

### D1. SDK modular (`firebase` v13) con instancias exportadas desde `src/config/firebase.ts`
Se exportan `app`, `auth`, `db` y `functions` ya inicializados y se importa el módulo en `main.tsx` para que la validación ocurra al arrancar.
- *Alternativa:* inicializar en cada servicio → riesgo de inicializaciones duplicadas.
- *Alternativa:* React Context para Firebase → innecesario: las instancias son singletons.

### D2. Validación de variables al iniciar
`readFirebaseEnv()` valida `API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID` y `APP_ID` y lanza un `Error` que lista las faltantes. `STORAGE_BUCKET` y `MESSAGING_SENDER_ID` son opcionales.
- *Alternativa:* valores por defecto vacíos → la app arranca "rota" y el error aparece lejos de la causa.

### D3. Sin emuladores; un solo proyecto (`prueba-435d6`)
- *Alternativa descartada:* Firebase Emulator Suite → requiere Java 21 en cada máquina; el responsable prefiere trabajar contra el proyecto real.
- *Consecuencia:* los datos de prueba (usuarios, seed, citas) quedan en `prueba-435d6`. Si más adelante se necesita separar desarrollo de producción, se crea un segundo proyecto y se cambia el `.env` (no requiere tocar código).

### D4. Región de Functions configurable
`VITE_FIREBASE_FUNCTIONS_REGION` (por defecto `us-central1`); la región definitiva se decide al desplegar las primeras Functions.

### D5. Despliegue
`firebase-tools` como devDependency (misma versión para todos), `.firebaserc` con `prueba-435d6` como proyecto por defecto y `npm run deploy:hosting` = `npm run check && firebase deploy --only hosting`. Se limita a Hosting para no publicar las reglas de Firestore actuales.

### Firestore, Zustand, componentes y Tailwind
No aplica en este cambio.

## Risks / Trade-offs

- **[Desarrollar contra el proyecto real]** → Las reglas de Firestore actuales tienen problemas conocidos; deben corregirse antes de cargar datos de clientes reales. Los datos de prueba se pueden limpiar desde la consola.
- **[Error al iniciar si falta configuración]** → El mensaje indica exactamente qué falta y dónde se define.
- **[Tamaño del bundle (~690 KB)]** al incluir Auth, Firestore y Functions → Se abordará con carga diferida cuando exista el enrutador.

## Migration Plan

Sin migración de datos. Para revertir basta con revertir el commit.
