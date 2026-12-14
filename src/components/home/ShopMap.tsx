import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { ShopLocation } from '@/types';
import { MAP_ZOOM, pinHtml } from './mapPin';

/**
 * Mapa interactivo de OpenStreetMap con Leaflet (inicio-ubicacion D2): zoom y arrastre
 * inmediatos, sin clave de API. Se carga aparte (React.lazy) para no pesar en el Inicio.
 */
export default function ShopMap({ location, name }: { location: ShopLocation; name: string }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;
    const center: L.LatLngTuple = [location.lat, location.lng];
    const map = L.map(container.current, {
      center,
      zoom: MAP_ZOOM.initial,
      minZoom: MAP_ZOOM.min,
      maxZoom: MAP_ZOOM.max,
      zoomControl: false,
      // La rueda del ratón sigue desplazando la página; el zoom va por botones o pellizco.
      scrollWheelZoom: false,
      attributionControl: true,
    });
    L.control
      .zoom({ position: 'bottomright', zoomInTitle: 'Acercar mapa', zoomOutTitle: 'Alejar mapa' })
      .addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: MAP_ZOOM.max,
      attribution: '© OpenStreetMap',
      // Tono oscuro solo en el mapa base; el pin conserva sus colores.
      className: '[filter:invert(90%)_hue-rotate(180deg)_grayscale(40%)_brightness(95%)]',
    }).addTo(map);
    L.marker(center, {
      icon: L.divIcon({
        html: pinHtml(name),
        className: '',
        iconSize: [140, 44],
        iconAnchor: [70, 44],
      }),
      keyboard: false,
      title: name,
    }).addTo(map);
    return () => {
      map.remove();
    };
  }, [location.lat, location.lng, name]);

  return <div ref={container} className="h-full w-full" />;
}
