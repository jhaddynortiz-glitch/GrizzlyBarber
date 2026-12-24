# Producto: Grizzly Barber

> **Estado:** Borrador v1.5, con las decisiones del responsable hasta el 2026-12-15 incorporadas (ver §10).
> **Fuente:** Figma [`O3yzw69M3XGcDPRlRrQs0U`](https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo), página **Produccion** (reemplaza al archivo `Grizzlybarber` desde el 2026-12-15), solo las secciones aprobadas **CLIENTE**, **BARBERO**, **PERFIL (barbero)** y **SUPER ADMIN**. El resto del archivo se considera sugerencia no aprobada. Los IDs de nodo de §4.1–§4.3 todavía son del archivo anterior.
> **Uso:** Este documento es la fuente de verdad funcional. Las specs de OpenSpec y las tarjetas de Trello se derivan de aquí. Lo que no está aquí no se implementa.

Leyenda: ✅ confirmado (diseño o decisión) · ❓ por confirmar · 🚫 fuera del alcance actual · ✏️ requiere ajuste en Figma

---

## 1. Visión

Plataforma web **mobile-first** (PWA) para la barbería Grizzly Barber en **Miraflores, La Paz**, Bolivia. Permite:

- Al **cliente**: reservar un turno pagando un adelanto por QR, gestionar sus citas, valorar el servicio, acumular cortes para obtener un servicio gratis y guardar su ficha técnica de corte.
- Al **barbero**: ver su agenda del día, atender y cobrar el saldo, y gestionar su disponibilidad, sus servicios, sus precios y sus tiempos.
- Al **administrador (Super Admin)**: ver los indicadores del negocio y gestionar barberos, reservas, clientes, catálogo, cupones y la configuración de la barbería.

Contexto local: moneda **Bs**, teléfonos **+591** por defecto (se aceptan otros países), pago del adelanto con el **QR estático del BNB** (QR interoperable) y verificación del barbero.

---

## 2. Alcance actual

| Incluido ✅                                           | Excluido 🚫                                                                           |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------ |
| Auth (email + contraseña, Google)                     | Niveles de cliente (Black / Gold / VIP)                                               |
| App del cliente: Inicio, Reservar, Mis Citas, Perfil  | Pantallas del barbero **Mi Sillón** y **Caja** (se crearán tareas cuando se aprueben) |
| App del barbero: Agenda, Cobro, Perfil                | Varios admins con permisos distintos (hay un solo acceso admin)                       |
| Pago del adelanto con QR estático (BNB)               | Recompensas intermedias ("Ritual Barba")                                              |
| Fidelización básica: **5 cortes = 1 servicio gratis** | Multi-sucursal, Apple/Google Wallet, coctelería                                       |
| **Panel de administración (Super Admin)** (§4.4)      |                                                                                       |
| Sección **Nuestra ubicación** en el Inicio (§6.8)     |                                                                                       |

La **carga inicial** (servicios base, barberos, roles) se hace con **scripts de seed**. Con el panel de administración, el catálogo, los cupones, los barberos y la configuración se gestionan desde allí; el rol `admin` se asigna siempre por script. Ver §7.

---

## 3. Roles

| Rol              | Descripción                                                                                                                                              | Navegación inferior                                                         |
| :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| **Cliente** ✅   | Usuario registrado que reserva y gestiona sus citas.                                                                                                     | Inicio · Reservar · Mis Citas · Perfil                                      |
| **Barbero** ✅   | Profesional que atiende turnos, cobra y administra **sus propios** servicios, precios y horarios.                                                        | Agenda · Perfil ✏️ (quitar Mi Sillón y Caja mientras no estén aprobadas)    |
| **Admin** ✅     | Dueño o encargado de la barbería (Super Admin). Ve y gestiona todo el negocio (§4.4, §6.7). Es un **acceso que se suma** al rol de cliente o de barbero. | Resumen · Barberos · Reservas · Usuarios · Negocio                          |
| **Visitante** ✅ | Sin sesión: puede ver el Inicio y recorrer los pasos 1–3 de Reservar; para pagar (paso 4), ver sus citas o su perfil debe iniciar sesión.                | Inicio · Reservar · Mis Citas · Perfil (Mis Citas y Perfil llevan al login) |

- Todos los roles usan el mismo login. Después de autenticarse se redirige según el rol (con acceso admin → `/admin`).
- **Admin no es un rol aparte:** un cliente o un barbero puede tener además acceso admin y conserva todo lo de su rol (el barbero sigue con su agenda; el cliente sigue reservando). Cambia entre el panel y su área desde Perfil y Negocio.
- El rol **barbero no se autoasigna**: lo otorga el responsable con un script o el admin desde el panel (§4.4).
- El acceso **admin no se autoasigna ni se otorga desde la app**: solo con un script con Admin SDK.

---

## 4. Mapa de la plataforma

Enlace base: `https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=<id>`

### 4.1 Acceso (compartido)

| Pantalla         | Ruta propuesta      | Figma            | Contenido                                                                                                                                                                                                                                          |
| :--------------- | :------------------ | :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Iniciar sesión   | `/login`            | `670-4123` ✏️    | **Email + contraseña** y botón **"Continuar con Google"**, "Recordarme", "¿Olvidaste tu clave?", link a registro, Términos y Privacidad. _El diseño usa celular + contraseña y debe ajustarse._                                                    |
| Crear cuenta     | `/registro`         | `670-4257` ✏️    | Nombre completo*, **email***, celular* (+591 por defecto o elegir otro país; dato de contacto, no de login), contraseña* (mín. 8), aceptar términos*. Botón "Registrarse con Google". _En el diseño el email es opcional; pasa a ser obligatorio._ |
| Completar perfil | `/completar-perfil` | ❓ sin diseño ✏️ | Después del primer ingreso con Google: pedir celular y aceptación de términos.                                                                                                                                                                     |
| Recuperar clave  | `/recuperar`        | ❓ sin diseño    | Email de restablecimiento de Firebase Auth.                                                                                                                                                                                                        |

### 4.2 Cliente

