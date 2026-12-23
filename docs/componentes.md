# Inventario de componentes: Grizzly Barber

> **Estado:** Borrador v0, derivado de las pantallas aprobadas de Figma (ver `docs/producto.md` §4).
> **Regla para IA y desarrolladores:** antes de crear un componente nuevo, buscarlo aquí. Si no existe, se agrega a este inventario dentro del cambio OpenSpec que lo introduce.

Enlace base: `https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=<id>`

---

## 0. Estado del archivo de Figma

- En Figma solo hay **4 componentes reales** reutilizados entre pantallas: `Button`, `Header`, `Background+Border-cliente` (nav inferior del cliente) y `Background+Border-barber` (nav inferior del barbero). El resto son frames sueltos copiados entre pantallas.
- **Recomendación ✏️:** convertir en componentes de Figma los patrones repetidos de este inventario (tarjetas de servicio y barbero, chips, tabs, bottom sheet, etc.), con variantes. Eso permite usar Code Connect más adelante y evita diferencias entre pantallas.
- **Tokens confirmados** (API de Figma, 22 pantallas aprobadas, 2026-11-20). Fuente única: `src/theme/tokens.ts`.

| Token (clase Tailwind) | Valor     | Uso                                                                  |
| :--------------------- | :-------- | :------------------------------------------------------------------- |
| `background`           | `#131313` | Fondo de la app                                                      |
| `surface-lowest`       | `#0E0E0E` | Inputs hundidos, QR                                                  |
| `surface-low`          | `#1C1B1B` | Tarjetas principales                                                 |
| `surface`              | `#201F1F` | Tarjetas anidadas, barra inferior                                    |
| `surface-high`         | `#2A2A2A` | Chips, campos, separadores                                           |
| `surface-highest`      | `#353534` | Elementos elevados                                                   |
| `on-surface`           | `#E5E2E1` | Texto principal                                                      |
| `on-surface-variant`   | `#D0C5AF` | Texto secundario                                                     |
| `outline`              | `#99907C` | Texto terciario e íconos inactivos (no usar sobre `surface-highest`) |
| `outline-variant`      | `#4D4635` | Bordes sutiles                                                       |
| `primary`              | `#F2CA50` | Dorado: CTA, ítem activo, precios                                    |
| `primary-container`    | `#D4AF37` | Degradados y badges dorados                                          |
| `on-primary`           | `#3C2F00` | Texto sobre dorado                                                   |
| `primary-muted`        | `#6A4A01` | Fondo de badges de estado ("Completada", "TOP")                      |
| `on-primary-muted`     | `#E9BC6C` | Texto de esos badges                                                 |
| `tertiary`             | `#EDBF70` | Acentos cálidos, hover del CTA                                       |
| `success`              | `#37D48B` | Disponible, confirmado                                               |
| `error`                | `#FFB4AB` | Errores, cancelar                                                    |

| Tipografía        | Clase                        | Uso                                  |
| :---------------- | :--------------------------- | :----------------------------------- |
| Plus Jakarta Sans | `font-sans` (por defecto)    | Textos de cuerpo                     |
| Space Grotesk     | `font-display` (y `h1`–`h4`) | Títulos, etiquetas, botones, precios |

**Radios y sombras:** coinciden con la escala por defecto de Tailwind → `rounded` 4px · `rounded-lg` 8px · `rounded-xl` 12px · `rounded-2xl` 16px · `rounded-full`; `shadow-sm` · `shadow-md` · `shadow-lg` · `shadow-xl`.

**Transparencias:** se usan modificadores (`bg-background/90`, `bg-primary/10`) en lugar de tokens nuevos.

----------- | :------------------------------------ | :--------------------------------- |
| `bg` | ~`#171717` | Fondo de la app |
| `surface` | ~`#262626` | Tarjetas |
| `surface-2` | ~`#2E2E2E` | Inputs, chips, tarjetas anidadas |
| `gold` | ~`#F2C94C` | Acento principal, CTA, ítem activo |
| `gold-muted` | ~`#5C4A1A` | Badges de fondo dorado |
| `text` | ~`#F5F5F5` | Texto principal |
| `text-muted` | ~`#A3A3A3` | Texto secundario |
| `success` | ~`#22C55E` | Toggles activos, check |
| `danger` | ~`#EF4444` | Cancelar cita, cerrar sesión |
| Tipografía | Grotesca geométrica (¿Space Grotesk?) | Confirmar nombre en Figma |
| Radio | ~12–16 px tarjetas, ~10 px botones | — |

