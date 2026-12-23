/**
 * Definiciones de tipos para Grizzly Barber
 * Basado en las reglas de arquitectura de AGENTS.md
 */

/**
 * Rol base del usuario: custom claim `role` de Firebase Auth (sin claim = cliente).
 * El acceso de administrador es aparte (claim `admin: true`) y se suma a cualquier rol base.
 */
export type UserRole = 'client' | 'barber';

export type AuthProvider = 'password' | 'google';

/**
 * Perfil del usuario en `users/{uid}` (docs/producto.md §8).
 * Las fechas son `Timestamp` de Firestore, convertidas a `Date` al leer.
 */
export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  /** E.164: "+591" + 8 dígitos (5/6/7…) o un celular válido de otro país (celular-internacional). */
  phone: string;
  authProvider: AuthProvider;
  termsAcceptedAt: Date | null;
  createdAt: Date | null;
  /** Tarjeta de sellos (§6.6). La escribe el servidor; ausente = 0 sellos. */
  loyalty?: Loyalty;
  /** "#GZ-XXXX", asignado por el servidor. */
  memberCode?: string | null;
  haircutProfile?: HaircutProfile;
  reminders?: { push2h: boolean };
}

/** Ficha técnica de corte (perfil-cliente-pantalla D2): textos cortos opcionales. */
export interface HaircutProfile {
  style?: string;
  sides?: string;
  beard?: string;
  finish?: string;
}

export interface Loyalty {
  /** 0–4: cortes en la tarjeta actual. */
  stamps: number;
  totalCompletedCuts: number;
}

export type ServiceCategory = 'hair' | 'beard' | 'combo' | 'spa';

/** Catálogo base: `services/{id}` (docs/producto.md §8, modelo-firestore-y-seed D1). */
export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  /** Precio sugerido en Bs. El precio real lo define cada barbero en su oferta. */
  basePrice: number;
  /** Duración sugerida (30–60 min; la cita ocupa su bloque de 1 h). */
  baseDuration: number;
  /** Lo que incluye el servicio (catalogo-servicios-v2). */
  includes?: string[];
  /** Muestra el badge "TOP". */
  featured: boolean;
  order: number;
  active: boolean;
  /** Ruta local `/images/services/…`; sin foto se muestra un ícono. */
  imageUrl?: string;
}

/** Precio y duración propios de un barbero para un servicio. */
export interface Offering {
  price: number;
  durationMinutes: number;
  active: boolean;
}

export type Shift = 'morning' | 'afternoon';

export interface WorkHours {
  start: number;
  end: number;
}

/** Claves "0" (domingo) … "6" (sábado); ausente o `null` = descansa (horario-por-dia D1). */
export type WeeklySchedule = Partial<Record<string, WorkHours | null>>;

/** Barbero: `barbers/{id}` (oferta dentro del documento, D2). */
export interface Barber {
  id: string;
  /** uid del usuario con rol barbero (lo asigna `npm run set-barber`). */
  userId: string | null;
  name: string;
  rank: string;
  bio: string;
  specialties: string[];
  /** Mañana 09:00–14:00 · Tarde 14:00–21:00. */
  /** Turno fijo (datos anteriores); si hay `hours`, manda el horario. */
  shift: Shift;
  /** Horario de atención: horas en punto, `end` exclusivo (horario-por-barbero D1). */
  hours?: WorkHours | null;
  /** 1 = lunes … 6 = sábado (datos anteriores; si hay `schedule`, manda el horario por día). */
  workDays?: number[];
  /** Horario por día de la semana (horario-por-dia D1). */
  schedule?: WeeklySchedule | null;
  /** Días de descanso habilitados para una eventualidad: "YYYY-MM-DD" → horario (dia-extra-barbero D1). */
  extraDays?: Record<string, WorkHours> | null;
  chairNumber: number;
  rating: number;
  ratingCount: number;
  cutsCount: number;
  active: boolean;
  /** Fin de la pausa de 15 min (perfil-barbero-pantalla D2). */
  pausedUntil?: Date | null;
  vipAlerts?: boolean;
  chairPreferences?: { music?: string; courtesy?: string };
  /** Fechas "YYYY-MM-DD" sin atención (sin pantalla aún; se respeta si existe). */
  blockedDates?: string[];
  /** Bloqueos recurrentes de horas (bloquear-horas-recurrentes D1). */
  blockRules?: BlockRule[];
  /** Ruta local `/images/barbers/…`. */
  imageUrl?: string;
  offerings: Record<string, Offering>;
}

