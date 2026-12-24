// @vitest-environment node
import fs from 'node:fs';
import { bookingRows } from './admin-bookings.mjs';
import { backfillDays } from './bookings-daily.mjs';
import { snapshotRange, visitDatesByClient } from './retention-daily.mjs';
import { groupBy, parseBackfillArgs, planBackfill, syncClientRole } from './admin-clients.mjs';
import { barbersToDelete, chunks, parseResetArgs } from './reset-plan.mjs';
import { abbreviateName, reviewFromAppointment } from './reviews.mjs';
import { describe, expect, it } from 'vitest';
import { adminClaims, parseSetAdminArgs } from './set-admin-args.mjs';
import { barberClaims, parseSetBarberArgs } from './set-barber-args.mjs';
import {
  barberDocument,
  couponDocument,
  serviceDocument,
  servicesToDelete,
  validateSeed,
} from './seed-validation.mjs';

const seed = JSON.parse(fs.readFileSync(new URL('../seed-data.json', import.meta.url), 'utf8'));

describe('seed-data.json', () => {
  it('los datos de ejemplo son válidos', () => {
    expect(validateSeed(seed)).toEqual([]);
  });
});

describe('validateSeed', () => {
  const base = () => structuredClone(seed);

  it('rechaza duraciones fuera de 30–60 y precios ≤ 0 indicando barbero y servicio', () => {
    const data = base();
    const [barber] = data.barbers;
    const [serviceId] = Object.keys(barber.offerings);
    barber.offerings[serviceId] = { price: 0, durationMinutes: 25, active: true };
    const errors = validateSeed(data);
    expect(errors).toContain(
      `Barbero "${barber.id}", servicio "${serviceId}": el precio debe ser mayor a 0.`,
    );
    expect(errors).toContain(
      `Barbero "${barber.id}", servicio "${serviceId}": la duración debe ser 30–60 min.`,
    );
  });

  it('barbero inactivo sin ofertas es válido; activo sin ofertas no', () => {
    const data = base();
    expect(
      validateSeed({
        ...data,
        barbers: [
          ...data.barbers,
          { ...data.barbers[0], id: 'viejo', active: false, offerings: {} },
        ],
      }),
    ).toEqual([]);
    data.barbers[0].offerings = {};
    expect(validateSeed(data)).toContain(
      `Barbero "${data.barbers[0].id}": no ofrece ningún servicio.`,
    );
  });

  it('horario por día (horario-por-dia): Luis y Marco, y errores claros', () => {
    const luis = seed.barbers.find((b) => b.id === 'luis-barber');
    const marco = seed.barbers.find((b) => b.id === 'marco-barber');
    expect(luis.schedule).toEqual({
      0: null,
      1: { start: 10, end: 14 },
      2: { start: 10, end: 20 },
      3: null,
      4: { start: 10, end: 17 },
      5: { start: 10, end: 17 },
      6: { start: 10, end: 20 },
    });
    expect(marco.schedule[0]).toEqual({ start: 14, end: 19 });
    expect(marco.schedule[2]).toBeNull();
    const data = base();
    data.barbers[0].schedule = { 1: { start: 20, end: 9 }, 7: null };
    const errors = validateSeed(data);
    expect(errors.some((e) => e.includes('horario del día 1 inválido'))).toBe(true);
    expect(errors.some((e) => e.includes('día "7" inválido'))).toBe(true);
    data.barbers[0].schedule = { 0: null, 1: null };
    expect(validateSeed(data).some((e) => e.includes('ningún día con horario'))).toBe(true);
  });

  it('sin schedule: horario único o turno con días laborables (compatibilidad)', () => {
    const data = base();
    delete data.barbers[0].schedule;
    data.barbers[0].hours = { start: 20, end: 9 };
    data.barbers[0].workDays = [1, 2];
    expect(validateSeed(data).some((e) => e.includes('horario inválido'))).toBe(true);
    delete data.barbers[0].hours;
    expect(validateSeed(data).some((e) => e.includes('indica "schedule"'))).toBe(true);
    data.barbers[0].hours = { start: 9, end: 21 };
    expect(validateSeed(data)).toEqual([]);
  });

  it('servicios a borrar: los de Firestore que ya no están en la lista', () => {
    expect(servicesToDelete(['fade-signature', 'ritual-beard', 'spa-capilar'], seed)).toEqual([
      'fade-signature',
      'spa-capilar',
    ]);
  });

  it('"includes" debe ser una lista de textos', () => {
    const data = base();
    data.services[0].includes = ['ok', ''];
    expect(validateSeed(data).some((e) => e.includes('"includes"'))).toBe(true);
  });

  it('rechaza ofertas de servicios que no existen y días fuera de rango', () => {
    const data = base();
    data.barbers[0].offerings['no-existe'] = { price: 10, durationMinutes: 45, active: true };
    delete data.barbers[0].schedule;
    data.barbers[0].hours = { start: 9, end: 21 };
    data.barbers[0].workDays = [0, 7];
    const errors = validateSeed(data);
    expect(errors.some((e) => e.includes('"no-existe": el servicio no existe'))).toBe(true);
    expect(errors.some((e) => e.includes('días laborables'))).toBe(true);
  });

  it('rechaza imageUrl que no sea una ruta local /images/', () => {
    const data = base();
    data.services[0].imageUrl = 'https://example.com/foto.jpg';
    expect(validateSeed(data).some((e) => e.includes('imageUrl'))).toBe(true);
  });

  it('las fotos que indique el seed existen en public/', () => {
    const urls = [...seed.services, ...seed.barbers].map((x) => x.imageUrl).filter(Boolean);
    for (const url of urls) {
      expect(fs.existsSync(new URL(`../../public${url}`, import.meta.url)), url).toBe(true);
    }
  });

  it('exige los datos de la barbería', () => {
    const data = base();
    delete data.shop.address;
    expect(validateSeed(data)).toContain('Barbería: falta "address" en "shop".');
  });

  it('valida la ubicación y el horario de atención si están (inicio-ubicacion D1)', () => {
    const data = base();
    data.shop.location = { lat: -16.5, lng: -68.12 };
    data.shop.openingHours = { 0: null, 1: { start: 9, end: 21 } };
    expect(validateSeed(data)).toEqual([]);

    data.shop.location = { lat: 200, lng: 0 };
    data.shop.openingHours = { 1: { start: 21, end: 9 }, 7: null };
    const errors = validateSeed(data);
    expect(errors.some((e) => e.includes('"location"'))).toBe(true);
    expect(errors.some((e) => e.includes('del día 1 inválido'))).toBe(true);
    expect(errors.some((e) => e.includes('día "7" inválido'))).toBe(true);
  });

  it('rechaza ids repetidos', () => {
    const data = base();
    data.services.push({ ...data.services[0] });
    expect(validateSeed(data).some((e) => e.includes('id repetido'))).toBe(true);
  });
});

