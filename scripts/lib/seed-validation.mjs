/** Validación de `scripts/seed-data.json` antes de escribir nada (modelo-firestore-y-seed D6). */

const CATEGORIES = ['hair', 'beard', 'combo', 'spa'];
const SHIFTS = ['morning', 'afternoon'];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Fotos locales servidas desde `public/` (inicio-cliente D5). */
export const IMAGE_URL = /^\/images\/[a-z0-9/-]+\.(jpg|png|webp)$/;

const checkImage = (item, where, errors) => {
  if (item.imageUrl !== undefined && !IMAGE_URL.test(item.imageUrl)) {
    errors.push(`${where}: imageUrl debe ser una ruta /images/… (jpg, png o webp).`);
  }
};

const validDuration = (n) => Number.isInteger(n) && n >= 30 && n <= 60;
const validPrice = (n) => typeof n === 'number' && n > 0;

/** Devuelve la lista de errores (vacía si los datos son válidos). */
export function validateSeed(data) {
  const errors = [];
  const services = Array.isArray(data?.services) ? data.services : [];
  const barbers = Array.isArray(data?.barbers) ? data.barbers : [];
  if (services.length === 0) errors.push('No hay servicios en seed-data.json.');
  if (barbers.length === 0) errors.push('No hay barberos en seed-data.json.');
  const shop = data?.shop;
  for (const field of ['name', 'address', 'city']) {
    if (typeof shop?.[field] !== 'string' || !shop[field].trim()) {
      errors.push(`Barbería: falta "${field}" en "shop".`);
    }
  }
  const deposit = shop?.depositAmount;
  if (deposit !== undefined && !(typeof deposit === 'number' && deposit > 0)) {
    errors.push('Barbería: "depositAmount" debe ser un monto mayor a 0.');
  }
  const account = shop?.paymentAccount;
  if (account !== undefined) {
    for (const field of ['bank', 'holder', 'accountNumber', 'concept', 'qrImageUrl']) {
      if (typeof account?.[field] !== 'string' || !account[field].trim()) {
        errors.push(`Barbería: falta "${field}" en "paymentAccount".`);
      }
    }
    if (account?.qrImageUrl !== undefined && !IMAGE_URL.test(account.qrImageUrl)) {
      errors.push('Barbería: "paymentAccount.qrImageUrl" debe ser una ruta /images/….');
    }
  }
  // Ubicación y horario de atención, opcionales (inicio-ubicacion D1).
  const location = shop?.location;
  if (
    location !== undefined &&
    location !== null &&
    !(
      typeof location?.lat === 'number' &&
      typeof location?.lng === 'number' &&
      location.lat >= -90 &&
      location.lat <= 90 &&
      location.lng >= -180 &&
      location.lng <= 180
    )
  ) {
    errors.push('Barbería: "location" debe tener lat (-90 a 90) y lng (-180 a 180).');
  }
  const opening = shop?.openingHours;
  if (opening !== undefined && opening !== null) {
    const entries = typeof opening === 'object' ? Object.entries(opening) : null;
    if (!entries) {
      errors.push('Barbería: "openingHours" debe tener el horario de cada día.');
    } else {
      for (const [day, h] of entries) {
        if (!/^[0-6]$/.test(day)) {
          errors.push(
            `Barbería: día "${day}" inválido en openingHours (0 = domingo … 6 = sábado).`,
          );
        } else if (
          h !== null &&
          !(
            Number.isInteger(h?.start) &&
            Number.isInteger(h?.end) &&
            h.start >= 0 &&
            h.start < h.end &&
            h.end <= 24
          )
        ) {
          errors.push(
            `Barbería: horario de atención del día ${day} inválido (enteros, 0 ≤ inicio < fin ≤ 24).`,
          );
        }
      }
    }
  }
  const share = shop?.barberSharePercent;
  if (share !== undefined && !(Number.isInteger(share) && share >= 1 && share <= 100)) {
    errors.push('Barbería: "barberSharePercent" debe ser un entero de 1 a 100.');
  }

  const serviceIds = new Set();
  for (const s of services) {
    const where = `Servicio "${s.id}"`;
    if (!ID.test(s.id ?? '')) errors.push(`${where}: id inválido (usa minúsculas y guiones).`);
    if (serviceIds.has(s.id)) errors.push(`${where}: id repetido.`);
    serviceIds.add(s.id);
    if (!s.name) errors.push(`${where}: falta el nombre.`);
    if (!CATEGORIES.includes(s.category)) errors.push(`${where}: categoría inválida.`);
    if (!validPrice(s.basePrice)) errors.push(`${where}: precio sugerido debe ser mayor a 0.`);
    if (!validDuration(s.baseDuration)) errors.push(`${where}: duración debe ser 30–60 min.`);
    checkImage(s, where, errors);
    if (
      s.includes !== undefined &&
      !(Array.isArray(s.includes) && s.includes.every((i) => typeof i === 'string' && i.trim()))
    ) {
      errors.push(`${where}: "includes" debe ser una lista de textos.`);
    }
  }

  const barberIds = new Set();
  for (const b of barbers) {
    const where = `Barbero "${b.id}"`;
    if (!ID.test(b.id ?? '')) errors.push(`${where}: id inválido (usa minúsculas y guiones).`);
    if (barberIds.has(b.id)) errors.push(`${where}: id repetido.`);
    barberIds.add(b.id);
    if (!b.name) errors.push(`${where}: falta el nombre.`);
    checkImage(b, where, errors);
    const validHours = (h) =>
      Number.isInteger(h?.start) &&
      Number.isInteger(h?.end) &&
      h.start >= 6 &&
      h.start < h.end &&
      h.end <= 23;
    if (b.schedule !== undefined) {
      // Horario por día (horario-por-dia D4): claves "0" (domingo) … "6" (sábado); null = descansa.
      const entries =
        b.schedule && typeof b.schedule === 'object' ? Object.entries(b.schedule) : null;
      if (!entries) {
        errors.push(`${where}: "schedule" debe tener el horario de cada día.`);
      } else {
        for (const [day, h] of entries) {
          if (!/^[0-6]$/.test(day)) {
            errors.push(`${where}: día "${day}" inválido en schedule (0 = domingo … 6 = sábado).`);
          } else if (h !== null && !validHours(h)) {
            errors.push(
              `${where}: horario del día ${day} inválido (start y end enteros, 6 ≤ inicio < fin ≤ 23).`,
            );
          }
        }
        if (!entries.some(([, h]) => h !== null)) {
          errors.push(`${where}: "schedule" no tiene ningún día con horario.`);
        }
      }
    } else {
      if (b.hours !== undefined) {
        if (!validHours(b.hours)) {
          errors.push(
            `${where}: horario inválido (hours.start y hours.end enteros, 6 ≤ inicio < fin ≤ 23).`,
          );
        }
      } else if (!SHIFTS.includes(b.shift)) {
        errors.push(`${where}: indica "schedule", "hours" o un turno (morning o afternoon).`);
      }
      const days = Array.isArray(b.workDays) ? b.workDays : [];
      if (days.length === 0 || days.some((d) => !Number.isInteger(d) || d < 1 || d > 6)) {
        errors.push(`${where}: días laborables deben estar entre 1 (lunes) y 6 (sábado).`);
      }
    }
    if (b.active !== undefined && typeof b.active !== 'boolean') {
      errors.push(`${where}: "active" debe ser true o false.`);
    }
    const offerings = Object.entries(b.offerings ?? {});
    // Un barbero inactivo (catalogo-servicios-v2) conserva sus ofertas en Firestore.
    if (offerings.length === 0 && b.active !== false) {
      errors.push(`${where}: no ofrece ningún servicio.`);
    }
    for (const [serviceId, o] of offerings) {
      const at = `${where}, servicio "${serviceId}"`;
      if (!serviceIds.has(serviceId)) errors.push(`${at}: el servicio no existe en el catálogo.`);
      if (!validPrice(o.price)) errors.push(`${at}: el precio debe ser mayor a 0.`);
      if (!validDuration(o.durationMinutes)) errors.push(`${at}: la duración debe ser 30–60 min.`);
    }
  }
  validateCoupons(data?.coupons, serviceIds, errors);
  return errors;
}

