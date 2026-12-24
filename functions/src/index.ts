/**
 * Cloud Functions de Grizzly Barber: reserva y pago del adelanto.
 * Diseño: openspec/changes/pago-qr/design.md.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as functionsV1 from 'firebase-functions/v1';
import {
  requireAdmin,
  requireBarber,
  requireBarberOrAdmin,
  optionalClient,
  requireClient,
  resolveActorForAppointment,
} from './access.js';
import { logAdminAction } from './admin/log.js';
import {
  parseUpdateBusinessConfig,
  updateBusinessConfig as updateBusinessConfigInDb,
} from './admin/businessConfig.js';
import { getAdminSummary as getAdminSummaryInDb, parseSummaryInput } from './admin/summary.js';
import { getAdminConversion as getAdminConversionInDb } from './admin/conversion.js';
import { getAdminDemand as getAdminDemandInDb } from './admin/demand.js';
import {
  assignBarber as assignBarberInDb,
  listAdminBarbers,
  lookupUserByEmail as lookupUserByEmailInDb,
  parseAssignBarber,
  parseBarberId,
  parseLookupUserEmail,
  parseSetBarberDay,
  previewRemoveBarber as previewRemoveBarberInDb,
  removeBarber as removeBarberInDb,
  setBarberDayInactive as setBarberDayInactiveInDb,
} from './admin/barbers.js';
import {
  confirmedToCount,
  countConfirmedBooking as countConfirmedBookingInDb,
  parseFunnelEvent,
  trackFunnelEvent as trackFunnelEventInDb,
} from './metrics/funnel.js';
import { cancelAppointment as cancelInDb } from './booking/cancel.js';
import {
  parsePaymentReport,
  reportPayment as reportPaymentInDb,
  reviewPayment as reviewPaymentInDb,
} from './booking/paymentReview.js';
import { cancelByBarber as cancelByBarberInDb, parseBarberCancel } from './booking/barberCancel.js';
import { parseOffering, setOffering as setOfferingInDb } from './catalog/offering.js';
import { createService as createServiceInDb, parseService } from './catalog/service.js';
import {
  deleteCatalogService as deleteCatalogServiceInDb,
  parseDeleteCatalogService,
  parseSaveCatalogService,
  parseToggleCatalogService,
  saveCatalogService as saveCatalogServiceInDb,
  toggleCatalogService as toggleCatalogServiceInDb,
} from './catalog/adminService.js';
import {
  parseBlockRule,
  parseHourBlock,
  setBlockRule as setBlockRuleInDb,
  toggleHourBlock as toggleHourBlockInDb,
} from './barber/blockRules.js';
import { parseExtraDay, setExtraDay as setExtraDayInDb } from './barber/extraDays.js';
import {
  parseWeeklySchedule,
  setWeeklySchedule as setWeeklyScheduleInDb,
} from './barber/weeklySchedule.js';
import {
  parseUpdateBarberProfile,
  updateBarberProfile as updateBarberProfileInDb,
} from './barber/profile.js';
import {
  completeAppointment as completeInDb,
  markNoShow as markNoShowInDb,
} from './booking/complete.js';
import { parseRating, rateAppointment as rateInDb } from './booking/rate.js';
import { releaseHold as releaseHoldInDb } from './booking/release.js';
import { markRefundDone as markRefundDoneInDb } from './booking/refund.js';
import { parseAdminBookingsInput } from './admin/bookings.js';
import { writeRecentSnapshots } from './admin/retention.js';
import { bookingFieldsChanged, closeRecentDays, rebuildBookingDay } from './admin/dailyBookings.js';
import { laPazDateKey } from './booking/time.js';
import { bookingRowChanged, listAdminBookings, rebuildBookingRow } from './admin/bookingIndex.js';
import { getAdminClientDetail, parseAdminClientsInput, parseClientUid } from './admin/clients.js';
import {
  appointmentChangeUids,
  deleteClientRow,
  listAdminClients,
  profileChanged,
  rebuildClientRow,
  refreshExpiredRewards,
  rewardChangeUids,
} from './admin/clientIndex.js';
import { getClientProfile as getClientProfileInDb } from './profile/clientProfile.js';
import { ensureMemberCode as ensureMemberCodeInDb } from './profile/memberCode.js';
import { contactChange, syncClientContact } from './profile/syncClientName.js';
import { checkCouponForClient } from './booking/coupons.js';
import {
  listAdminCoupons as listAdminCouponsInDb,
  parseSaveAdminCoupon,
  saveAdminCoupon as saveAdminCouponInDb,
  toggleAdminCoupon as toggleAdminCouponInDb,
} from './admin/coupons.js';
import { parseRequest } from './booking/rules.js';
import { parseWalkIn, registerWalkIn as registerWalkInInDb } from './booking/walkIn.js';
import {
  BookingError,
  confirmPayment,
  createBooking as createBookingInDb,
  expireAppointment,
  expireOverdue,
  ownedOrderId,
} from './booking/store.js';
import {
  MockPaymentProvider,
  autoProviderName,
  bookingProviderName,
  providerFor,
  type QrVerificationMode,
} from './payments/provider.js';
import { banecoConfigFromEnv, isAuthorizedNotification } from './payments/baneco.js';
import { cancelProviderOrders } from './payments/cancel.js';
import { reconcileBankPayments as reconcileBankPaymentsInDb } from './payments/reconcile.js';

// CPU fraccionado (como las Functions de 1.ª gen.) y pocas instancias: al desplegar todas a la vez
// el proyecto superaba la cuota "total allowable CPU per project per region".
setGlobalOptions({ region: 'us-central1', maxInstances: 3, cpu: 'gcf_gen1' });
initializeApp();
const db = getFirestore();

/**
 * Credenciales del Banco Económico (integracion-api-banco-economico-qr D6). Las funciones que
 * hablan con el banco lo declaran; el secreto debe existir en cada proyecto antes de desplegar.
 */