| Pantalla                     | Ruta propuesta           | Figma          | Contenido                                                                                                                                                                                                                                                  |
| :--------------------------- | :----------------------- | :------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inicio                       | `/`                      | `426-14704`    | Hero, "Tu próximo turno confirmado", carta de servicios, carrusel de barberos (rating, disponibilidad hoy, "Elegir"), "La experiencia Grizzly", **tarjeta de fidelización** ✏️ (ver §6.6), **Nuestra ubicación** (`864-4038`, §6.8), CTA "Agenda tu cita". |
| Reservar · Paso 1 Servicio   | `/reservar/servicio`     | `269-1059`     | Servicios con foto, descripción y precio **desde** (el precio final depende del barbero).                                                                                                                                                                  |
| Reservar · Paso 2 Barbero    | `/reservar/barbero`      | `269-7085`     | Barberos que ofrecen el servicio, con rating, especialidades, disponibilidad y **su precio y duración** para ese servicio ✏️.                                                                                                                              |
| Reservar · Paso 3 Día y hora | `/reservar/horario`      | `269-5816`     | Días con cupos libres y grilla de horarios del barbero elegido.                                                                                                                                                                                            |
| Reservar · Paso 4 Pago       | `/reservar/pago`         | `269-8773`     | Resumen, total, adelanto fijo (Bs 10), QR estático del BNB, temporizador de 10:00. Si se usa un **servicio gratis** no hay pago (§6.6).                                                                                                                    |
| Reservar · Verificando       | — (estado)               | `269-9288`     | "Detectando transferencia…" / "Por verificar" mientras el barbero confirma el pago.                                                                                                                                                                        |
| Reservar · Confirmado        | `/reservar/confirmado`   | `269-9447`     | Pase con código `#GB-XXXXX`, barbero, fecha, hora y duración, dirección y sillón, desglose y saldo a pagar en el salón.                                                                                                                                    |
| Mis Citas · Próximas         | `/citas`                 | `269-10286`    | Fecha, cuenta regresiva, barbero, servicio, dirección + "Ver mapa", desglose, "Cancelar cita".                                                                                                                                                             |
| Mis Citas · Completadas      | `/citas?tab=completadas` | `269-10382`    | Valoración (estrellas + comentario) o botón "Valorar corte".                                                                                                                                                                                               |
| Mis Citas · Canceladas       | `/citas?tab=canceladas`  | `269-10470`    | Motivo, anticipación y estado del adelanto (devuelto o perdido).                                                                                                                                                                                           |
| Modal Cancelar               | — (bottom sheet)         | `269-10580`    | Política de reembolso + motivo.                                                                                                                                                                                                                            |
| Modal Valorar                | — (bottom sheet)         | `269-10510`    | Estrellas, chips de lo destacado, comentario.                                                                                                                                                                                                              |
| Perfil                       | `/perfil`                | `269-10077` ✏️ | Datos del cliente, **progreso de cortes (x/5)** y servicios gratis disponibles, ficha técnica de corte, recordatorios, cerrar sesión. _Quitar "Nivel Black" y la barra de 250/300 pts._                                                                    |

### 4.3 Barbero

| Pantalla         | Ruta propuesta       | Figma            | Contenido                                                                                                                                                                                                                                                               |
| :--------------- | :------------------- | :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agenda           | `/barbero/agenda`    | `565-3563`       | Turnos del día con filtros (Todos, En atención, Próximo) y botón **"Registrar walk-in"** en bloques libres ✏️. Por turno: cliente, servicio, duración, abono, nota del cliente, "1ª vez", indicador de **servicio gratis**.                                             |
| Cobro de turno   | — (bottom sheet)     | `12-14370`       | Total, abono, saldo por cobrar, método (QR o pagar en caja), notas y preferencias del cliente. Al confirmar, la cita pasa a `completed` y **suma un corte** al cliente.                                                                                                 |
| Perfil barbero   | `/barbero/perfil`    | `41-16709`       | Rating, cortes realizados, estado actual + pausa; turno y jornada semanal; alertas VIP ✏️ (sin walk-ins express); **Mis especialidades: precio y duración editables** ("Editar catálogo y tiempos"); preferencias de sillón; bloquear días o vacaciones; cerrar sesión. |
| Editar servicios | `/barbero/servicios` | ❓ sin diseño ✏️ | Activar o desactivar servicios del catálogo base y fijar su precio y duración.                                                                                                                                                                                          |

### 4.4 Admin (Super Admin) ✅

Sección **SUPER ADMIN** del Figma nuevo (rediseñada; decisiones del 2026-12-15). Navegación inferior: **Resumen · Barberos · Reservas · Usuarios · Negocio**. Reservas no tiene frame propio: se implementa una versión provisional (decisión 2026-12-15).

| Pantalla                    | Ruta propuesta          | Figma                           | Contenido                                                                                                                                                                                                                                                                                                                                                                                                                       |
| :-------------------------- | :---------------------- | :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Resumen · Caja              | `/admin`                | `12-5575`                       | Periodo (Hoy, Semana, Mes) con calendario. Entrada en bruto (QR vs efectivo, variación), ticket promedio, cortes (app / local), canceladas, ingresos por semana y rendimiento por barbero.                                                                                                                                                                                                                                      |
| Resumen · Conversión        | `/admin?tab=conversion` | `12-5832`                       | Embudo de 5 pasos de la web, resultado de pagos QR, servicios vistos vs reservados, motivos de cancelación, "Crear cupón gancho".                                                                                                                                                                                                                                                                                               |
| Resumen · Demanda           | `/admin?tab=demanda`    | `12-6103`                       | Ocupación por hora (L–D), cupos libres vs ocupados, retención de clientes, "Crear cupón para horas flojas".                                                                                                                                                                                                                                                                                                                     |
| Barberos                    | `/admin/barberos`       | `37-6547`                       | Lista con estado (activo, en pausa, inactivo), cortes, ingresos y rating. Filtros Todos, Activos, Inactivos. "+ Agregar" (hoja `37-6838`: correo + n.º de sillón) y "Quitar rol" (hoja `38-7019`).                                                                                                                                                                                                                              |
| Detalle de barbero          | `/admin/barberos/:id`   | `37-6887`, `37-7392`, `37-7801` | Pestañas **Métricas** (caja y cuentas), **Agenda** (citas, finalizar y cobrar) y **Servicios** (disponibilidad de días y horas, bloquear hora, servicios que ofrece).                                                                                                                                                                                                                                                           |
| Reservas y cancelaciones ✏️ | `/admin/reservas`       | —                               | **Provisional, sin frame propio** (usa la lista de Usuarios `40-7060` y las tarjetas de cita `37-7392`). Buscador (código, cliente, barbero). Filtros: Incidencias, Todas, Canceladas, No-show. **Aprobar / rechazar QR** y **marcar devolución como hecha** (solo registra que se devolvió; el cómo sigue en §11.1). Incidencias = pagos QR por verificar + devoluciones pendientes. Acciones pendientes en el Resumen · Caja. |
| Usuarios                    | `/admin/usuarios`       | `40-7060`, `40-7283`            | Totales (total, nuevos del mes, % que vuelven). Buscador y filtros (Todos, Frecuentes, Con premio). Ficha del cliente: código, contacto, cortes, gasto, canceladas, sellos, ficha técnica y últimas citas. **Frecuente:** 3+ cortes. **Vuelven:** % de clientes con 1+ corte que tienen 2+. **Gastado:** precio de las completadas. **Canceladas:** solo las del propio cliente. Incluye cuentas sin perfil completo.           |
| Negocio                     | `/admin/negocio`        | `46-7211`, `46-7435`, `46-7646` | Pestañas **Cupones** (hoja `54-11192`), **Servicios** del catálogo base (hoja `52-7623`) y **Ajustes** (pagos QR y reservas, ventana de reservas, Tarjeta Grizzly). Cerrar sesión.                                                                                                                                                                                                                                              |