---

## 1. Layout

| Componente                                                                                                                  | Variantes / props                                                                                | Usado en                                                                                                                                                         | Figma                                                                                             |
| :-------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| `AppHeader`                                                                                                                 | `showBack?`, `onBack?`, `eyebrow?` (admin: "SUPER ADMIN · <SECCIÓN>" en lugar del usuario), logo | Todas las pantallas con sesión                                                                                                                                   | instancia `Header`                                                                                |
| `BottomNav`                                                                                                                 | `userRole: client \| barber \| admin` (`NAV_ITEMS`, `activeNavItem`)                             | Cliente: Inicio · Reservar · Mis Citas · Perfil. Barbero: Agenda · Caja · Perfil. Admin: Resumen · Barberos · Reservas · Usuarios · Negocio                      | `Background+Border-cliente`, `Barbero-menu`, `SuperAdmin-menu` (`5-5077`; Reservas sin diseño ✏️) |
| `PageContainer`                                                                                                             | —                                                                                                | Todas                                                                                                                                                            | —                                                                                                 |
| `AuthLayout`                                                                                                                | logo + título + subtítulo                                                                        | Login, Registro                                                                                                                                                  | `670-4123`, `670-4257`                                                                            |
| `RouteErrorPage`                                                                                                            | Versión nueva (Recargar) · Error inesperado (Recargar, Ir al inicio)                             | `errorElement` de la ruta raíz (`recuperar-error-de-version-tras-deploy`)                                                                                        | Sin frame ✏️ (revisión visual del responsable)                                                    |
| `AdminLayout`                                                                                                               | Header con `eyebrow` + barra del admin; protegido por `RouteGuard area="admin"`                  | `/admin/**` (`rol-y-acceso-admin`)                                                                                                                               | `12-5575`                                                                                         |
| `AdminSectionPage`                                                                                                          | Reutiliza `ComingSoon`; en Negocio agrega `SignOutButton`                                        | Secciones del admin sin contenido aún                                                                                                                            | — (provisional)                                                                                   |
| `AreaSwitchLink`                                                                                                            | `to: admin \| base`; solo con acceso admin                                                       | Perfil (cliente y barbero) → "Panel de administración"; Negocio → "Ir a mi agenda" / "Ir a la app de cliente"                                                    | Sin frame ✏️ (provisional)                                                                        |
| `AdminSummaryPage` + `admin/summary/*` (`GrossIncomeCard`, `SummaryStats`, `WeeklyIncomeChart`, `BarberPerformance`)        | `AdminSummary` de `getAdminSummary`                                                              | `/admin`: periodo (`SegmentedTabs`), `CashCalendar`, pestañas Caja · Conversión · Demanda (`?tab=`)                                                              | Resumen · Caja `12-5575`                                                                          |
| `admin/summary/*` de Conversión (`ConversionCard`, `FunnelChart`, `QrPaymentResult`, `ServiceViews`, `CancellationReasons`) | `AdminConversion` de `getAdminConversion`                                                        | `/admin?tab=conversion`; donut en SVG con tokens; "Crear cupón gancho" → Negocio › Cupones                                                                       | Resumen · Conversión `12-5832`                                                                    |
| `admin/summary/*` de Demanda (`OccupancyGrid`, `WeekdaySlots`, `ClientRetention`)                                           | `AdminDemand` de `getAdminDemand`                                                                | `/admin?tab=demanda`; Flojo `error`, Normal `primary`, Lleno `success`; "Crear cupón para horas flojas" → `/admin/negocio?tab=cupones&dias=…&horas=…`            | Resumen · Demanda `12-6103`                                                                       |
| `AdminBarbersPage` / `AdminBarberDetailPage`                                                                                | `getAdminBarbers` (`useAdminBarbers`)                                                            | Lista con `FilterPills` y tarjetas; detalle con `SegmentedTabs` (Métricas = `BarberCashView`)                                                                    | Barberos `37-6547`, detalle `37-6887`                                                             |
| `BarberStatusBadge`, `BarberInitials`                                                                                       | `status: active \| paused \| inactive`; `name`                                                   | Activo `success`, En pausa `primary-muted`, Inactivo `error`; iniciales en recuadro dorado                                                                       | `37-6547`                                                                                         |
| `RemoveBarberSheet`                                                                                                         | `barber`, `onClose`, `onRemoved(moved)`                                                          | `BottomSheet`: vista previa (`previewRemoveBarber`), conflictos y confirmación (`removeBarber`)                                                                  | Quitar rol `38-7019`                                                                              |
| `AdminClientsPage`                                                                                                          | `getAdminClients` (`fetchAdminClients`)                                                          | Totales, búsqueda con espera de 300 ms, `FilterPills` (Todos, Frecuentes, Con premio), tarjetas con una insignia y "Ver más"                                     | Usuarios `40-7060`                                                                                |
| `ClientSheet`                                                                                                               | `uid`, `onClose`                                                                                 | `BottomSheet` con la ficha (`getAdminClient`): contacto, métricas, Tarjeta Grizzly, ficha técnica y últimas 10 citas                                             | Ficha `40-7283`                                                                                   |
| `AdminBookingsPage`                                                                                                         | `getAdminBookings` (`fetchAdminBookings`)                                                        | Reservas provisional: búsqueda con espera de 300 ms, `FilterPills` (Incidencias con conteo, Todas, Canceladas, No-show) en `?filtro=`, `BookingCard` y "Ver más" | Usuarios `40-7060` + cita `37-7392`                                                               |
| `BookingCard`                                                                                                               | `booking`, `onChanged`, `onRefund`                                                               | Cita con código, día y hora, servicio, precio, barbero, cupón, adelanto y cancelación; `PaymentReviewPanel` (`asAdmin`) y "Marcar devolución como hecha"         | Cita `37-7392`                                                                                    |
| `RefundConfirmSheet`                                                                                                        | `booking`, `onClose`, `onDone`                                                                   | `BottomSheet` de confirmación de `markRefundDone`                                                                                                                | —                                                                                                 |
| `PendingActionsCard`                                                                                                        | —                                                                                                | Acciones pendientes del Resumen · Caja (QR por verificar y devoluciones) con enlace a Reservas                                                                   | Estilo de tarjeta del Resumen                                                                     |
| `BarberCashView`                                                                                                            | `barberId`                                                                                       | Caja y cuentas de un barbero; la usan `CashPage` y el detalle del panel                                                                                          | Caja `795:7750`                                                                                   |