const banecoSecret = defineSecret('BANECO_CONFIG');
const bankSecrets = { secrets: [banecoSecret] };

/** Anula en el banco las órdenes de citas vencidas o liberadas (D4); errores solo al log. */
function cancelOrdersOf(appointmentIds: readonly string[]) {
  return cancelProviderOrders(
    db,
    appointmentIds,
    (name) => providerFor(name, db),
    (message, data) => logger.warn(message, data),
  );
}

/** Proveedor de una reserva nueva (flujo-qr-manual-y-automatico D2, D3). */
function providerForMode(mode: QrVerificationMode) {
  const autoName = autoProviderName();
  if (mode === 'auto' && !autoName) {
    logger.warn('Modo automático sin AUTO_PAYMENT_PROVIDER: la reserva se cobra en Manual.');
  }
  return providerFor(bookingProviderName(mode, autoName), db);
}

/** Proveedor con el que se creó la orden (`payments/{orderId}.provider`). */
async function providerOfOrder(orderId: string) {
  const name = (await db.doc(`payments/${orderId}`).get()).get('provider') as string | undefined;
  return providerFor(name, db);
}

const HTTPS_CODES = {
  invalid: 'invalid-argument',
  'slot-taken': 'already-exists',
  unavailable: 'unavailable',
  'not-found': 'not-found',
  forbidden: 'permission-denied',
  precondition: 'failed-precondition',
} as const;

/** Traduce errores de dominio a errores de llamable con mensaje en español. */
function toHttps(error: unknown): HttpsError {
  if (error instanceof HttpsError) return error;
  if (error instanceof BookingError) {
    return new HttpsError(HTTPS_CODES[error.code], error.message, { reason: error.code });
  }
  logger.error(error);
  return new HttpsError('internal', 'Ocurrió un error. Intenta de nuevo.');
}

/** `appointmentId` de la solicitud (string no vacío). */
function appointmentIdOf(data: unknown): string {
  const id = (data as { appointmentId?: unknown } | null)?.appointmentId;
  if (typeof id !== 'string' || !id) throw new HttpsError('invalid-argument', 'Falta la cita.');
  return id;
}

/** Solo citas cobradas con el simulador (proyecto de prueba). Devuelve el simulador y la orden. */
async function requireMockOrder(uid: string, appointmentId: string) {
  const orderId = await ownedOrderId(db, uid, appointmentId);
  const current = await providerOfOrder(orderId).catch(() => null);
  if (!(current instanceof MockPaymentProvider)) {
    throw new HttpsError(
      'failed-precondition',
      'La simulación solo existe para citas cobradas con el proveedor simulado.',
    );
  }
  return { mock: current, orderId };
}

/** Crea la cita, retiene el bloque 10 min y genera el cobro del adelanto (Bs 10 por defecto). */
export const createBooking = onCall(bankSecrets, async (request) => {
  const uid = requireClient(request);
  const booking = parseRequest(request.data);
  if (!booking) throw new HttpsError('invalid-argument', 'Datos de la reserva inválidos.');
  try {
    return await createBookingInDb(db, providerForMode, uid, booking);
  } catch (error) {
    throw toHttps(error);
  }
});