----------------------- | :---------------------- | :--------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resumen | `/admin` | `871-4049` | Periodo (Hoy, Semana, Mes, Rango). **Acciones pendientes** (QR por verificar, devoluciones). Ingresos, completadas (app / walk-in), cancelaciones (y no-show), rating global; ingresos salón vs barberos y QR vs efectivo; ingresos de los últimos 7 días; motivos de cancelación; **embudo de la web**; top barberos. |
| Barberos | `/admin/barberos` | `871-4250` | Lista con estado (activo, en pausa, inactivo), cortes, ingresos, rating y % de cancelación. Filtros por estado. Botón "+ Nuevo". |
| Detalle de barbero | `/admin/barberos/:id` | `873-4048` | Pestañas **Métricas y caja**, **Agenda de hoy** y **Servicios**. Acciones: editar perfil, precios y horarios; desvincular correo; desactivar. |
| Nuevo barbero | `/admin/barberos/nuevo` | `873-4158` | 1. Cuenta (correo de una cuenta registrada; el rol `barber` lo asigna una Cloud Function). 2. Perfil público (nombre, rango, sillón, especialidades). 3. Días y turno. 4. Servicios que ofrece. "Guardar y activar barbero". |
| Reservas y cancelaciones | `/admin/reservas` | `873-4233` | Buscador (código, cliente, barbero). Filtros: Incidencias, Todas, Canceladas, No-show. **Aprobar / rechazar QR** y **marcar devolución como hecha**. |
| Usuarios | `/admin/usuarios` | `874-4048` | Totales (registrados, nuevos del mes, recurrentes). Buscador y filtros (frecuentes, con corte gratis, con cancelaciones). Ficha del cliente: código, contacto, cortes, gasto, sellos, ficha técnica e historial de citas. |
| Negocio | `/admin/negocio` | `874-4160` | Finanzas y pagos QR (reparto barbero/salón, adelanto fijo, cuenta QR BNB), **catálogo base**, **cupones**, fidelización y ubicación. Cerrar sesión. |

---

## 5. Flujos principales

### 5.1 Registro e inicio de sesión ✅

1. El cliente se registra con email y contraseña, o con Google.
2. Si entra con Google por primera vez, completa su celular y acepta los términos.
3. Se crea `users/{uid}` con `role: 'client'`.
4. Después de iniciar sesión, si tiene acceso admin (`admin: true`) se redirige a `/admin`; si `role == 'barber'`, a `/barbero/agenda`; si no, a `/`.

### 5.2 Reserva (cliente): 4 pasos ✅

1. Servicio → 2. Barbero (con su precio y duración) → 3. Día y hora → 4. Pago del adelanto.
   Los pasos 1–3 no piden sesión. Al pasar al paso 4, el visitante inicia sesión o se registra (y completa su perfil si falta) y vuelve al pago con su selección.
2. Al entrar al paso 4 se crea la cita en `awaiting_payment` y se **retiene el horario 10 minutos**.
3. Se registra el cobro del adelanto (fijo, Bs 10) y se muestra el **QR estático del BNB** con los datos de la cuenta.
4. El cliente paga desde la app de su banco y toca **"Ya pagué"** (con su número de operación o comprobante): la cita queda **"Por verificar"**. El barbero confirma el pago y la cita pasa a `confirmed` con su pase; si lo rechaza, se cancela como "Pago no verificado".
5. Si vence el tiempo sin pago, la cita pasa a `expired` y se libera el horario.
   - Si el cliente sale del paso 4 **dentro de la app** (paso anterior, atrás, navegación inferior) con el horario retenido, se le avisa: "Si sales de este paso, perderás el horario reservado". Si confirma, la cita pasa a `cancelled` ("Liberada por ti") y el horario se libera al instante.
   - Salir a la app del banco, cambiar de pestaña o bloquear el teléfono **no** libera el horario; recargar o cerrar la pestaña solo muestra el aviso del navegador.
6. Si el cliente tiene un **servicio gratis** y decide usarlo, se omite el pago y la cita se confirma directamente (§6.6).

### 5.3 Cancelación (cliente) ✅

- Con **más de 2 h** de anticipación se devuelve el adelanto ❓ (mecanismo de devolución por definir, §11). Con 2 h o menos, se pierde.
- Si la cita usaba un servicio gratis: con más de 2 h se devuelve el beneficio, con menos se pierde ❓.
- El motivo es obligatorio.

### 5.4 Atención y cobro (barbero) ✅

1. El barbero ve su agenda del día.
2. Al terminar abre el cobro, registra el método de pago del saldo y confirma.
3. La cita pasa a `completed` y el sistema suma un corte a la tarjeta de fidelización del cliente.

### 5.5 Valoración (cliente) ✅

Después de una cita completada: estrellas (1–5), chips de lo destacado y comentario. Una valoración por cita.

### 5.6 Gestión del barbero ✅

El barbero define su turno, los días laborables, pausas y días bloqueados, y el **precio y la duración de cada servicio que ofrece**.

### 5.7 Administración ✅

1. El responsable da el acceso admin con un script (a un cliente o a un barbero). Al iniciar sesión, el admin entra a `/admin`.
2. **Alta de barbero:** el admin ingresa el correo de una cuenta ya registrada; una Cloud Function le asigna el rol `barber` y crea su documento con perfil, horario y servicios.
3. **Incidencias:** el admin ve los pagos por verificar y las devoluciones pendientes de todos los barberos; puede aprobar o rechazar un QR (igual que el barbero) y marcar una devolución como hecha.
4. **Negocio:** el admin edita el catálogo base y los cupones sin desplegar código.