/** Bloqueo recurrente: motivo, días de la semana (1 = lunes … 6 = sábado) y horas "HH:00". */
export interface BlockRule {
  reason: string;
  weekdays: number[];
  times: string[];
}

export type AppointmentStatus =
  | 'awaiting_payment'
  /** El cliente tocó "Ya pagué"; el barbero verifica el depósito (pago-qr-estatico-bnb). */
  | 'payment_review'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'no_show';

export type DepositStatus =
  'pending' | 'paid' | 'refund_pending' | 'refunded' | 'forfeited' | 'waived' | 'rejected';

/** Valoración del cliente (mis-citas-completadas D2). */
export interface AppointmentRating {
  stars: number;
  highlights: string[];
  comment: string;
}

export type CouponType = 'discount' | 'upgrade' | 'pair';

/** Cupón aplicado a una reserva (cupones-y-promociones D1, cupones-descuento-flujo-guiado). */
export interface AppliedCoupon {
  code: string;
  type: CouponType;
  label: string;
  /** Descuento fijo en Bs (`type === 'discount'`). */
  discountBs?: number;
  /** Upgrade: la mejora gratis. */
  perk?: string;
  /** 2 personas: precio total. */
  price?: number;
  /** Restricciones opcionales para el flujo guiado en Pasos 1, 2 y 3. */
  serviceIds?: string[];
  barberIds?: string[];
  validDays?: number[];
  validHours?: string[];
  validFrom?: string;
  validUntil?: string;
}

/** Cupón completo gestionado desde Negocio › Cupones. */
export interface AdminCoupon {
  code: string;
  type: CouponType;
  label: string;
  discountBs?: number;
  perk?: string;
  price?: number;
  serviceIds: string[];
  barberIds: string[];
  validDays: number[];
  validHours: string[];
  maxUses: number | null;
  maxUsesPerClient: number;
  usedCount: number;
  validFrom: string;
  validUntil: string;
  active: boolean;
}

/** Reseña pública de una cita valorada (resenas-publicas D1). */
export interface Review {
  id: string;
  barberId: string;
  barberName: string;
  serviceName: string;
  stars: number;
  highlights: string[];
  comment: string;
  /** Nombre abreviado: "Juan P.". */
  clientName: string;
  createdAt: Date | null;
}

/** "Ya pagué": referencia y comprobante opcionales (pago-qr-estatico-bnb D1). */
export interface PaymentReport {
  reference: string;
  /** Ruta en Storage o `null`. */
  receiptPath: string | null;
  reportedAt: Date | null;
}

/** Cuenta y QR estático para el adelanto: `business_config/shop.paymentAccount`. */
export interface PaymentAccount {
  bank: string;
  holder: string;
  accountNumber: string;
  concept: string;
  validUntil: string;
  qrImageUrl: string;
}

/** Datos de una cancelación (cancelar-cita D2). */
export interface Cancellation {
  reason: string;
  hoursBefore: number;
  cancelledAt: Date | null;
  /** Quién canceló; `barber` desde la agenda (cancelar-cita-pendiente). */
  by?: 'client' | 'barber';
  /** El cliente liberó el horario al salir del paso 4, sin pagar (liberar-horario-al-salir-del-pago). */
  released?: boolean;
}

/** Cita: `appointments/{id}` (docs/producto.md §8). La lógica llega con las tarjetas de reserva. */
/** Datos del cobro que el cliente necesita para pagar o retomar el pago (sin secretos). */
/** Manual · Comprobante (QR estático del BNB) o Automático · API Banco (flujo-qr-manual-y-automatico). */
export type QrVerificationMode = 'manual' | 'auto';