## 2. Base (UI) ✅ implementados

Código en `src/components/ui/` (exportados desde `index.ts`). Catálogo visual en desarrollo: `http://localhost:5173/?catalogo`.

| Componente      | Archivo             | Variantes / props                                                                                                               | Figma                                           |
| :-------------- | :------------------ | :------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------- |
| `Button`        | `Button.tsx`        | `variant`: primary · gradient · secondary · tonal; `size`: md (42px) · lg (48px); `fullWidth`, `loading`, `disabled`            | set `Button` 8:3596; CTA de 670:4123 / 670:4257 |
| `TextField`     | `TextField.tsx`     | `label`, `icon`, `hint`, `error`, `optional`, `required`                                                                        | 670:4123, 670:4257                              |
| `PasswordField` | `TextField.tsx`     | mostrar / ocultar                                                                                                               | 670:4123                                        |
| `PhoneField`    | `TextField.tsx`     | prefijo fijo `BO +591`, 8 dígitos                                                                                               | 670:4257                                        |
| `Select`        | `Select.tsx`        | selector desplegable con tokens del sistema (`value`, `options`, `onValueChange`, `ariaLabel`); **reemplaza `<select>` nativo** | `BusinessSettingsTab`                           |
| `Checkbox`      | `Checkbox.tsx`      | `label`, `checked`, `onCheckedChange` (Radix)                                                                                   | 670:4123                                        |
| `Toggle`        | `Toggle.tsx`        | `label`, `description`, `icon` (Radix Switch)                                                                                   | 269:10077, 41:16709                             |
| `SegmentedTabs` | `SegmentedTabs.tsx` | `options`, `SegmentedTabs.Panel` (Radix Tabs)                                                                                   | `Overlay+Border` 8:3499                         |
| `FilterPills`   | `FilterPills.tsx`   | `options` con `count`                                                                                                           | set `Button` 577:6655                           |
| `Badge`         | `Badge.tsx`         | pending · completed · cancelled · featured                                                                                      | 269:10382, 577:7141, 426:14704                  |
| `Tag`           | `Badge.tsx`         | especialidades                                                                                                                  | 269:7085                                        |
| `Chip`          | `Badge.tsx`         | `selected`, `onSelectedChange`                                                                                                  | 269:10580, 269:10510                            |
| `StepProgress`  | `StepProgress.tsx`  | `current`, `total` (4)                                                                                                          | 8:1380                                          |
| `BottomSheet`   | `BottomSheet.tsx`   | `open`, `title`, `description` (Radix Dialog)                                                                                   | 269:10580, 269:10510, 12:14370                  |