/**
 * Valida un cupón en el paso 1 (o con servicio), sin reservar nada. Los visitantes también pueden:
 * el límite por cliente se aplica al crear la cita (login-antes-de-pagar D5).
 */
export const checkCoupon = onCall(async (request) => {
  const uid = optionalClient(request);
  const { code, serviceId } = (request.data ?? {}) as Record<string, unknown>;
  if (typeof code !== 'string' || !code.trim()) {
    throw new HttpsError('invalid-argument', 'Escribe el código del cupón.');
  }
  const optionalServiceId = typeof serviceId === 'string' && serviceId ? serviceId : undefined;
  try {
    return await checkCouponForClient(db, uid, code, optionalServiceId);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Notificación del proveedor de pago. Se verifica consultando al proveedor (D5). */
export const paymentWebhook = onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }
  const autoName = autoProviderName();
  // El banco avisa por `banecoWebhook`, con su formato y su token.
  const orderId =
    autoName && autoName !== 'baneco'
      ? providerFor(autoName, db).parseNotification(req.body)
      : null;
  if (!orderId) {
    res.status(400).send('Bad Request');
    return;
  }
  // Se verifica con el proveedor de la orden, no con el cuerpo del aviso (D5).
  const outcome = await confirmPayment(db, await providerOfOrder(orderId), orderId).catch(
    (error: unknown) => {
      logger.error('Aviso de pago no procesado', { orderId, error });
      return 'ignored' as const;
    },
  );
  logger.info('Notificación de pago', { orderId, outcome });
  res.status(200).send('OK');
});

/** Expira cada minuto las citas no pagadas a tiempo y libera su bloque. */
export const expireHolds = onSchedule({ schedule: 'every 1 minutes', ...bankSecrets }, async () => {
  const expired = await expireOverdue(db);
  if (expired.length > 0) {
    logger.info('Citas expiradas', { count: expired.length });
    await cancelOrdersOf(expired);
  }
});

/** Aviso de pago del Banco Económico (D3): Bearer propio, verificación con statusQR. */
export const banecoWebhook = onRequest(bankSecrets, async (req, res) => {
  const reply = (status: number, responseCode: number, message: string) =>
    res.status(status).json({ responseCode, message });
  if (req.method !== 'POST') return void reply(405, 1, 'Método no permitido');
  let webhookToken: string;
  try {
    webhookToken = banecoConfigFromEnv().webhookToken;
  } catch (error) {
    logger.error('Aviso del banco sin configuración', { error: String(error) });
    return void reply(503, 1, 'Servicio no disponible');
  }
  if (!isAuthorizedNotification(req.get('authorization'), webhookToken)) {
    logger.warn('Aviso del banco sin token válido');
    return void reply(401, 1, 'No autorizado');
  }
  const provider = providerFor('baneco', db);
  const orderId = provider.parseNotification(req.body);
  if (!orderId) return void reply(400, 1, 'Aviso inválido');
  try {
    const outcome = await confirmPayment(db, provider, orderId);
    logger.info('Aviso de pago del banco', { orderId, outcome });
    reply(200, 0, '');
  } catch (error) {
    // 500: el banco reintenta; la conciliación también lo recoge (D5).
    logger.error('Aviso del banco no procesado', { orderId, error: String(error) });
    reply(500, 1, 'Error temporal');
  }
});

/** Contingencia: cada 5 min consulta al banco los cobros recientes sin resolver (D5). */
export const reconcileBankPayments = onSchedule(
  { schedule: 'every 5 minutes', ...bankSecrets },
  async () => {
    if (autoProviderName() !== 'baneco') return;
    const provider = providerFor('baneco', db);
    const counts = await reconcileBankPaymentsInDb(
      db,
      provider,
      (orderId) => confirmPayment(db, provider, orderId),
      (message, data) => logger.warn(message, data),
    );
    if (counts.confirm + counts.late + counts.error > 0) {
      logger.info('Conciliación con el banco', counts);
    }
  },
);

/** Solo citas del simulador: el proveedor simulado reporta la orden pagada y se confirma. */
export const simulatePayment = onCall(async (request) => {
  const uid = requireClient(request);
  try {
    const { mock, orderId } = await requireMockOrder(uid, appointmentIdOf(request.data));
    await mock.markPaid(orderId);
    return { outcome: await confirmPayment(db, mock, orderId) };
  } catch (error) {
    throw toHttps(error);
  }
});