export interface AppointmentPayment {
  orderId: string;
  /** Proveedor con el que se cobra la cita (`static_qr`, `mock`…); '' en citas antiguas. */
  provider: string;
  qrPayload: string;
  /** Imagen del QR que entrega el banco (data URL PNG); null si el QR se dibuja de `qrPayload`. */
  qrImage: string | null;
  amount: number;
  deadline: Date;
}

export interface Appointment {
  id: string;
  /** "#GB-XXXXX" al confirmarse; `null` antes. */
  code: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string;
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** Bloque de 1 hora: "10:00". */
  startTime: string;
  /** Copia del precio y la duración al reservar. */
  price: number;
  /** Precio base del servicio antes de aplicar descuento por cupón (si hubo). */
  basePrice?: number;
  durationMinutes: number;
  depositAmount: number;
  depositStatus: DepositStatus;
  status: AppointmentStatus;
  /** Fin de la retención de 10 min mientras está `awaiting_payment`. */
  paymentDeadline: Date | null;
  payment: AppointmentPayment | null;
  cancellation?: Cancellation | null;
  /** `walk_in`: registrada por el barbero sin reserva previa (registrar-walk-in). */
  source?: 'booking' | 'walk_in';
  /** El cliente no tenía citas completadas al reservar (agenda-barbero D2). */
  firstVisit?: boolean;
  /** Lo que informó el cliente al tocar "Ya pagué" (pago-qr-estatico-bnb). */
  paymentReport?: PaymentReport | null;
  /** Se cobró antes de que terminara su bloque y el resto quedó libre (liberar-bloque-al-cobrar). */
  slotReleased?: boolean;
  /** Cupón aplicado (cupones-y-promociones D1). */
  coupon?: AppliedCoupon | null;
  /** 2 personas: bloques siguientes que también ocupa la cita ("11:00"). */
  extraSlots?: string[];
  /** Método con que se cobró el saldo (`[barbero] cobro-de-cita`). */
  balancePaymentMethod?: string | null;
  rating?: AppointmentRating | null;
  completedAt?: Date | null;
  /** Nota del cliente para el barbero (aún sin pantalla). */
  clientNote?: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type SlotStatus = 'held' | 'booked' | 'walk_in' | 'blocked';

/** Bloque ocupado: `slots/{barberId}_{YYYY-MM-DD}_{HHmm}` (reservar-dia-y-hora D1). Sin datos del cliente. */
export interface Slot {
  barberId: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "15:00" */
  startTime: string;
  status: SlotStatus;
  /** Fin de la retención de 10 min (solo `held`). */
  heldUntil: Date | null;
  appointmentId: string;
}

/** Datos de la barbería: `business_config/shop` (turno-confirmado D1). */
export interface ShopInfo {
  name: string;
  address: string;
  city: string;
  /** % de lo cobrado que le toca al barbero (caja-y-cuentas D4); 70 si falta. */
  barberSharePercent: number;
  /** Adelanto fijo en Bs (pago-qr-estatico-bnb); 10 si falta. */
  depositAmount: number;
  /** Minutos para pagar con el QR antes de liberar el horario (10 por defecto). */
  holdMinutes: number;
  /** Días de anticipación para reservar (5, 7, 10, 14 o 30; 10 por defecto). */
  bookingDays: 5 | 7 | 10 | 14 | 30;
  paymentAccount: PaymentAccount | null;
  /** Flujo de verificación QR (P2c): `manual` si falta. Aplica solo a reservas nuevas. */
  qrVerificationMode: QrVerificationMode;
  /** Coordenadas WGS84 para el mapa y "Cómo llegar" (inicio-ubicacion D1); null si faltan. */
  location: ShopLocation | null;
  /** Horario de atención; mismo formato que el de los barberos (inicio-ubicacion D1). */
  openingHours: WeeklySchedule | null;
}

/** Configuración de la Tarjeta Grizzly: `business_config/loyalty`. */
export interface LoyaltyConfig {
  /** Cortes requeridos para 1 servicio gratis (5 por defecto). */
  cutsRequired: number;
  /** Días de vigencia del premio desde que se genera (90 por defecto). */
  rewardValidityDays: number;
}

export interface ShopLocation {
  lat: number;
  lng: number;
}