Utilidades: `cn()` en `src/lib/cn.ts`, `focusRing` en `focus.ts`, variantes CVA en `variants.ts`.

**Pendientes en otras tarjetas:** `AppHeader` y `BottomNav` (`[ui] layout-y-navegacion`); `Avatar`, `RatingStars` y `Countdown` se crean con la primera pantalla que los use.

## 3. Dominio

### Catálogo y barberos

| Componente              | Descripción                                                                             | Usado en                     |
| :---------------------- | :-------------------------------------------------------------------------------------- | :--------------------------- |
| `ServiceCard`           | Foto, nombre, descripción, precio, duración; `variant: list \| selectable`; badge "TOP" | Home, Reserva paso 1         |
| `BarberCard`            | Foto, nombre, rating, especialidades, disponibilidad; `variant: carousel \| selectable` | Home, Reserva paso 2         |
| `BarberMiniCard`        | Avatar + nombre + rango + rating                                                        | Pase, Mis Citas, Completadas |
| `AvailabilityIndicator` | "Disponible ahora" / "Disponible en 2 h" / "Disp. hoy 16:30"                            | BarberCard                   |

### Reserva

| Componente           | Descripción                                                                                                                                         | Usado en               |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------- |
| `DayPicker`          | Tarjetas de día (nombre completo, número, "N cupos"), 10 días por defecto; "HOY" en el día actual y borde dorado al elegir (Figma 269:6648)         | Paso 3                 |
| `TimeSlotGrid`       | Bloques de 1 h en 24 h con "DISPONIBLE"/"OCUPADO"; estados libre / seleccionado / ocupado y "AHORA" en el libre más cercano de hoy (Figma 269:6903) | Paso 3                 |
| `BookingSummaryCard` | Servicio, barbero, fecha y hora, total, adelanto 20%                                                                                                | Paso 4                 |
| `QrPaymentPanel`     | QR, descargar, countdown, estados `waiting \| verifying \| expired`                                                                                 | Paso 4                 |
| `BookingPass`        | Pase con código, barbero, fecha, ubicación y desglose                                                                                               | Confirmado             |
| `PaymentBreakdown`   | Total, adelanto, saldo en caja                                                                                                                      | Pase, Próximas, Cobro  |
| `RewardToggle`       | "Usar mi servicio gratis"                                                                                                                           | Paso 4 ✏️ (sin diseño) |
| `LoginToBookNotice`  | Aviso "Inicia sesión / Crea tu cuenta para confirmar tu reserva" cuando el destino es el pago (login-antes-de-pagar D4)                             | Login, Registro        |

### Citas del cliente

| Componente               | Descripción                                                                                                  | Usado en    |
| :----------------------- | :----------------------------------------------------------------------------------------------------------- | :---------- |
| `AppointmentCard`        | `status: upcoming \| completed \| cancelled`; fecha, cuenta regresiva, barbero, servicio, desglose, acciones | Mis Citas   |
| `NextAppointmentCard`    | Resumen compacto del próximo turno + "Ver detalles"                                                          | Home        |
| `CancelAppointmentSheet` | Política de reembolso + motivos                                                                              | Próximas    |
| `RateAppointmentSheet`   | Estrellas + chips + comentario                                                                               | Completadas |
| `RatingSummary`          | Estrellas + comentario o "Sin valoración" + "Valorar corte"                                                  | Completadas |

### Perfil del cliente

| Componente           | Descripción                                                                      | Usado en     |
| :------------------- | :------------------------------------------------------------------------------- | :----------- |
| `ProfileHeaderCard`  | Avatar, nombre, código de miembro, miembro desde                                 | Perfil       |
| `LoyaltyCard`        | 5 sellos, progreso, servicios gratis disponibles ✏️ (reemplaza "Puntos Grizzly") | Home, Perfil |
| `HaircutProfileCard` | Ficha técnica de corte + "Actualizar mi fórmula de corte"                        | Perfil       |
| `ReminderSettings`   | Lista de toggles                                                                 | Perfil       |

