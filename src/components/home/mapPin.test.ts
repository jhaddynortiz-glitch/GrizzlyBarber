import { describe, expect, it } from 'vitest';
import { MAP_ZOOM, pinHtml } from './mapPin';

describe('mapa de la barbería (inicio-ubicacion D2)', () => {
  it('el pin muestra el nombre escapado', () => {
    const html = pinHtml('Grizzly <b>"Barber"</b>');
    expect(html).toContain('Grizzly &lt;b&gt;&quot;Barber&quot;&lt;/b&gt;');
    expect(html).not.toContain('<b>');
  });

  it('el zoom inicial está dentro de los límites', () => {
    expect(MAP_ZOOM.initial).toBeGreaterThanOrEqual(MAP_ZOOM.min);
    expect(MAP_ZOOM.initial).toBeLessThanOrEqual(MAP_ZOOM.max);
  });
});