describe('documentos del seed', () => {
  it('un barbero nuevo empieza sin usuario y sin métricas', () => {
    const doc = barberDocument(seed.barbers[0], false);
    expect(doc.offerings).toEqual(seed.barbers[0].offerings);
    expect(doc).toMatchObject({
      userId: null,
      rating: 0,
      ratingCount: 0,
      cutsCount: 0,
      active: true,
    });
    expect(doc).not.toHaveProperty('id');
  });

  it('un barbero existente conserva usuario y métricas (seed idempotente)', () => {
    const doc = barberDocument(
      { ...seed.barbers[0], userId: 'x', rating: 5, blockedDates: [] },
      true,
    );
    for (const key of [
      'userId',
      'rating',
      'ratingCount',
      'cutsCount',
      'offerings',
      'blockedDates',
    ]) {
      expect(doc).not.toHaveProperty(key);
    }
  });

  it('un servicio se escribe sin id y activo por defecto', () => {
    const doc = serviceDocument(seed.services[0]);
    expect(doc).not.toHaveProperty('id');
    expect(doc.active).toBe(true);
  });
});

describe('parseSetBarberArgs', () => {
  it('interpreta correo, barbero y --remove', () => {
    expect(parseSetBarberArgs(['mateo@grizzly.bo', 'mateo-silva'])).toEqual({
      email: 'mateo@grizzly.bo',
      barberId: 'mateo-silva',
      remove: false,
    });
    expect(parseSetBarberArgs(['--remove', 'mateo@grizzly.bo', 'mateo-silva']).remove).toBe(true);
  });

  it('explica el uso o el error', () => {
    expect(parseSetBarberArgs([]).error).toMatch(/^Uso:/);
    expect(parseSetBarberArgs(['no-es-correo', 'mateo-silva']).error).toMatch(/Correo inválido/);
    expect(parseSetBarberArgs(['a@b.co', 'Mateo Silva']).error).toMatch(/Id de barbero inválido/);
  });
});