### Barbero

| Componente               | Descripción                                                                                                               | Usado en                         |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------ | :------------------------------- |
| `AgendaFilterTabs`       | Todos (n) · En atención · Próximo                                                                                         | Agenda                           |
| `AgendaDateRangeSheet`   | Hoja modal "Buscar por fechas": atajos y rango `Desde` – `Hasta` (máx. 31 días) para consultar días pasados               | Agenda                           |
| `AgendaSlotCard`         | Hora, cliente, servicio, abono, nota, "1ª vez", servicio gratis; bloque libre con "Registrar walk-in" ✏️                  | Agenda                           |
| `ChargeSheet`            | Desglose, método de cobro (QR / caja), notas del cliente, confirmar                                                       | Cobro                            |
| `WalkInSheet`            | Nombre + celular + servicio ✏️ (sin diseño)                                                                               | Agenda                           |
| `BarberProfileHeader`    | Foto, rango, rating, cortes, estado + "Pausa 15m"                                                                         | Perfil barbero                   |
| `ShiftSelector`          | Mañana / Tarde                                                                                                            | Perfil barbero                   |
| `WeekdaySelector`        | L–D con estado activo / libre                                                                                             | Perfil barbero                   |
| `OfferingRow`            | Servicio con precio y duración del barbero                                                                                | Perfil barbero, editar servicios |
| `ChairPreferences`       | Música y cortesía                                                                                                         | Perfil barbero                   |
| `BlockDaysEntry`         | "Modo vacaciones / Bloquear días"                                                                                         | Perfil barbero                   |
| `BlockRulesSheet`        | "Bloquear hora": motivo (Almuerzo, Médico, + Añadir), días L–S y horas del turno; se repite cada semana (Figma 723:13066) | Perfil barbero                   |
| `EditBarberProfileSheet` | Hoja modal para editar nombre público, rango, bio, especialidades y foto de perfil del barbero en Storage                 | Perfil barbero                   |
| `CashCalendar`           | Calendario mensual de la caja: periodo en dorado, hoy con anillo, punto en días con cortes (Figma 795:7750)               | Caja y cuentas                   |

### Admin

| Componente               | Descripción                                                                                                                                                                                         | Usado en       |
| :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------- |
| `ServiceFormSheet`       | Hoja modal "Configurar servicio": foto a Storage, nombre, categoría, descripción, precio/duración `−/+`, "¿Qué incluye?" y `TOP` (Figma 52:7623)                                                    | Admin Negocio  |
| `AddBarberSheet`         | Hoja modal "Agregar barbero": buscador por correo, verificación de cuenta, selector de sillón y asignación de rol (Figma 37:6838)                                                                   | Admin Barberos |
| `AdminBarberAgendaTab`   | Pestaña Agenda de un barbero en Admin: selector de día, filtros, citas, ficha de cliente y cobro en efectivo (Figma 37:7392)                                                                        | Admin Barbero  |
| `AdminBarberServicesTab` | Pestaña Servicios y horarios de un barbero en Admin: día inactivo, bloqueo de horas, reglas, día extra y servicios activos (Figma 37:7801)                                                          | Admin Barbero  |
| `BusinessSettingsTab`    | Pestaña Ajustes de Negocio: pagos QR y reservas (incluye el selector **Flujo de verificación QR**), ventana de reservas, Tarjeta Grizzly, reparto barbero/salón y ubicación/horario (Figma 46:7646) | Admin Negocio  |
| `AdminCouponsTab`        | Pestaña Cupones de Negocio: lista con usos, toggle activo, enlace compartible y acceso a edición (Figma 46:7211)                                                                                    | Admin Negocio  |
| `CouponFormSheet`        | Hoja modal "Configurar cupón": código, descuento Bs, límites, servicios, barberos, días, horarios y vigencia (Figma 54:11192)                                                                       | Admin Negocio  |

---

## 4. Pantallas sin diseño (bloquean tarjetas de UI) ✏️

- Completar perfil (después de entrar con Google)
- Recuperar contraseña
- Editar servicios, precios y tiempos del barbero
- Registrar walk-in
- Bloquear días / vacaciones (solo existe la entrada en el perfil)
- Estados vacíos, de carga y de error
- Tarjeta de fidelización de 5 sellos y "Usar mi servicio gratis"