---

## 6. Reglas de negocio

### 6.1 Pagos

| #   | Regla                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Estado                |
| :-- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- |
| P1  | El adelanto es un **monto fijo de Bs 10** (configurable por la barbería), sin superar el precio del servicio.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | ✅                    |
| P2  | El pago se hace con el **QR estático del BNB**. El cliente informa el pago y **el barbero lo verifica**; el botón del cliente nunca confirma la cita. No se usa Libélula (2026-12-14).                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ✅                    |
| P2c | **Modo de verificación del QR** (lo elige el admin; aplica solo a reservas nuevas): **Manual · Comprobante** (P2, por defecto) o **Automático · API Banco**: el servidor genera un QR dinámico por reserva y el webhook del banco, verificado consultando al banco, confirma la cita sin el barbero. Un pago que llega con la cita ya vencida queda como devolución pendiente (Reservas › Incidencias). El modo Automático cobra con la API **Pago Simple QR del Banco Económico** (QR de uso único por reserva, aviso de pago protegido y verificado con el banco, QR anulado al vencer o liberar); el Manual sigue con el QR estático del BNB. | ✅                    |
| P2b | Para pruebas existe un **proveedor simulado** (`MockPaymentProvider`): genera un QR de prueba y permite simular "pago recibido" o "pago vencido". Nunca está activo en producción.                                                                                                                                                                                                                                                                                                                                                                                                                                                               | ✅ (decisión técnica) |
| P3  | El horario queda retenido **10 minutos** mientras se espera el pago.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | ✅                    |
| P4  | La integración se aísla detrás de una interfaz `PaymentProvider` para poder cambiar el método de pago (por ejemplo, integrar una pasarela en el futuro) sin tocar el flujo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ✅ (decisión técnica) |
| P5  | El saldo se paga en el salón (QR o caja). No pasa por la plataforma: solo se registra el método.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | ✅                    |

### 6.2 Servicios y precios

| #   | Regla                                                                                                                          | Estado |
| :-- | :----------------------------------------------------------------------------------------------------------------------------- | :----- |
| S1  | Existe un **catálogo base** de servicios (nombre, descripción, foto, categoría, precio y duración sugeridos).                  | ✅     |
| S2  | Cada barbero puede **ofrecer o no** cada servicio y fijar **su propio precio y duración**.                                     | ✅     |
| S3  | Un cambio de precio **no afecta citas ya creadas**: la cita guarda una copia del precio y la duración del momento de reservar. | ✅     |
| S4  | El catálogo base lo gestiona el **admin** desde el panel; el **barbero** también puede crear servicios nuevos desde su perfil. | ✅     |

### 6.3 Agenda

| #   | Regla                                                                                                                                                                                                                                                                         | Estado                       |
| :-- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------- |
| A1  | Turnos: Mañana 09:00–14:00, Tarde 14:00–21:00. Domingo libre por defecto.                                                                                                                                                                                                     | ✅ / ❓ ¿cada barbero elige? |
| A2  | La agenda se divide en **bloques de 1 hora** (09:00, 10:00, …). Cada cita ocupa **según la duración del servicio** (`Math.ceil(duración / 60)` bloques consecutivos; 1 bloque hasta 60 min, 2 hasta 120 min, etc.).                                                           | ✅                           |
| A3  | Los bloques disponibles se calculan con la jornada del barbero, sus bloqueos y sus citas activas. Un turno de mañana tiene 5 bloques (09–14) y uno de tarde 7 (14–21).                                                                                                        | ✅                           |
| A4  | Solo se puede reservar dentro de la **ventana de reservas**: hoy y los días siguientes hasta completar los **días de anticipación** que configura el admin (5, 7, 10, 14 o 30; **10 por defecto**). Para hoy solo se muestran los bloques que aún no empezaron.               | ✅                           |
| A4b | Los servicios duran entre **30 y 360 min** (con atajos de 30, 60 y 120 min y duración variable); cuando superan 60 min ocupan los bloques consecutivos de 1 h correspondientes.                                                                                               | ✅                           |
| A4d | **Clientes sin reserva (walk-in):** el barbero los registra desde su agenda en un bloque libre de hoy (nombre y celular). El bloque deja de estar disponible en la app y, si el celular coincide con un cliente registrado, el corte suma a su tarjeta. No se cobra adelanto. | ✅                           |
| A4c | **No existen bloques menores a 1 hora.** Se elimina el concepto "Walk-ins express / espacios de 20 min": generaría una cola imposible de atender.                                                                                                                             | ✅                           |
| A5  | Máximo de citas activas por cliente.                                                                                                                                                                                                                                          | ❓ (propuesta: 1)            |

### 6.4 Cancelación

| #   | Regla                                                                                                     | Estado |
| :-- | :-------------------------------------------------------------------------------------------------------- | :----- |
| C1  | Con más de 2 h: se devuelve el adelanto. Con 2 h o menos: se pierde.                                      | ✅     |
| C2  | Motivo obligatorio: "Llegaré tarde", "Imprevisto personal", "Imprevisto laboral", "Quiero otro servicio". | ✅     |

### 6.5 Notificaciones

| #   | Regla                                                                    | Estado                    |
| :-- | :----------------------------------------------------------------------- | :------------------------ |
| N1  | Recordatorio push 2 h antes del turno.                                   | ✅ / ❓ ¿entra en el MVP? |
| N2  | "Hueco anticipado": avisar si el barbero libera un horario más temprano. | ❓ (propuesta: fase 2)    |

### 6.6 Fidelización: "Tarjeta Grizzly" (propuesta v1) ✅

> Modelo de **tarjeta de sellos**, simple de entender y de cambiar después en otro requerimiento.

| #   | Regla                                                                                                                                                                              |
| :-- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Cada cita **completada** suma **1 corte** a la tarjeta del cliente.                                                                                                                |
| F2  | Solo suman las citas que el barbero cierra en el cobro. **No suman** las canceladas, las expiradas, las inasistencias ni las citas pagadas con un servicio gratis.                 |
| F3  | Al llegar a **5 cortes** se genera **1 servicio gratis** y la tarjeta vuelve a 0.                                                                                                  |
| F4  | ⏳ **Por definir por el responsable:** qué servicio cubre el beneficio (cualquiera, uno específico o hasta un valor tope).                                                         |
| F5  | El beneficio **vence** a los días que configura el admin (**90 por defecto**), contados desde que se genera. Es personal y no se puede transferir ni canjear por dinero.           |
| F6  | Al reservar con servicio gratis **no se cobra adelanto**. Si el cliente cancela con más de 2 h, recupera el beneficio. Si cancela con 2 h o menos o no se presenta, **lo pierde**. |
| F7  | Los cortes se suman **en el servidor** (Cloud Function al pasar la cita a `completed`). El cliente no puede modificarlos.                                                          |
| F8  | Las reglas (cortes necesarios, tope de valor, vencimiento) se guardan como **configuración** (`business_config/loyalty`) para poder ajustarlas sin desplegar código.               |

