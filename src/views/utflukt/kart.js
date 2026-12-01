/**
 * Kart over turen (appens egne kartkomponenter: createMap/fitPadding fra ui/map.js). Viser STEDENE på turen i rekkefølge: start, opplevelser, lunsj og hjem.
 * Det tegnes ingen linjer: søkemodellen bærer ikke rutegeometri, og en rett strek mellom to steder ville lest som en gangrute (som ikke er beregnet fra luftlinje).
 */
import L from 'leaflet';
import { createMap, fitPadding } from '../../ui/map.js';

/** Stedene i rekkefølge: [{ nøkkel, navn, lat, lon }] — bare ledd med koordinater. Ren funksjon (testet). */
export function turPunkter(p) {
  if (!p) return [];
  const E = p.etapper, e1 = E[0], retur = [...E].reverse().find(e => e.type === 'kollektiv' && e.rolle === 'retur');
  const lag = (nøkkel, s) => (s && Number.isFinite(s.lat) && Number.isFinite(s.lon) ? { nøkkel, navn: s.navn || null, lat: s.lat, lon: s.lon } : null);
  const O = p.opplevelser.map((o, i) => lag('opplevelse', { navn: o.navn, ...(o.koordinat || {}) })), M = p.måltid ? lag('lunsj', { navn: p.måltid.navn, ...(p.måltid.koordinat || {}) }) : null;
  return [lag('start', e1 && e1.fra), O[0], M, O[1], retur ? lag('hjem', retur.til) : null].filter(Boolean);
}

export function tegnTurKart(el, tur, p) {
  const punkter = turPunkter(p); if (!punkter.length) { el.textContent = 'Kartet er ikke tilgjengelig for denne turen.'; return null; }
  const map = createMap(el, {}); const ikon = (nr, nøkkel) => L.divIcon({ className: 'uf-markør uf-markør--' + nøkkel, html: `<span>${nr}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  punkter.forEach((x, i) => L.marker([x.lat, x.lon], { icon: ikon(i + 1, x.nøkkel), title: x.navn || x.nøkkel, keyboard: false }).addTo(map));
  const b = L.latLngBounds(punkter.map(x => [x.lat, x.lon])); map.fitBounds(b, { padding: [fitPadding(el.clientHeight || 220), fitPadding(el.clientHeight || 220)], maxZoom: 15 }); setTimeout(() => map.invalidateSize(), 0); return map;
}
