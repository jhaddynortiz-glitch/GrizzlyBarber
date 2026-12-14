import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { mapsEmbedUrl, mapsUrl, parseLocation, parseOpeningHours } = await import('./shopService');

const shop = { address: 'Calle J. Gutiérrez Guerra', city: 'La Paz' };

describe('mapsUrl', () => {
  it('busca la dirección con ciudad y país', () => {
    expect(mapsUrl(shop)).toBe(
      'https://www.google.com/maps/search/?api=1&query=Calle%20J.%20Guti%C3%A9rrez%20Guerra%2C%20La%20Paz%2C%20Bolivia',
    );
  });

  it('usa las coordenadas si existen (inicio-ubicacion D5)', () => {
    expect(mapsUrl({ ...shop, location: { lat: -16.5, lng: -68.12 } })).toBe(
      'https://www.google.com/maps/search/?api=1&query=-16.5%2C-68.12',
    );
  });

  it('el mapa embebido busca lo mismo', () => {
    expect(mapsEmbedUrl({ ...shop, location: { lat: -16.5, lng: -68.12 } })).toBe(
      'https://www.google.com/maps?q=-16.5%2C-68.12&z=17&output=embed',
    );
    expect(mapsEmbedUrl(shop)).toContain('q=Calle%20J.');
  });
});

describe('datos de ubicación (inicio-ubicacion D1)', () => {
  it('acepta coordenadas válidas y descarta las inválidas', () => {
    expect(parseLocation({ lat: -16.5, lng: -68.12 })).toEqual({ lat: -16.5, lng: -68.12 });
    expect(parseLocation({ lat: 120, lng: 0 })).toBeNull();
    expect(parseLocation({ lat: '-16.5', lng: -68.12 })).toBeNull();
    expect(parseLocation(undefined)).toBeNull();
  });

  it('lee el horario de atención y marca como cerrados los días inválidos', () => {
    expect(
      parseOpeningHours({
        '0': null,
        '1': { start: 9, end: 21 },
        '2': { start: 21, end: 9 },
        x: 1,
      }),
    ).toEqual({ '0': null, '1': { start: 9, end: 21 }, '2': null });
  });

  it('sin ningún día con horario no hay horario', () => {
    expect(parseOpeningHours({ '0': null })).toBeNull();
    expect(parseOpeningHours('lun-sab')).toBeNull();
  });
});
