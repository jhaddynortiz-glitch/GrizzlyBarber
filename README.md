# Grizzly Barber 💈

Plataforma web moderna para la barbería **Grizzly barber**, que incluye sistema de reservas de turnos en tiempo real, catálogo interactivo de servicios, perfiles y disponibilidad de barberos, y panel de administración.

Desarrollada bajo la metodología **Spec-Driven Development (SDD)** con **OpenSpec**, impulsada con tareas gestionadas desde **Trello**, persistencia en **Firebase Cloud Firestore** y alojada en **Firebase Hosting**.

---

## 🚀 Tecnologías

- **Base de Datos:** Firebase Cloud Firestore (NoSQL en tiempo real)
- **Hosting:** Firebase Hosting (CDN Global)
- **Frontend:** React + Vite + TypeScript
- **Estilos & UI:** Tailwind CSS + Lucide Icons + Radix / Shadcn UI
- **Estado Global:** Zustand
- **Validación:** React Hook Form + Zod
- **Metodología:** Spec-Driven Development (SDD) con OpenSpec

---

## 📜 Reglas de Desarrollo

> [!IMPORTANT]
> **REGLA DE ORO:** Consulta [AGENTS.md](AGENTS.md) antes de comenzar cualquier desarrollo. Todo nuevo componente, módulo o vista **debe pasar obligatoriamente por una especificación previa de OpenSpec** originada en una tarjeta de Trello.

---

## 💻 Entorno Local

La app trabaja directamente contra el proyecto de Firebase **`prueba-435d6`** (no se usan emuladores).

**Prerrequisito:** Node.js 20+.

1. Instala dependencias: `npm install`
2. Copia `.env.example` a `.env` y completa las variables `VITE_FIREBASE_*` (Consola de Firebase → Configuración del proyecto → Tus apps → App web). Si falta alguna, la app se detiene al iniciar indicando cuáles.
3. Ejecuta `npm run dev`.

En la consola de Firebase deben estar activos **Authentication** y **Firestore**:

- **Authentication → Método de acceso:** habilitar **Correo electrónico/contraseña** y **Google**.
- **Authentication → Configuración → Dominios autorizados:** deben figurar `localhost` y el dominio de Hosting (`prueba-435d6.web.app`).
- Para probar el login sin registrarte: **Authentication → Usuarios → Agregar usuario**.

> ⚠️ Todo lo que hagas en local (usuarios, citas, datos de prueba) se guarda en el proyecto real `prueba-435d6`.

Publicar en Firebase Hosting: `npx firebase login` (una vez) y `npm run deploy:hosting`.

---

## 🗄️ Datos y roles (administración)

Los servicios, los barberos y el rol de barbero se cargan con scripts que usan una **cuenta de servicio** (acceso total al proyecto: nunca la subas ni la compartas).

1. **Clave:** Consola de Firebase → ⚙️ Configuración del proyecto → **Cuentas de servicio** → **Generar nueva clave privada**. Guárdala como `.secrets/service-account.json` (la carpeta está en `.gitignore`). El script verifica que la clave sea del proyecto de `VITE_FIREBASE_PROJECT_ID`.
2. **Reglas:** `npm run deploy:rules` (servicios y barberos de solo lectura desde la app).
3. **Datos de ejemplo:** edita `scripts/seed-data.json` si quieres y ejecuta:
   ```powershell
   npm run seed -- --dry-run   # valida y muestra lo que haría
   npm run seed                # escribe en Firestore (repetirlo no duplica; borra los servicios que ya no estén)
   ```
4. **Barbero:** el usuario debe existir (registrado en la app). Luego:
   ```powershell
   npm run set-barber -- correo@ejemplo.com marco-barber
   npm run set-barber -- correo@ejemplo.com marco-barber --remove   # revertir
   ```
   Asigna los claims `role: 'barber'` y `barberId` (con este último las reglas le dejan leer **solo** sus citas en la Agenda). El usuario debe cerrar sesión y volver a entrar; desde entonces entra a la Agenda.