/** Solo citas del simulador: vence la cita sin esperar los 10 minutos. */
export const simulateExpiry = onCall(async (request) => {
  const uid = requireClient(request);
  try {
    const appointmentId = appointmentIdOf(request.data);
    await requireMockOrder(uid, appointmentId);
    return { expired: await expireAppointment(db, appointmentId) };
  } catch (error) {
    throw toHttps(error);
  }
});

/** El cliente sale del paso 4 y libera el horario retenido (liberar-horario-al-salir-del-pago D1). */
export const releaseHold = onCall(bankSecrets, async (request) => {
  const uid = requireClient(request);
  try {
    const appointmentId = appointmentIdOf(request.data);
    const result = await releaseHoldInDb(db, uid, appointmentId);
    // Anula el QR del banco para que no se pague un horario ya liberado (D4).
    if (result.released) await cancelOrdersOf([appointmentId]);
    return result;
  } catch (error) {
    throw toHttps(error);
  }
});

/** Cancela una cita confirmada del cliente (más de 2 h: devolución pendiente; si no, se pierde). */
export const cancelAppointment = onCall(async (request) => {
  const uid = requireClient(request);
  try {
    const appointmentId = appointmentIdOf(request.data);
    const reason = (request.data as { reason?: unknown } | null)?.reason;
    return await cancelInDb(db, uid, appointmentId, reason);
  } catch (error) {
    throw toHttps(error);
  }
});

async function auditIfAdmin(
  adminId: string | null,
  action: string,
  target: string,
  details?: Record<string, unknown>,
) {
  if (adminId) await logAdminAction(db, { adminId, action, target, details });
}