/** Campos del barbero que el seed nunca sobrescribe si el documento ya existe. */
export const PRESERVED_BARBER_FIELDS = [
  'userId',
  'rating',
  'ratingCount',
  'cutsCount',
  // Los edita el barbero desde su perfil (perfil-barbero-pantalla D5).
  'offerings',
  'blockedDates',
  // bloquear-horas-recurrentes D1.
  'blockRules',
];

/** Documento a escribir para un barbero (sin los campos preservados si ya existe). */
export function barberDocument(barber, exists) {
  const doc = { active: true, ...barber };
  delete doc.id;
  if (exists) {
    for (const key of PRESERVED_BARBER_FIELDS) delete doc[key];
    return doc;
  }
  return { userId: null, rating: 0, ratingCount: 0, cutsCount: 0, ...doc };
}

/** Ids de servicios en Firestore que ya no están en el catálogo y se borran (catalogo-servicios-v2). */
export function servicesToDelete(existingIds, data) {
  const keep = new Set((data?.services ?? []).map((s) => s.id));
  return existingIds.filter((id) => !keep.has(id)).sort();
}

/** Documento a escribir para un servicio. */
export function serviceDocument(service) {
  const doc = { featured: false, active: true, ...service };
  delete doc.id;
  return doc;
}

const COUPON_CODE = /^[A-Z0-9-]{4,20}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Cupones (cupones-y-promociones D7). Opcionales. */
function validateCoupons(coupons, serviceIds, errors) {
  if (coupons === undefined) return;
  if (!Array.isArray(coupons)) {
    errors.push('"coupons" debe ser una lista.');
    return;
  }
  const codes = new Set();
  for (const c of coupons) {
    const where = `Cupón "${c?.code}"`;
    if (!COUPON_CODE.test(c?.code ?? '')) {
      errors.push(`${where}: código inválido (4 a 20 letras mayúsculas, números o guiones).`);
    }
    if (codes.has(c?.code)) errors.push(`${where}: código repetido.`);
    codes.add(c?.code);
    if (c?.type !== 'upgrade' && c?.type !== 'pair') {
      errors.push(`${where}: "type" debe ser "upgrade" o "pair".`);
    }
    if (typeof c?.label !== 'string' || !c.label.trim()) errors.push(`${where}: falta "label".`);
    if (!Array.isArray(c?.serviceIds) || c.serviceIds.length === 0) {
      errors.push(`${where}: indica en "serviceIds" para qué servicios vale.`);
    } else {
      for (const id of c.serviceIds) {
        if (!serviceIds.has(id)) errors.push(`${where}: el servicio "${id}" no existe.`);
      }
    }
    if (!DAY.test(c?.validFrom ?? '') || !DAY.test(c?.validUntil ?? '')) {
      errors.push(`${where}: "validFrom" y "validUntil" deben ser fechas AAAA-MM-DD.`);
    } else if (c.validFrom > c.validUntil) {
      errors.push(`${where}: "validFrom" debe ser antes de "validUntil".`);
    }
    if (c?.active !== undefined && typeof c.active !== 'boolean') {
      errors.push(`${where}: "active" debe ser true o false.`);
    }
    if (c?.type === 'upgrade' && (typeof c.perk !== 'string' || !c.perk.trim())) {
      errors.push(`${where}: el upgrade necesita "perk" (la mejora gratis).`);
    }
    if (c?.type === 'pair' && !(typeof c.price === 'number' && c.price > 0)) {
      errors.push(`${where}: el cupón para 2 personas necesita "price" mayor a 0.`);
    }
  }
}

/** Documento a escribir para un cupón (sin el código, que es el id). */
export function couponDocument(coupon) {
  const doc = { active: true, ...coupon };
  delete doc.code;
  return doc;
}