describe('barberClaims', () => {
  it('agrega rol y barberId conservando otros claims', () => {
    expect(barberClaims({ otro: 1 }, 'mateo-silva')).toEqual({
      otro: 1,
      role: 'barber',
      barberId: 'mateo-silva',
    });
  });
  it('al quitar el rol borra role y barberId', () => {
    expect(barberClaims({ role: 'barber', barberId: 'x', otro: 1 }, null)).toEqual({ otro: 1 });
    expect(barberClaims(undefined, null)).toEqual({});
  });
});

describe('reset-data', () => {
  it('borra los barberos que no están en el seed y agrupa en lotes', () => {
    expect(
      barbersToDelete(['marco-barber', 'mateo-silva', 'luis-barber', 'lucas-navarro'], seed),
    ).toEqual(['lucas-navarro', 'mateo-silva']);
    expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(parseResetArgs([]).confirm).toBe(false);
    expect(parseResetArgs(['--confirm']).confirm).toBe(true);
  });
});

describe('entornos dev / prod', () => {
  it('con --prod carga .env.prod encima de .env', async () => {
    const os = await import('node:os');
    const path = await import('node:path');
    const { loadEnv, isProd } = await import('./env.mjs');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-'));
    fs.writeFileSync(path.join(dir, '.env'), 'GRIZZLY_TEST_ID=dev-x\nOTRA=1\n');
    expect(isProd(['node', 'seed.mjs'])).toBe(false);
    expect(isProd(['node', 'seed.mjs', '--prod'])).toBe(true);
    expect(loadEnv(dir, false).GRIZZLY_TEST_ID).toBe('dev-x');
    expect(() => loadEnv(dir, true)).toThrow(/Falta .env.prod/);
    fs.writeFileSync(path.join(dir, '.env.prod'), 'GRIZZLY_TEST_ID=prod-x\n');
    expect(loadEnv(dir, true)).toMatchObject({ GRIZZLY_TEST_ID: 'prod-x', OTRA: '1' });
  });

  it('.env.prod apunta al proyecto y a la llave de producción, sin simulaciones', () => {
    const env = fs.readFileSync(new URL('../../.env.prod', import.meta.url), 'utf8');
    expect(env).toMatch(/VITE_FIREBASE_PROJECT_ID=grizzly-barber-prod/);
    // Sin cobro automático ni simulador en prod hasta integrar el banco (flujo-qr-manual-y-automatico).
    const functionsEnv = fs.readFileSync(
      new URL('../../functions/.env.grizzly-barber-prod', import.meta.url),
      'utf8',
    );
    expect(functionsEnv).not.toMatch(/^\s*AUTO_PAYMENT_PROVIDER=/m);
    expect(env).toMatch(/VITE_ALLOW_PAST_BOOKINGS=false/);
    expect(env).toMatch(/FIREBASE_SERVICE_ACCOUNT=.secrets\/service-account.prod.json/);
  });
});

describe('backfill-reviews (resenas-publicas D5)', () => {
  it('abrevia el nombre como la Function', () => {
    expect(abbreviateName('Juan Pablo Pérez')).toBe('Juan P.');
    expect(abbreviateName('Rosa')).toBe('Rosa');
    expect(abbreviateName(null)).toBe('Cliente');
  });
  it('reseña de una cita valorada, sin datos personales', () => {
    const appointment = {
      status: 'completed',
      barberId: 'marco-barber',
      barberName: 'Marco Barber',
      serviceName: 'Gold Experience',
      clientName: 'Juan Pérez',
      clientPhone: '+59171234567',
      rating: { stars: 4, highlights: ['Puntualidad'], comment: 'Bien', createdAt: 'T' },
    };
    expect(reviewFromAppointment(appointment)).toEqual({
      barberId: 'marco-barber',
      barberName: 'Marco Barber',
      serviceName: 'Gold Experience',
      stars: 4,
      highlights: ['Puntualidad'],
      comment: 'Bien',
      clientName: 'Juan P.',
      createdAt: 'T',
    });
    expect(reviewFromAppointment({ ...appointment, rating: null })).toBeNull();
    expect(reviewFromAppointment({ ...appointment, status: 'cancelled' })).toBeNull();
  });
});

