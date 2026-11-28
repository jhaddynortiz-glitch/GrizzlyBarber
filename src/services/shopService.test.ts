import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { mapsUrl } = await import('./shopService');

describe('mapsUrl', () => {
  it('busca la dirección con ciudad y país', () => {
    expect(mapsUrl({ address: 'Calle J. Gutiérrez Guerra', city: 'La Paz' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Calle%20J.%20Guti%C3%A9rrez%20Guerra%2C%20La%20Paz%2C%20Bolivia',
    );
  });
});