**Ajustes de UI ✏️**

- Reemplazar "Puntos Grizzly 250/300 pts" por una tarjeta de **5 sellos** ("3 de 5 cortes · te faltan 2 para tu servicio gratis").
- En el Home y el Perfil, mostrar los servicios gratis disponibles y su vencimiento.
- En el paso 4 de la reserva, un interruptor "Usar mi servicio gratis".
- Quitar "Acumulas 25 pts" de Mis Citas. Reemplazar por "Esta cita suma 1 corte a tu tarjeta".
- Quitar el nivel "Black" del perfil.

### 6.7 Administración

| #    | Regla                                                                                                                                                                                                                                                                                                                                                                                                                                   | Estado |
| :--- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- |
| AD1  | El acceso admin es el **custom claim `admin: true`**, asignado solo por script (Admin SDK) y sumado al rol base (cliente o barbero). No existe pantalla para crear admins.                                                                                                                                                                                                                                                              | ✅     |
| AD2  | Toda escritura del admin (alta o baja de barbero, catálogo, cupones, configuración, aprobación de QR, devoluciones) pasa por **Cloud Functions** que validan el claim; nunca hay escritura directa desde el cliente.                                                                                                                                                                                                                    | ✅     |
| AD3  | Las métricas del Resumen se calculan **en el servidor**.                                                                                                                                                                                                                                                                                                                                                                                | ✅     |
| AD4  | Cada acción del admin sobre una cita, un barbero o la configuración queda registrada (quién, cuándo, qué).                                                                                                                                                                                                                                                                                                                              | ✅     |
| AD5  | Desactivar un barbero lo oculta de la reserva. Sus **citas futuras se reasignan a otro barbero** libre en el mismo día y hora **que tenga ese servicio activo en su oferta**; la cita conserva precio, duración y adelanto, y el cliente ve el nuevo barbero. Si para alguna cita no hay barbero libre en ese horario, **la desactivación no se completa** hasta que el admin la reprograme a otro horario o la cancele con devolución. | ✅     |
| AD7  | **Quitar rol** (antes "Desvincular correo") primero aplica AD5 a sus citas futuras y luego quita el rol `barber` a la cuenta: vuelve a ser **cliente** y su documento de barbero queda inactivo (se conserva el historial). Requiere no tener citas futuras sin reasignar.                                                                                                                                                              | ✅     |
| AD8  | El admin **puede editar** desde el panel el reparto barbero/salón, el adelanto fijo y la cuenta QR del BNB (incluida la imagen del QR). Los cambios no afectan a citas ya creadas. También edita el **tiempo para pagar el QR** (10 min por defecto), los **días de anticipación** (A4) y la **Tarjeta Grizzly** (cortes para 1 gratis y vigencia del premio, F5).                                                                      | ✅     |
| AD6  | El **embudo de la web** (visitas al Inicio → servicio elegido → barbero elegido → día y hora elegidos → confirmadas) y las **vistas por servicio** se miden con contadores propios, sin datos personales.                                                                                                                                                                                                                               | ✅     |
| AD9  | El admin **puede operar la agenda de cualquier barbero**: finalizar y cobrar citas, bloquear horas o días y activar o desactivar sus servicios. Usa las mismas reglas que el barbero y queda registrado (AD4).                                                                                                                                                                                                                          | ✅     |
| AD10 | **Cupones de descuento:** además de upgrade y para dos personas, el admin crea cupones con descuento en Bs, límite total y por cliente, servicios, días, horarios y vigencia. El servidor valida todas las restricciones al reservar.                                                                                                                                                                                                   | ✅     |

### 6.8 Ubicación

| #   | Regla                                                                                                                                                                                       | Estado |
| :-- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----- |
| U1  | El Inicio muestra **Nuestra ubicación**: mapa, nombre, ciudad, dirección, horario de atención y estado (**Abierto hoy** / **Cerrado hoy**) según la hora de Bolivia. Es visible sin sesión. | ✅     |
| U2  | "Cómo llegar en Google Maps" abre Google Maps con la ubicación de la barbería.                                                                                                              | ✅     |
| U3  | La dirección, la ciudad, las coordenadas y el horario de atención salen de `business_config/shop`; no se escriben en el código.                                                             | ✅     |

---

## 7. Arquitectura e implicaciones técnicas

| Tema            | Decisión                                                                                                                                                                                                                                                                    |
| :-------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth            | Firebase Auth: **Email/Password + Google**. El celular se guarda en el perfil, no se usa para iniciar sesión.                                                                                                                                                               |
| Roles           | Rol base `client` o `barber` en el **custom claim** `role` (sin claim = cliente), más el acceso admin en el claim `admin: true`, que se suma a cualquiera de los dos. El cliente no puede escribirlos. `admin` solo por script; `barber` por script o desde el panel admin. |
| Backend         | **Cloud Functions** para: registrar el cobro del adelanto y su verificación, expirar las citas no pagadas, sumar cortes y generar servicios gratis. Requiere el plan **Blaze** de Firebase.                                                                                 |
| Pago            | QR estático del BNB, detrás de la interfaz `PaymentProvider`. Si en el futuro se integra una pasarela, sus credenciales vivirán en el entorno de Functions (Secret Manager), nunca en el frontend.                                                                          |
| Datos sensibles | Los precios y montos se calculan en el servidor. El cliente nunca envía el monto a cobrar.                                                                                                                                                                                  |
| Seed            | Script `scripts/seed.mjs` que carga el catálogo base, los barberos y asigna roles.                                                                                                                                                                                          |

---

## 8. Entidades de datos (cambios sobre AGENTS.md)