describe('cupones en el seed (cupones-y-promociones D7)', () => {
  const base = () => structuredClone(seed);

  it('los cupones de ejemplo son válidos y el documento no repite el código', () => {
    expect(seed.coupons.map((c) => c.code)).toEqual(['GRIZZLY2X70', 'UPGRADEMASAJE']);
    expect(couponDocument(seed.coupons[0])).not.toHaveProperty('code');
    expect(couponDocument({ code: 'ABCD', type: 'pair' })).toMatchObject({ active: true });
  });

  it('rechaza cupones mal definidos con mensajes claros', () => {
    const data = base();
    data.coupons = [
      {
        code: 'ab',
        type: 'otro',
        label: '',
        serviceIds: ['no-existe'],
        validFrom: '2026-12-31',
        validUntil: '2026-12-01',
      },
      {
        code: 'UP-1',
        type: 'upgrade',
        label: 'x',
        serviceIds: ['gold-experience'],
        validFrom: '2026-12-01',
        validUntil: '2026-12-31',
      },
      {
        code: 'PAIR',
        type: 'pair',
        label: 'x',
        serviceIds: ['gold-experience'],
        validFrom: '1/12',
        validUntil: '2026-12-31',
        price: 0,
      },
    ];
    const errors = validateSeed(data);
    for (const text of [
      'Cupón "ab": código inválido',
      '"type" debe ser "upgrade" o "pair"',
      'el servicio "no-existe" no existe',
      '"validFrom" debe ser antes de "validUntil"',
      'Cupón "UP-1": el upgrade necesita "perk"',
      'Cupón "PAIR": "validFrom" y "validUntil" deben ser fechas',
      'Cupón "PAIR": el cupón para 2 personas necesita "price"',
    ]) {
      expect(errors.some((e) => e.includes(text))).toBe(true);
    }
  });
});

describe('parseSetAdminArgs', () => {
  it('acepta un correo y --remove', () => {
    expect(parseSetAdminArgs(['dueno@grizzly.bo'])).toEqual({
      email: 'dueno@grizzly.bo',
      remove: false,
    });
    expect(parseSetAdminArgs(['--remove', 'dueno@grizzly.bo']).remove).toBe(true);
  });

  it('pide el correo y lo valida', () => {
    expect(parseSetAdminArgs([]).error).toMatch(/^Uso:/);
    expect(parseSetAdminArgs(['no-es-correo']).error).toMatch(/Correo inválido/);
  });
});

describe('barberClaims con acceso admin', () => {
  it('dar o quitar el rol de barbero conserva admin: true', () => {
    expect(barberClaims({ admin: true }, 'b1')).toEqual({
      admin: true,
      role: 'barber',
      barberId: 'b1',
    });
    expect(barberClaims({ admin: true, role: 'barber', barberId: 'b1' }, null)).toEqual({
      admin: true,
    });
  });
});

describe('adminClaims', () => {
  it('suma admin: true conservando el rol base y otros claims', () => {
    expect(adminClaims(undefined, true)).toEqual({ claims: { admin: true } });
    expect(adminClaims({ role: 'barber', barberId: 'b1' }, true)).toEqual({
      claims: { role: 'barber', barberId: 'b1', admin: true },
    });
  });

  it('al quitarlo conserva el rol base; si no era admin no toca nada', () => {
    expect(adminClaims({ role: 'barber', barberId: 'b1', admin: true }, false)).toEqual({
      claims: { role: 'barber', barberId: 'b1' },
    });
    expect(adminClaims({ admin: true, beta: true }, false)).toEqual({ claims: { beta: true } });
    expect(adminClaims({ role: 'barber', barberId: 'b1' }, false).error).toMatch(/no es admin/);
  });
});