5. **Limpiar datos de prueba** (no se puede deshacer): borra todas las citas y horarios ocupados, y los barberos que ya no estén en `seed-data.json` (quitando el rol a su cuenta). Conserva cuentas, perfiles, pagos y recompensas.
   ```powershell
   npm run reset-data              # muestra lo que borraría
   npm run reset-data -- --confirm # borra
   ```

---

## ⚡ Atajos de OpenSpec (`/opsx-*`)

Puedes utilizar estos comandos en el chat del asistente para guiar el desarrollo de principio a fin:

| Atajo                    | Descripción                                                                    |
| :----------------------- | :----------------------------------------------------------------------------- |
| `/opsx-propose <nombre>` | Crea una propuesta completa (`proposal.md`, `specs/`, `design.md`, `tasks.md`) |
| `/opsx-apply <nombre>`   | Implementa las tareas aprobadas en `tasks.md`                                  |
| `/opsx-verify <nombre>`  | Valida la implementación contra la especificación                              |
| `/opsx-archive <nombre>` | Consolida el cambio en las specs maestras y lo archiva                         |
| `/opsx-explore <tema>`   | Analiza la base de código y resuelve dudas previas                             |
| `/opsx-sync`             | Sincroniza las especificaciones sin archivar                                   |
| `/opsx-new <nombre>`     | Inicia un cambio guiado paso a paso                                            |
| `/opsx-continue`         | Crea el siguiente artefacto pendiente                                          |
| `/opsx-update`           | Actualiza artefactos de planificación                                          |
| `/opsx-onboard`          | Tutorial interactivo de OpenSpec                                               |

---

## 🛠️ Comandos Frecuentes

```powershell
# Calidad: lint + formato + tipos + tests + build (obligatorio antes de pasar a QA)
npm run check

# Por separado
npm run lint          # ESLint (npm run lint:fix para corregir lo automático)
npm run format        # Prettier (npm run format:check solo verifica)
npm run typecheck     # TypeScript
npm test              # Vitest (npm run test:watch en modo observador)

# Validar la coherencia de OpenSpec
npx.cmd @fission-ai/openspec validate

# Listar especificaciones maestras
npx.cmd @fission-ai/openspec list --specs

# Desplegar en Firebase Hosting
firebase deploy --only hosting

# Desplegar reglas de seguridad en Firestore
firebase deploy --only firestore:rules
```

## 🌎 Entornos: dev y producción

|                     | Dev (pruebas)                                                | Producción                                                              |
| ------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Proyecto Firebase   | `prueba-435d6` (alias `dev`)                                 | `grizzly-barber-prod` (alias `prod`)                                    |
| Config del frontend | `.env`                                                       | `.env` + `.env.prod` (`vite build --mode prod`)                         |
| Config de Functions | `functions/.env.prueba-435d6` (QR estático, modo de pruebas) | `functions/.env.grizzly-barber-prod` (QR estático, sin modo de pruebas) |
| Cuenta de servicio  | `.secrets/service-account.json`                              | `.secrets/service-account.prod.json`                                    |

**Dev** (todos los comandos de siempre van a dev):

- `npm run deploy:hosting`: compila y publica el frontend. No revisa tipos ni corre tests.
- `npm run deploy:hosting:full`: corre `npm run check` y publica.
- `npm run deploy:backend`: reglas, índices y todas las Functions.
- `npm run deploy:functions -- functions:createBooking,functions:cancelByBarber`: solo esas Functions.
- `npm run seed`, `npm run set-barber -- <correo> <barbero>`, `npm run reset-data`.

**Producción** (piden escribir `grizzly-barber-prod` para confirmar):

- `npm run deploy:prod`: check completo + frontend, reglas, índices y Functions.
- `npm run deploy:prod:hosting`: solo el frontend.
- `npm run seed:prod`: carga el catálogo en producción.
- `npm run set-barber:prod -- <correo> <barbero>`: vincula un barbero en producción.
- `reset-data` **no funciona en producción**.
