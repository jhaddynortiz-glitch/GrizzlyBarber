## 1. Backend y reglas

- [x] 1.1 `setOffering` con `parseOffering` + tests (D3)
- [x] 1.2 Reglas: `slots` bloqueados por el barbero (D1) y `barbers.blockedDates` (D2); quitar los campos de la versión anterior
- [x] 1.3 Seed conserva `offerings` y `blockedDates` + test (D5)

## 2. Datos (frontend)

- [x] 2.1 `blocked` en slots y disponibilidad; agenda muestra "Bloqueado" + tests (D1)
- [x] 2.2 `barberProfileService`: bloquear/desbloquear hora y día, oferta; `profileDay` puro + tests

## 3. Pantalla (Figma 41-16709)

- [x] 3.1 Encabezado, días con cupos e "Inactivo todo el día" con aviso
- [x] 3.2 Grilla de horas con estados, "Ahora" y Bloquear/Desbloquear hora
- [x] 3.3 Mis servicios: activar/pausar, editar precio y duración, agregar servicio
- [x] 3.4 Quitar la versión anterior (pausa, turno, alertas, sillón) y tests de la página

## 4. Verificación

- [x] 4.1 `npm run check` en verde
- [x] 4.2 Responsable: `npm run deploy:backend`; comparar con el Figma y probar que un día/hora bloqueados no se puedan reservar — ✅ desplegado y aprobado por el responsable