describe('backfill-admin-clients (clientes-paginacion-y-contadores D5)', () => {
  it('simulación por defecto; --apply escribe', () => {
    expect(parseBackfillArgs([])).toEqual({ apply: false });
    expect(parseBackfillArgs(['--prod', '--apply'])).toEqual({ apply: true });
  });

  it('clasifica en crear, actualizar, sin cambios y borrar (sin cuenta)', () => {
    const existing = new Map([
      ['igual', { name: 'A', cuts: 1, updatedAt: 'ayer' }],
      ['cambia', { name: 'B', cuts: 1 }],
      ['sin-cuenta', { name: 'C' }],
    ]);
    const built = new Map([
      ['igual', { cuts: 1, name: 'A' }],
      ['cambia', { name: 'B', cuts: 2 }],
      ['nueva', { name: 'D' }],
    ]);
    expect(planBackfill(existing, built)).toEqual({
      create: ['nueva'],
      update: ['cambia'],
      same: ['igual'],
      remove: ['sin-cuenta'],
    });
  });

  it('agrupa por dueño e ignora los documentos sin él', () => {
    const g = groupBy([{ clientId: 'a' }, { clientId: 'a' }, { clientId: '' }, {}], 'clientId');
    expect([...g.keys()]).toEqual(['a']);
    expect(g.get('a')).toHaveLength(2);
  });

  it('syncClientRole cambia el rol solo si la fila existe', async () => {
    const docs = new Map([['adminClients/u1', { role: 'client', name: 'Ana' }]]);
    const db = {
      doc: (path) => ({
        get: async () => ({ exists: docs.has(path) }),
        set: async (data, opts) =>
          docs.set(path, opts?.merge ? { ...docs.get(path), ...data } : data),
      }),
    };
    await syncClientRole(db, 'u1', 'barber');
    await syncClientRole(db, 'u2', 'barber');
    expect(docs.get('adminClients/u1')).toEqual({ role: 'barber', name: 'Ana' });
    expect(docs.has('adminClients/u2')).toBe(false);
  });
});

describe('backfill-admin-bookings (reservas-paginacion-con-cursor D5)', () => {
  it('solo arma filas de las citas listables', () => {
    const build = (id, data) => (data.status === 'awaiting_payment' ? null : { id, ...data });
    const rows = bookingRows(
      [
        { id: 'a1', data: { status: 'confirmed' } },
        { id: 'a2', data: { status: 'awaiting_payment' } },
      ],
      build,
    );
    expect([...rows.keys()]).toEqual(['a1']);
  });
});

describe('backfill-retention-daily (demanda-sin-leer-historial D5)', () => {
  it('fechas distintas por cliente, solo de citas completadas con cliente', () => {
    const clients = visitDatesByClient([
      { status: 'completed', clientId: 'a', date: '2026-12-05' },
      { status: 'completed', clientId: 'a', date: '2026-12-01' },
      { status: 'completed', clientId: 'a', date: '2026-12-05' },
      { status: 'completed', clientId: '', date: '2026-12-02' },
      { status: 'cancelled', clientId: 'b', date: '2026-12-03' },
      { status: 'completed', clientId: 'c', date: '2026-11-20' },
    ]);
    expect(clients).toEqual([['2026-12-01', '2026-12-05'], ['2026-11-20']]);
  });

  it('desde la primera visita hasta ayer; sin visitas, solo ayer', () => {
    expect(snapshotRange([['2026-12-01'], ['2026-11-20']], '2026-12-23')).toEqual({
      since: '2026-11-20',
      to: '2026-12-23',
    });
    expect(snapshotRange([], '2026-12-23')).toEqual({ since: '2026-12-23', to: '2026-12-23' });
  });
});

describe('backfill-bookings-daily (metricas-con-agregados-diarios D5)', () => {
  const addDays = (d, n) => {
    const t = new Date(`${d}T12:00:00Z`);
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
  };
  it('desde la primera cita hasta ayer, incluidos los días sin citas', () => {
    expect(backfillDays(['2026-12-22', '2026-12-20', '2026-12-30'], '2026-12-23', addDays)).toEqual(
      ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'],
    );
  });
  it('sin citas anteriores a hoy, ninguno', () => {
    expect(backfillDays(['2026-12-30'], '2026-12-23', addDays)).toEqual([]);
    expect(backfillDays([], '2026-12-23', addDays)).toEqual([]);
  });
});
