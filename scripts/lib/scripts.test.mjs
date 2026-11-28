// @vitest-environment node
import fs from 'node:fs';
import { barbersToDelete, chunks, parseResetArgs } from './reset-plan.mjs';
import { describe, expect, it } from 'vitest';
import { barberClaims, parseSetBarberArgs } from './set-barber-args.mjs';
import {
  barberDocument,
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

  it('horario por barbero: válido o con error claro', () => {
    const data = base();
    expect(data.barbers[0].hours).toEqual({ start: 9, end: 21 });
    data.barbers[0].hours = { start: 20, end: 9 };
    expect(validateSeed(data).some((e) => e.includes('horario inválido'))).toBe(true);
    delete data.barbers[0].hours;
    expect(validateSeed(data).some((e) => e.includes('indica "hours"'))).toBe(true);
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