/** El barbero cobra el saldo y cierra la cita; suma un sello al cliente (cobro-de-cita D2). */
export const completeAppointment = onCall(async (request) => {
  try {
    const appointmentId = appointmentIdOf(request.data);
    const asAdmin = (request.data as { asAdmin?: unknown } | null)?.asAdmin === true;
    const actor = await resolveActorForAppointment(db, request, appointmentId, asAdmin);
    const method = (request.data as { method?: unknown } | null)?.method;
    const result = await completeInDb(db, actor.barberId, appointmentId, method);
    await auditIfAdmin(actor.adminId, 'complete-appointment', `appointments/${appointmentId}`, {
      barberId: actor.barberId,
      method,
    });
    return result;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El cliente no se presentó: pierde el adelanto (cobro-de-cita D3). */
export const markNoShow = onCall(async (request) => {
  try {
    const appointmentId = appointmentIdOf(request.data);
    const asAdmin = (request.data as { asAdmin?: unknown } | null)?.asAdmin === true;
    const actor = await resolveActorForAppointment(db, request, appointmentId, asAdmin);
    await markNoShowInDb(db, actor.barberId, appointmentId);
    await auditIfAdmin(actor.adminId, 'mark-no-show', `appointments/${appointmentId}`, {
      barberId: actor.barberId,
    });
    return { ok: true };
  } catch (error) {
    throw toHttps(error);
  }
});

/** El cliente valora una cita completada; se recalcula el rating del barbero (mis-citas-completadas D2). */
export const rateAppointment = onCall(async (request) => {
  const uid = requireClient(request);
  try {
    const appointmentId = appointmentIdOf(request.data);
    const rating = parseRating(request.data);
    if (!rating) {
      throw new HttpsError(
        'invalid-argument',
        'Revisa tu valoración: elige de 1 a 5 estrellas y un comentario de hasta 300 caracteres.',
      );
    }
    return await rateInDb(db, uid, appointmentId, rating);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Asigna (una vez) el código de miembro "#GZ-XXXX" del cliente (perfil-cliente-pantalla D1). */
export const ensureMemberCode = onCall(async (request) => {
  const uid = requireClient(request);
  try {
    return { memberCode: await ensureMemberCodeInDb(db, uid) };
  } catch (error) {
    throw toHttps(error);
  }
});

/** Ficha del cliente para el barbero de la cita o el admin (perfil-cliente-pantalla D6, AD9). */
export const getClientProfile = onCall(async (request) => {
  try {
    const appointmentId = appointmentIdOf(request.data);
    const asAdmin = (request.data as { asAdmin?: unknown } | null)?.asAdmin === true;
    const actor = await resolveActorForAppointment(db, request, appointmentId, asAdmin);
    const profile = await getClientProfileInDb(db, actor.barberId, appointmentId);
    await auditIfAdmin(actor.adminId, 'view-client-profile', `appointments/${appointmentId}`, {
      barberId: actor.barberId,
    });
    return profile;
  } catch (error) {
    throw toHttps(error);
  }
});

/** Al crear o editar el perfil, copia nombre y celular a las citas del cliente. */
export const syncClientContactOnProfile = onDocumentWritten('users/{uid}', async (event) => {
  const change = contactChange(event.data?.before.data(), event.data?.after.data());
  if (!change) return;
  const updated = await syncClientContact(db, event.params.uid, change);
  if (updated > 0) logger.info('Citas actualizadas con los datos del cliente', { updated });
});

/** El barbero o admin crea o edita la oferta de un servicio (perfil-barbero-pantalla D3, AD9). */
export const setOffering = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  const input = parseOffering(request.data);
  if (!input) {
    throw new HttpsError(
      'invalid-argument',
      'Revisa los datos: precio mayor a 0 y duración entre 30 y 60 minutos.',
    );
  }
  try {
    const offering = await setOfferingInDb(db, actor.barberId, input);
    await auditIfAdmin(actor.adminId, 'set-barber-offering', `barbers/${actor.barberId}`, {
      serviceId: input.serviceId,
      price: input.price,
      durationMinutes: input.durationMinutes,
      active: input.active,
    });
    return offering;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero registra un cliente sin reserva en un bloque libre de hoy (registrar-walk-in D2). */
export const registerWalkIn = onCall(async (request) => {
  const barberId = requireBarber(request);
  const input = parseWalkIn(request.data);
  if (!input) {
    throw new HttpsError(
      'invalid-argument',
      'Revisa los datos: nombre de 3 a 60 caracteres y celular de 8 dígitos que empiece con 6 o 7.',
    );
  }
  try {
    return await registerWalkInInDb(db, barberId, input);
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin crea un servicio nuevo en el catálogo y lo activa para el barbero (AD9). */
export const createService = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  const input = parseService(request.data);
  if (!input) {
    throw new HttpsError(
      'invalid-argument',
      'Revisa los datos: nombre (3–40), descripción (5–120), precio mayor a 0 y duración entre 30 y 60 min.',
    );
  }
  try {
    const created = await createServiceInDb(db, actor.barberId, input);
    await auditIfAdmin(actor.adminId, 'create-barber-service', `services/${created.serviceId}`, {
      barberId: actor.barberId,
      name: input.name,
    });
    return created;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin guarda, edita o elimina un bloqueo recurrente (bloquear-horas-recurrentes D2, AD9). */
export const setBlockRule = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  const input = parseBlockRule(request.data);
  if (!input) {
    throw new HttpsError(
      'invalid-argument',
      'Revisa los datos: motivo de 3 a 30 caracteres, días de la semana y horas en punto.',
    );
  }
  try {
    const res = await setBlockRuleInDb(db, actor.barberId, input);
    await auditIfAdmin(actor.adminId, 'set-barber-block-rule', `barbers/${actor.barberId}`, {
      reason: input.reason,
      weekdays: input.weekdays,
      times: input.times,
    });
    return res;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin bloquea o desbloquea una hora puntual en cualquier día reservable (AD9). */
export const toggleHourBlock = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  const input = parseHourBlock(request.data);
  if (!input) {
    throw new HttpsError('invalid-argument', 'Revisa la fecha y la hora del bloqueo.');
  }
  try {
    const res = await toggleHourBlockInDb(db, actor.barberId, input);
    await auditIfAdmin(actor.adminId, 'toggle-barber-hour-block', `barbers/${actor.barberId}`, {
      date: input.date,
      startTime: input.startTime,
      block: input.block,
    });
    return res;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin habilita (o desactiva) un día de descanso para una eventualidad (AD9). */
export const setExtraDay = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  const input = parseExtraDay(request.data);
  if (!input) {
    throw new HttpsError('invalid-argument', 'Revisa el horario: horas en punto entre 6 y 23.');
  }
  try {
    const res = await setExtraDayInDb(db, actor.barberId, input);
    await auditIfAdmin(actor.adminId, 'set-barber-extra-day', `barbers/${actor.barberId}`, {
      date: input.date,
      hours: input.hours,
    });
    return res;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin actualiza el horario semanal base (`schedule` Lun–Dom). */
export const setWeeklySchedule = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  const schedule = parseWeeklySchedule(request.data);
  if (!schedule) {
    throw new HttpsError(
      'invalid-argument',
      'Revisa el horario semanal: horas en punto entre 6 y 23.',
    );
  }
  try {
    const res = await setWeeklyScheduleInDb(db, actor.barberId, schedule);
    await auditIfAdmin(actor.adminId, 'set-barber-weekly-schedule', `barbers/${actor.barberId}`, {
      schedule,
    });
    return res;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin cancela una cita pendiente; el adelanto lo devuelve en físico (AD9). */
export const cancelByBarber = onCall(async (request) => {
  const input = parseBarberCancel(request.data);
  if (!input)
    throw new HttpsError('invalid-argument', 'Elige un motivo de la lista para cancelar.');
  try {
    const asAdmin = (request.data as { asAdmin?: unknown } | null)?.asAdmin === true;
    const actor = await resolveActorForAppointment(db, request, input.appointmentId, asAdmin);
    const res = await cancelByBarberInDb(db, actor.barberId, input);
    await auditIfAdmin(
      actor.adminId,
      'cancel-appointment-by-admin',
      `appointments/${input.appointmentId}`,
      {
        barberId: actor.barberId,
        reason: input.reason,
      },
    );
    return res;
  } catch (error) {
    throw toHttps(error);
  }
});

/** El cliente informa que pagó con el QR: la cita pasa a "Por verificar" (pago-qr-estatico-bnb). */
export const reportPayment = onCall(async (request) => {
  const uid = requireClient(request);
  const input = parsePaymentReport(request.data, uid);
  if (!input) throw new HttpsError('invalid-argument', 'Revisa los datos del pago.');
  try {
    await reportPaymentInDb(db, uid, input);
    return { ok: true };
  } catch (error) {
    throw toHttps(error);
  }
});

/** El barbero o admin confirma o rechaza un pago "Por verificar" (pago-qr-estatico-bnb, AD9). */
export const reviewPayment = onCall(async (request) => {
  try {
    const appointmentId = appointmentIdOf(request.data);
    const approve = (request.data as { approve?: unknown } | null)?.approve;
    if (typeof approve !== 'boolean') {
      throw new HttpsError('invalid-argument', 'Indica si confirmas o rechazas el pago.');
    }
    const asAdmin = (request.data as { asAdmin?: unknown } | null)?.asAdmin === true;
    const actor = await resolveActorForAppointment(db, request, appointmentId, asAdmin);
    await reviewPaymentInDb(db, actor.barberId, appointmentId, approve);
    await auditIfAdmin(actor.adminId, 'review-payment', `appointments/${appointmentId}`, {
      barberId: actor.barberId,
      approve,
    });
    return { ok: true };
  } catch (error) {
    throw toHttps(error);
  }
});

/** El admin crea o edita un servicio base y registra en adminLog (catalogo-base D1). */
export const saveCatalogService = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    const input = parseSaveCatalogService(request.data);
    return await saveCatalogServiceInDb(db, adminId, input);
  } catch (error) {
    throw toHttps(error);
  }
});

/** El admin activa o desactiva un servicio base sin afectar citas existentes (catalogo-base D1). */
export const toggleCatalogService = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    const input = parseToggleCatalogService(request.data);
    return await toggleCatalogServiceInDb(db, adminId, input);
  } catch (error) {
    throw toHttps(error);
  }
});

/** El admin elimina un servicio base sin citas asociadas y limpia referencias (eliminar-servicio-catalogo D1). */
export const deleteCatalogService = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    const input = parseDeleteCatalogService(request.data);
    return await deleteCatalogServiceInDb(db, adminId, input);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Resumen · Caja del panel: ingresos del periodo calculados en el servidor (resumen-caja D1, AD3). */
export const getAdminSummary = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await getAdminSummaryInDb(db, parseSummaryInput(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Resumen · Conversión del panel (resumen-conversion D5, AD3). */
export const getAdminConversion = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await getAdminConversionInDb(db, parseSummaryInput(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** La web informa un paso del embudo; con o sin sesión, una vez por sesión y día (AD6, D2). */
export const trackFunnelEvent = onCall(async (request) => {
  try {
    return await trackFunnelEventInDb(db, parseFunnelEvent(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Cuenta las citas de la app que pasan a confirmadas y su servicio (resumen-conversion D4). */
export const countConfirmedBooking = onDocumentWritten('appointments/{id}', async (event) => {
  if (!confirmedToCount(event.data?.before.data(), event.data?.after.data())) return;
  await countConfirmedBookingInDb(db, event.params.id);
});

/** Resumen · Demanda del panel: ocupación, cupos y retención (resumen-demanda D1, AD3). */
export const getAdminDemand = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await getAdminDemandInDb(db, parseSummaryInput(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Lista de barberos del panel con estado, correo y métricas del mes (gestion-barberos D1). */
export const getAdminBarbers = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await listAdminBarbers(db, getAuth());
  } catch (error) {
    throw toHttps(error);
  }
});

/** Usuarios del panel: totales y una página de clientes filtrada en el servidor (usuarios-clientes D3). */
export const getAdminClients = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await listAdminClients(db, parseAdminClientsInput(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

// ── Índice de clientes del panel (clientes-paginacion-y-contadores D2) ─────────

/** Recalcula las filas de `adminClients`; un fallo queda en el log y lo repara el script. */
async function rebuildClientRows(uids: string[], cause: string) {
  for (const uid of uids) {
    try {
      await rebuildClientRow(db, getAuth(), uid);
    } catch (error) {
      logger.error('No se recalculó la fila del cliente', { uid, cause, error: String(error) });
    }
  }
}

/** Una cita cambió algo que cuenta para los contadores del cliente. */
export const indexClientOnAppointment = onDocumentWritten('appointments/{id}', async (event) => {
  const uids = appointmentChangeUids(event.data?.before.data(), event.data?.after.data());
  await rebuildClientRows(uids, 'appointment');
});

/**
 * Índice de Reservas del panel (reservas-paginacion-con-cursor D2): si cambió lo que muestra la
 * fila, relee la cita y reemplaza o borra su fila de `adminBookings`.
 */
export const indexBookingOnAppointment = onDocumentWritten('appointments/{id}', async (event) => {
  const id = event.params.id;
  if (!bookingRowChanged(id, event.data?.before.data(), event.data?.after.data())) return;
  await rebuildBookingRow(db, id);
});

/**
 * Agregado diario de citas del panel (metricas-con-agregados-diarios D4): si cambió una cita de
 * un día anterior a hoy, recalcula el agregado de ese día. Las de hoy y futuras no escriben.
 */
export const aggregateBookingDay = onDocumentWritten('appointments/{id}', async (event) => {
  const days = bookingFieldsChanged(
    event.data?.before.data(),
    event.data?.after.data(),
    laPazDateKey(new Date()),
  );
  for (const day of days) await rebuildBookingDay(db, day);
});

/** Cambió un premio del cliente. */
export const indexClientOnReward = onDocumentWritten('rewards/{id}', async (event) => {
  const uids = rewardChangeUids(event.data?.before.data(), event.data?.after.data());
  await rebuildClientRows(uids, 'reward');
});

/** Cambió un dato del perfil que se ve en la lista (o se creó o borró el perfil). */
export const indexClientOnProfile = onDocumentWritten('users/{uid}', async (event) => {
  if (!profileChanged(event.data?.before.data(), event.data?.after.data())) return;
  await rebuildClientRows([event.params.uid], 'profile');
});

/**
 * Alta y baja de cuentas. API v1: la v2 solo ofrece disparadores bloqueantes, que exigen
 * Identity Platform.
 */
export const indexClientOnSignup = functionsV1
  .region('us-central1')
  .auth.user()
  .onCreate(async (user) => {
    await rebuildClientRows([user.uid], 'signup');
  });

export const unindexClientOnDelete = functionsV1
  .region('us-central1')
  .auth.user()
  .onDelete(async (user) => {
    await deleteClientRow(db, user.uid);
  });

/** Todos los días: quita de "Con premio" a quien se le vencieron los premios. */
export const refreshClientRewards = onSchedule(
  { schedule: '10 0 * * *', timeZone: 'America/La_Paz' },
  async () => {
    const n = await refreshExpiredRewards(db, getAuth());
    if (n > 0) logger.info('Premios vencidos recalculados', { count: n });
  },
);

/**
 * Foto diaria de la retención de Demanda (demanda-sin-leer-historial D4): escribe la de ayer y
 * rehace las de los 7 días anteriores. Corre después de `refreshClientRewards`.
 */
export const snapshotRetention = onSchedule(
  { schedule: '15 0 * * *', timeZone: 'America/La_Paz' },
  async () => {
    const days = await writeRecentSnapshots(db, laPazDateKey(new Date()));
    logger.info('Fotos de retención escritas', { from: days.at(-1), to: days[0] });
  },
);

/** Cierra los agregados de citas de ayer y rehace los 7 días anteriores (D4). */
export const closeBookingDays = onSchedule(
  { schedule: '20 0 * * *', timeZone: 'America/La_Paz' },
  async () => {
    const days = await closeRecentDays(db, laPazDateKey(new Date()));
    logger.info('Agregados de citas cerrados', { from: days.at(-1), to: days[0] });
  },
);

/** Reservas del panel: lista, búsqueda, filtros e incidencias (reservas-y-cancelaciones D1). */
export const getAdminBookings = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await listAdminBookings(db, parseAdminBookingsInput(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** El admin registra que devolvió el adelanto (reservas-y-cancelaciones D2). */
export const markRefundDone = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    return await markRefundDoneInDb(db, adminId, appointmentIdOf(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Ficha de un cliente para el panel (usuarios-clientes D4). */
export const getAdminClient = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await getAdminClientDetail(db, getAuth(), parseClientUid(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Vista previa de quitar el rol: citas futuras y reasignación posible (gestion-barberos D4). */
export const previewRemoveBarber = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await previewRemoveBarberInDb(db, parseBarberId(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Quita el rol de barbero reasignando sus citas futuras; todo o nada (AD5, AD7; D4). */
export const removeBarber = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    return await removeBarberInDb(db, getAuth(), adminId, parseBarberId(request.data));
  } catch (error) {
    throw toHttps(error);
  }
});

/** Busca una cuenta registrada por correo para asignar el rol de barbero (agregar-barbero D1). */
export const lookupUserByEmail = onCall(async (request) => {
  requireAdmin(request);
  try {
    const { email } = parseLookupUserEmail(request.data);
    return await lookupUserByEmailInDb(db, getAuth(), email);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Convierte una cuenta existente en barbero creando `barbers/{id}` y sus claims (agregar-barbero D1). */
export const assignBarber = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    const input = parseAssignBarber(request.data);
    return await assignBarberInDb(db, getAuth(), adminId, input);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Marca o desmarca un día inactivo para un barbero (barbero dueño o admin con adminLog). */
export const setBarberDayInactive = onCall(async (request) => {
  const actor = requireBarberOrAdmin(request, request.data);
  try {
    const input = parseSetBarberDay(request.data);
    return await setBarberDayInactiveInDb(db, actor.adminId ?? undefined, {
      barberId: actor.barberId,
      date: input.date,
      inactive: input.inactive,
    });
  } catch (error) {
    throw toHttps(error);
  }
});

/** Actualiza `business_config/shop` y `business_config/loyalty` desde Negocio › Ajustes (AD8). */
export const updateBusinessConfig = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    const parsed = parseUpdateBusinessConfig(request.data);
    if (typeof parsed === 'string') {
      throw new HttpsError('invalid-argument', parsed);
    }
    return await updateBusinessConfigInDb(db, adminId, parsed);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Actualiza la ficha pública del barbero autenticado (`barbers/{barberId}`). */
export const updateBarberProfile = onCall(async (request) => {
  const barberId = requireBarber(request);
  try {
    const parsed = parseUpdateBarberProfile(request.data);
    if (typeof parsed === 'string') {
      throw new HttpsError('invalid-argument', parsed);
    }
    return await updateBarberProfileInDb(db, barberId, parsed);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Lista los cupones del negocio para Negocio › Cupones (AD10). */
export const listAdminCoupons = onCall(async (request) => {
  requireAdmin(request);
  try {
    return await listAdminCouponsInDb(db);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Crea o edita un cupón desde Negocio › Cupones (AD2, AD4, AD10). */
export const saveAdminCoupon = onCall(async (request) => {
  const adminId = requireAdmin(request);
  try {
    const parsed = parseSaveAdminCoupon(request.data);
    if (typeof parsed === 'string') {
      throw new HttpsError('invalid-argument', parsed);
    }
    return await saveAdminCouponInDb(db, adminId, parsed);
  } catch (error) {
    throw toHttps(error);
  }
});

/** Activa o desactiva un cupón desde Negocio › Cupones (AD2, AD4). */
export const toggleAdminCoupon = onCall(async (request) => {
  const adminId = requireAdmin(request);
  const { code, active } = (request.data ?? {}) as Record<string, unknown>;
  try {
    return await toggleAdminCouponInDb(db, adminId, code, active);
  } catch (error) {
    throw toHttps(error);
  }
});