| Entidad                   | Cambios                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                   | Login por email. `phone` obligatorio, en E.164 (`+591` + 8 dígitos que empiezan con 5, 6 o 7, u otro país). `authProvider` (password/google). `memberCode` (#GZ-XXXX). `haircutProfile` { estiloHabitual, laterales, barba, acabado }. `reminders` { push2h }. `loyalty` { stamps: 0–4, totalCompletedCuts }. **Se eliminan** `tier` y `points`.                                                                                                                                                         |
| `barbers`                 | `rating`, `cutsCount`, `chairNumber`, `shift`, `workDays`, `blockedDates`, `vipAlerts`, `currentStatus`, `chairPreferences`.                                                                                                                                                                                                                                                                                                                                                                             |
| `services`                | Catálogo base: `basePrice` y `baseDuration` (sugeridos).                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `barbers/{id}.offerings`  | Mapa por `serviceId`: `price`, `durationMinutes`, `active`. Precio y duración por barbero (dentro del documento del barbero, decisión 2026-11-22).                                                                                                                                                                                                                                                                                                                                                       |
| `appointments`            | `code` (#GB-XXXXX), copia de `price` y `durationMinutes`, `depositAmount`, `depositStatus` (pending/paid/refunded/forfeited/waived), `paymentDeadline`, `paymentRef`, `balancePaymentMethod`, `rewardId?`, `cancellation` { reason, hoursBefore, by, released? }, `rating` { stars, highlights[], comment }, `barberNotes`. Estados nuevos: `awaiting_payment`, `expired`, `no_show`. `reassignedFrom`: barbero original si el admin le quitó el rol y la cita pasó a otro (AD5).                        |
| `payments` (nueva)        | Cobro del adelanto e historial: `appointmentId`, monto, estado, referencia. Escritura solo desde el servidor.                                                                                                                                                                                                                                                                                                                                                                                            |
| `rewards` (nueva)         | `userId`, `status` (available/reserved/used/expired), `createdAt`, `expiresAt`, `appointmentId?`.                                                                                                                                                                                                                                                                                                                                                                                                        |
| `business_config/loyalty` | `cutsRequired: 5`, `maxRewardValue`, `rewardValidityDays: 90`.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `business_config/shop`    | Se agregan `location` { lat, lng } y `openingHours` (horario de atención por día) para **Nuestra ubicación**, y `qrVerificationMode` (`manual` por defecto o `auto`, P2c).                                                                                                                                                                                                                                                                                                                               |
| `barbers` (admin)         | Estado calculado: activo, en pausa (`pausedUntil` vigente) o inactivo (`active: false`). Al quitar el rol: `active: false`, `userId: null`, `formerUserId` y `removedAt`. El correo sale de Firebase Auth (`userId`).                                                                                                                                                                                                                                                                                    |
| `adminLog` (nueva)        | Registro de acciones del admin: `adminId`, `action`, `target`, `at`, `details`. Solo servidor.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `metrics_daily`           | Contadores diarios del embudo, sin datos personales (`{YYYY-MM-DD}`, hora de Bolivia): `homeVisits`, `serviceChosen`, `barberChosen`, `slotChosen`, `confirmed`, `serviceViews.{serviceId}`, `servicesBooked.{serviceId}`. Subcolección `sessions/{id}` (id aleatorio por pestaña) para contar cada paso una vez por sesión y día. Solo servidor (`trackFunnelEvent`, trigger de confirmadas).                                                                                                           |
| `adminClients` (nueva)    | Índice de clientes del panel (`{uid}`), solo servidor: datos de la lista (nombre, correo, celular, código, proveedor, alta, perfil incompleto, sellos), contadores (cortes, gastado, canceladas por el cliente, último corte, frecuente), visitas (primera visita, días con visita, días entre la primera y la última, fechas de visita), premios vigentes y claves de búsqueda. Lo recalculan disparadores al cambiar la cuenta, el perfil, las citas o los premios; `getAdminClients` pagina sobre él. |
| `adminBookings` (nueva)   | Índice de Reservas del panel (`{appointmentId}`), solo servidor: solo las citas listables, con la fila de la tarjeta (código, día y hora, servicio, precio, adelanto, cupón, cliente, barbero, estado, pago informado, cancelación), marca de incidencia y claves de búsqueda. Lo recalcula un disparador al cambiar cada cita; `getAdminBookings` pagina sobre él.                                                                                                                                      |
| `retention_daily` (nueva) | Foto diaria de la retención de clientes (`{YYYY-MM-DD}`, hora de Bolivia), solo servidor y sin datos personales: `total` (clientes con visita), `active` (con visita en los últimos 45 días), `span` (suma de días entre la primera y la última visita) y `gaps` (cantidad de intervalos entre visitas), al cierre del día. `meta.since` = primer día con foto. La escribe el trabajo nocturno `snapshotRetention`; `getAdminDemand` la lee para períodos pasados.                                       |

---

## 9. Inconsistencias del diseño a corregir ✏️

1. **Login y registro** usan celular + contraseña: cambiar a email + contraseña y agregar Google.
2. **Pasos de reserva:** son 4, pero el Home dice "en solo 3 pasos".
3. "Detectando transferencia" muestra **Bs 12.50**, pero el adelanto es **Bs 10**.
4. Typo en el header: "INICIAR **SECION**". Falta definir qué muestra el header con sesión iniciada y sin ella.
5. Datos de ejemplo repetidos ("Corte Completo" ×2, "Jose Maral" ×3, "14:00 PM" repetido) y formato horario mezclado ("13:00 PM").
6. Puntos y niveles: reemplazar por la tarjeta de 5 sellos (§6.6).
7. Paso 2: falta mostrar el **precio y la duración del barbero** para el servicio elegido.
8. La navegación del barbero incluye **Mi Sillón** y **Caja**, que no están aprobadas.
9. La paleta de Figma (dorado `~#F2C94C`) no coincide con `tailwind.config.js` (`#d97706`).
10. Faltan diseños de: completar perfil (Google), recuperar clave y editar servicios del barbero.
11. **Paso 3 de la reserva:** la grilla debe mostrar bloques de 1 hora en formato 24 h (09:00, 10:00…) y el selector de días solo los 5 días permitidos.
12. **Perfil del barbero:** quitar el toggle "Walk-ins express · llenar espacios libres de 20 min".
13. **Admin · Ajustes:** muestra "Tiempo para pagar QR: 15 min"; es editable, pero el valor por defecto es **10 minutos**. Faltan el **reparto barbero/salón** y la **ubicación y horario** (AD8, U1).
14. **Admin · Resumen y listas:** los datos de ejemplo (18.450 Bs, 486 usuarios, barberos con otros nombres) no se copian; salen de Firestore.
15. **Ubicación:** el mapa del Figma es una ilustración; el mapa real (embed de Google Maps o imagen) se define en el cambio OpenSpec de la sección.
16. **Admin · Reservas:** falta diseñar la pantalla (el componente `SuperAdmin-menu` tiene la pestaña, pero ninguna pantalla la muestra). Mientras tanto se usa una versión provisional.
17. **Admin · Quitar rol:** dice "Cancela o reasigna sus turnos pendientes desde Reservas"; la reasignación es automática (AD5).
18. **Admin · Métricas del barbero:** datos de ejemplo incoherentes ("Octubre 2024", "Domingo 20 Oct" en días distintos, "LUNES 21" repetido).

---

## 10. Registro de decisiones

<<<<<<< HEAD

| Fecha      | Decisión                                                                                                                                                                                                                                                                                                                                               |
| :--------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-18 | Pasarela de pago: **Libélula** (detalles de integración por definir).                                                                                                                                                                                                                                                                                  |
| 2026-11-18 | Precio y duración de los servicios **modificables por barbero**.                                                                                                                                                                                                                                                                                       |
| 2026-11-18 | Auth: Firebase **email + contraseña** y **Google**.                                                                                                                                                                                                                                                                                                    |
| 2026-11-18 | **Sin rol Admin** en el alcance actual.                                                                                                                                                                                                                                                                                                                |
| 2026-11-18 | **Mi Sillón** y **Caja** quedan fuera hasta que se aprueben sus diseños.                                                                                                                                                                                                                                                                               |
| 2026-11-18 | Fidelización v1: **5 cortes completados = 1 servicio gratis** (reglas en §6.6, ajustables en un requerimiento futuro).                                                                                                                                                                                                                                 |
| 2026-11-18 | Aún **no hay cuenta en Libélula**: se desarrolla con un proveedor de pago simulado.                                                                                                                                                                                                                                                                    |
| 2026-11-18 | Agenda en **bloques de 1 hora**; reservas para **hoy y los 4 días siguientes**.                                                                                                                                                                                                                                                                        |
| 2026-11-18 | Los servicios duran **45–60 min** (1 bloque). Se elimina "Walk-ins express" de 20 min.                                                                                                                                                                                                                                                                 |
| 2026-11-18 | Los **walk-ins** se registran desde la agenda del barbero en un bloque libre.                                                                                                                                                                                                                                                                          |
| 2026-11-22 | El **Inicio es visible sin sesión**; Reservar, Mis Citas y Perfil requieren iniciar sesión.                                                                                                                                                                                                                                                            |
| 2026-11-22 | `prueba-435d6` es el **ambiente de pruebas**; la versión oficial se desplegará en un **proyecto de Firebase de producción** separado (pendiente de crear).                                                                                                                                                                                             |
| 2026-11-22 | La **oferta de cada barbero** (precio y duración por servicio) se guarda **dentro de su documento** (`barbers/{id}.offerings`), no en una subcolección.                                                                                                                                                                                                |
| 2026-12-09 | Retención del horario y plazo de pago: **10 minutos** (antes 5 en docs y 15 en código). Una cita en `payment_review` no vence por tiempo.                                                                                                                                                                                                              |
| 2026-12-09 | El horario retenido en el pago **se libera al salir del paso 4 dentro de la app**, previo aviso; no al salir a otra app (el cliente va a la app del banco a pagar).                                                                                                                                                                                    |
| 2026-12-09 | La cita liberada al salir del pago queda `cancelled` y se muestra al cliente como **"Liberada por ti"** (sin cobro); no aparece en la agenda del barbero.                                                                                                                                                                                              |
| 2026-12-14 | **No se usará Libélula.** El pago del adelanto es con el QR estático del BNB y verificación del barbero; el código de pasarela queda sin uso. Reemplaza las decisiones del 2026-11-18 sobre Libélula.                                                                                                                                                  |
| 2026-12-14 | El adelanto es **fijo, Bs 10 por defecto** (configurable en `business_config/shop`), no el 20 % del precio.                                                                                                                                                                                                                                            |
| 2026-11-18 | El alcance del **servicio gratis** (qué cubre y cuándo vence) queda pendiente de definición.                                                                                                                                                                                                                                                           |
| 2026-12-14 | **Entra el panel de administración (Super Admin)** con las 7 pantallas de la sección SUPER ADMIN del Figma (§4.4, §6.7). Reemplaza la decisión del 2026-11-18 "Sin rol Admin".                                                                                                                                                                         |
| 2026-12-14 | El rol `admin` se asigna **solo por script**; las acciones del admin pasan por Cloud Functions y quedan registradas.                                                                                                                                                                                                                                   |
| 2026-12-14 | Se agrega la sección **Nuestra ubicación** al Inicio (Figma `864-4038`), con datos de `business_config/shop`.                                                                                                                                                                                                                                          |
| 2026-12-14 | La barbería está en **Miraflores, La Paz** (el documento decía Santa Cruz).                                                                                                                                                                                                                                                                            |
| 2026-12-14 | Al **desactivar un barbero**, sus citas futuras se **reasignan a otro barbero** (§6.7 AD5).                                                                                                                                                                                                                                                            |
| 2026-12-14 | Si al desactivar un barbero no hay otro libre para una cita, **la desactivación no se completa** hasta reprogramarla o cancelarla con devolución.                                                                                                                                                                                                      |
| 2026-12-14 | **Desvincular correo** hace que la cuenta deje de ser barbero y vuelva a ser cliente (§6.7 AD7).                                                                                                                                                                                                                                                       |
| 2026-12-14 | El admin **puede editar** el reparto barbero/salón, el adelanto y la cuenta QR desde el panel (§6.7 AD8).                                                                                                                                                                                                                                              |
| 2026-12-14 | El **barbero también puede crear servicios nuevos** en el catálogo desde su perfil ("Agregar servicio"); el admin sigue gestionándolo desde el panel (§6.2 S4).                                                                                                                                                                                        |
| 2026-12-15 | El Figma `O3yzw69M3XGcDPRlRrQs0U` **reemplaza** al archivo `Grizzlybarber`.                                                                                                                                                                                                                                                                            |
| 2026-12-15 | La pantalla **Reservas del admin** no tiene diseño: se implementa una **versión provisional** con piezas del Figma nuevo y se ajusta cuando exista el frame.                                                                                                                                                                                           |
| 2026-12-15 | El admin puede editar el **tiempo para pagar el QR** (10 min por defecto), los **días de anticipación** (5, 7, 10, 14 o 30; **10 por defecto**, hoy y los 9 días siguientes) y la **Tarjeta Grizzly** (cortes y vigencia del premio, 90 días por defecto). Reemplaza "la retención no se edita" de AD8 y lo fijo de A4.                                |
| 2026-12-15 | Entran los **cupones de descuento** (AD10), que el **admin opere la agenda** del barbero (AD9), las **métricas nuevas** del Resumen y los **extras del servicio** (categoría, "¿Qué incluye?", badge TOP, foto).                                                                                                                                       |
| 2026-12-15 | **Alta de barbero** con la hoja corta (correo + sillón); el perfil, horario y servicios se completan después. **Quitar rol** reasigna las citas automáticamente (AD5) y une desactivar y desvincular.                                                                                                                                                  |
| 2026-12-15 | **Admin es un acceso, no un rol aparte:** un barbero puede ser admin y seguir siendo barbero, y un cliente puede ser admin sin ser barbero (claim `admin: true`).                                                                                                                                                                                      |
| 2026-12-15 | **Celular con código de país:** Bolivia +591 por defecto con números que empiezan con **5, 6 o 7**; se puede elegir otro país y vale **cualquier número válido** de ese país. Se guarda en E.164.                                                                                                                                                      |
| 2026-12-21 | **Servicios de varios bloques (A2 / A4b):** la duración de los servicios es variable entre **30 y 360 min** (atajos 30, 60, 120 min + entrada libre). Cada cita ocupa `Math.ceil(duración / 60)` bloques consecutivos de 1 h (multiplicado por 2 si usa cupón "2 personas"), reutilizando `extraSlots`.                                                |
| 2026-12-21 | **Usuarios del admin:** _Frecuente_ = 3 o más cortes; _Vuelven_ = de los clientes con al menos 1 corte, el % con 2 o más; _Gastado_ = precio de sus citas completadas (sin adelantos perdidos); _Canceladas_ = solo las que canceló el propio cliente (no no-show, liberadas, expiradas ni del barbero).                                               |
| 2026-12-21 | **Dos modos de verificación del pago QR** (P2c): Manual (comprobante + aprobación del barbero, por defecto) y Automático (QR dinámico + webhook del banco verificado en el servidor). El modo se elige en Negocio › Ajustes y aplica solo a reservas nuevas. El banco del modo automático se integra en `[pagos] integracion-api-banco-economico-qr`.  |
| 2026-12-22 | **Bancos del adelanto:** el admin elige el modo en Negocio › Ajustes. **Manual** (por defecto) usa el **QR estático del BNB**; el **Banco Económico** (API Pago Simple QR) se usa **solo si el admin elige Automático**. Credenciales en el secreto `BANECO_CONFIG`; el aviso de pago exige un Bearer Token propio.                                    |
| 2026-12-22 | **Login antes de pagar:** los pasos 1–3 de Reservar se recorren sin sesión; el login y el perfil completo se piden al pasar al paso 4, conservando la selección. Reemplaza la decisión del 2026-11-22 sobre Reservar (Mis Citas y Perfil siguen requiriendo sesión).                                                                                   |
| 2026-12-22 | **Índice de clientes aparte:** la lista de Usuarios del panel se pagina sobre la colección `adminClients` (solo servidor) y no sobre `users`, para incluir las cuentas sin perfil sin que la app las tome por perfiles completos.                                                                                                                      |
| 2026-12-22 | **Búsqueda de clientes por inicio de palabra:** nombre y correo por su inicio o el de cada palabra (sin tildes ni mayúsculas), celular por sus primeros dígitos con o sin 591 y código `#GZ-` exacto. Reemplaza al "contiene".                                                                                                                         |
| 2026-12-23 | **Caché de la lista de clientes:** el panel guarda en memoria de la pestaña cada página pedida durante 2 minutos, con botón **Actualizar**; se vacía al cambiar el rol de barbero y al cerrar sesión. Motivo: ~12.000 lecturas en una hora al recorrer el panel recién publicado.                                                                      |
| 2026-12-24 | **Índice de Reservas aparte:** la lista de Reservas del panel se pagina sobre la colección `adminBookings` (solo servidor) y no sobre `appointments`, que leen clientes y barberos.                                                                                                                                                                    |
| 2026-12-24 | **Búsqueda de Reservas por inicio de palabra:** nombre del cliente o del barbero por su inicio o el de cada palabra (sin tildes ni mayúsculas) y código `#GB-` por su comienzo, con o sin prefijo. Reemplaza al "contiene". Reservas y las Acciones pendientes del Resumen usan el mismo caché de 2 minutos con botón **Actualizar**.                  |
| 2026-12-24 | **Retención de Demanda sin leer el historial:** para el período que llega hasta hoy se calcula con agregados (`count()`/`sum()`) sobre `adminClients`; para períodos pasados, con la foto diaria `retention_daily`, que un trabajo nocturno escribe y rehace para los últimos 7 días. Mismos números que el cálculo sobre todas las citas completadas. |

---

## 11. Preguntas abiertas

1. **Devolución del adelanto:** cuando el cliente cancela con más de 2 h, ¿cómo le devuelve la barbería los Bs 10 (transferencia, QR o en físico)? Hoy queda en "Devolución en proceso".
2. **Servicio gratis:** qué servicio cubre. (El vencimiento ya está decidido: F5, configurable.)
3. **Turnos:** ¿cada barbero elige mañana o tarde, o lo asigna la barbería?
4. **Citas activas por cliente:** ¿1 a la vez o más? (propuesta: 1)
5. **Recordatorio push 2 h antes:** ¿entra en el MVP? Implica PWA + Firebase Cloud Messaging.
6. **"En camino · llega en ~7 min"** en la agenda del barbero: ¿el cliente lo avisa con un botón o se descarta?

---

## 12. Próximos pasos

1. Resolver §11 y cerrar la v1.
2. Ajustar Figma según §9 (login, fidelización, paso 2, navegación del barbero).
3. Extraer los tokens de Figma y actualizar `tailwind.config.js`.
4. Inventario de componentes (`docs/componentes.md`).
5. Specs maestras por capacidad: `auth`, `catalogo`, `reservas`, `pagos`, `citas-cliente`, `perfil-cliente`, `agenda-barbero`, `perfil-barbero`, `fidelizacion`.
6. Backlog en Trello.
7. Panel de administración y ubicación: tarjetas `[admin] *` y `[cliente] inicio-ubicacion` en Trello (2026-12-14); tarjetas `[admin] *` rehechas con el Figma nuevo (2026-12-15).
