/** Constantes y pin del mapa de la barbería, sin Leaflet (inicio-ubicacion D2). */

/** Zoom inicial y límites del mapa (inicio-ubicacion D2). */
export const MAP_ZOOM = { initial: 17, min: 12, max: 19 } as const;

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

/** Pin dorado con el nombre de la barbería (Figma 864:4038). */
export function pinHtml(name: string): string {
  return (
    '<div class="flex flex-col items-center">' +
    '<span class="whitespace-nowrap rounded-full border border-primary bg-surface-lowest/90 px-2.5 py-0.5 font-display text-[11px] font-semibold text-on-surface">' +
    escapeHtml(name) +
    '</span>' +
    '<span class="mt-1 h-4 w-4 rounded-full border-2 border-on-primary bg-primary shadow-lg shadow-primary/40"></span>' +
    '</div>'
  );
}
