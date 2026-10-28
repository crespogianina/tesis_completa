import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LMap } from "leaflet";

interface Props {
  lat: number | null;
  lng: number | null;
  /** Con onChange, un clic en el mapa (o arrastrar el pin) mueve la ubicación. */
  onChange?: (lat: number, lng: number) => void;
  className?: string;
}

// Centro de Mendoza: donde arranca el mapa si la propiedad todavía no tiene ubicación.
const MENDOZA: [number, number] = [-32.8895, -68.8458];

// Pin dibujado con CSS: el ícono por defecto de Leaflet busca imágenes que Vite no publica.
const PIN = `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
  background:#2a78d6;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`;

/**
 * Mapa de OpenStreetMap con el pin de la propiedad. Leaflet usa `window`, así que se carga recién en
 * el navegador (el panel también se renderiza en el servidor).
 */
export function Mapa({ lat, lng, onChange, className }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const mapa = useRef<LMap | null>(null);
  /** Pone (o mueve) el pin; existe cuando el mapa terminó de cargar. */
  const colocar = useRef<((lat: number, lng: number) => void) | null>(null);
  const cambio = useRef(onChange);
  cambio.current = onChange;
  const editable = !!onChange;

  useEffect(() => {
    let cancelado = false;
    import("leaflet").then((L) => {
      if (cancelado || !div.current) return;
      const tiene = lat != null && lng != null;
      const m = L.map(div.current, { scrollWheelZoom: false }).setView(
        tiene ? [lat, lng] : MENDOZA,
        tiene ? 15 : 12,
      );
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const icon = L.divIcon({ html: PIN, className: "", iconSize: [28, 28], iconAnchor: [14, 28] });
      let pin: L.Marker | null = null;
      colocar.current = (la, lo) => {
        if (pin) return void pin.setLatLng([la, lo]);
        pin = L.marker([la, lo], { icon, draggable: editable }).addTo(m);
        pin.on("dragend", () => {
          const p = pin!.getLatLng();
          cambio.current?.(p.lat, p.lng);
        });
      };
      if (tiene) colocar.current(lat, lng);
      if (editable)
        m.on("click", (e) => {
          colocar.current?.(e.latlng.lat, e.latlng.lng);
          cambio.current?.(e.latlng.lat, e.latlng.lng);
        });
      mapa.current = m;
      // Dentro de un diálogo el contenedor todavía se está animando: recalcular el tamaño.
      setTimeout(() => m.invalidateSize(), 250);
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
      colocar.current = null;
    };
    // El mapa se crea una vez; los cambios de ubicación se aplican en el efecto de abajo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable]);

  // Ubicación cambiada desde afuera (p. ej. "Buscar dirección"): mover el pin y centrar.
  useEffect(() => {
    const m = mapa.current;
    if (!m || lat == null || lng == null) return;
    colocar.current?.(lat, lng);
    if (!m.getBounds().contains([lat, lng])) m.setView([lat, lng], Math.max(m.getZoom(), 15));
  }, [lat, lng]);

  return <div ref={div} className={`isolate overflow-hidden rounded-lg border ${className ?? "h-64"}`} />;
}

/**
 * Busca una dirección en OpenStreetMap (Nominatim). Devuelve null si no la encuentra.
 * Nominatim falla con "Calle Mitre 820" o con partes repetidas ("Mendoza, Mendoza"): se limpia el
 * texto y, si no aparece, se prueba solo con dirección y ciudad.
 */
export async function buscarDireccion(
  direccion: string,
  ...lugar: string[]
): Promise<{ lat: number; lng: number } | null> {
  const calle = direccion.trim().replace(/^(calle|av\.?|avenida)\s+/i, "");
  const clave = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const partes = lugar
    .map((s) => s.trim())
    .filter((s, i, todas) => s && todas.findIndex((x) => clave(x) === clave(s)) === i);
  const intentos = [[calle, ...partes], [calle, partes.at(-1) ?? "Mendoza"]];
  for (const intento of intentos) {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=${encodeURIComponent(intento.join(", "))}`;
    const res = await fetch(url, { headers: { "Accept-Language": "es" } });
    if (!res.ok) throw new Error("No se pudo buscar la dirección.");
    const datos = (await res.json()) as { lat: string; lon: string }[];
    if (datos[0]) return { lat: Number(datos[0].lat), lng: Number(datos[0].lon) };
  }
  return null;
}
