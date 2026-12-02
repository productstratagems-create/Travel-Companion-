/**
 * Kart over turen (appens egne kartkomponenter: createMap/fitPadding fra ui/map.js). Viser STEDENE på turen i rekkefølge: start, opplevelser, lunsj og hjem, og GANGRUTENE appen har målt tiden på
 * (stiplet; den valgte som hel, tykk linje). Bare MÅLTE ruter tegnes: uten rute tegnes ingenting, for en rett strek mellom to steder ville lest som en gangrute (som ikke er beregnet fra luftlinje).
 * Transport tegnes ikke (søkemodellen bærer ikke kollektivgeometri).
 */
import L from 'leaflet';
import { createMap, fitPadding, topoLag } from '../../ui/map.js';
import { ikon } from './ikoner.js';
import { SYMBOLER } from './symboler.js';

/** Stedene i rekkefølge: [{ nøkkel, navn, lat, lon }] — bare ledd med koordinater. Ren funksjon (testet). */
export function turPunkter(p) {
  if (!p) return [];
  const E = p.etapper, e1 = E[0], retur = [...E].reverse().find(e => e.type === 'kollektiv' && e.rolle === 'retur');
  const lag = (nøkkel, s) => (s && Number.isFinite(s.lat) && Number.isFinite(s.lon) ? { nøkkel, navn: s.navn || null, lat: s.lat, lon: s.lon } : null);
  const O = p.opplevelser.map((o, i) => lag('opplevelse', { navn: o.navn, ...(o.koordinat || {}) })), M = p.måltid ? lag('lunsj', { navn: p.måltid.navn, ...(p.måltid.koordinat || {}) }) : null;
  return [lag('start', e1 && e1.fra), O[0], M, ...O.slice(1), retur ? lag('hjem', retur.til) : null].filter(Boolean);   // lunsj etter første opplevelse; 1–3 opplevelser
}

/** Gangrutene som kan tegnes: [{ i: tidslinjeindeks, rute: [[lat, lon], …], meter, min }] — bare ledd med målt rute. Ren funksjon (testet). */
export function gangRuter(tur) { return ((tur && tur.tidslinje) || []).map((e, i) => (e.gange && e.gange.rute ? { i, rute: e.gange.rute, meter: e.gange.meter, min: e.gange.min } : null)).filter(Boolean); }

export function tegnTurKart(el, tur, p, { fokus = null, sted = null, stil = 'standard' } = {}) {
  const punkter = turPunkter(p); if (!punkter.length) { el.textContent = 'Kartet er ikke tilgjengelig for denne turen.'; return null; }
  const map = createMap(el, {});
  if (stil === 'topo') topoLag().addTo(map);   // oppå grunnkartet: utenfor Norge og ved flisefeil vises grunnkartet
  // Markør = samme symbol som tidslinjen og tegnforklaringen (glyf + form + ord); rekkefølgenummeret står som et lite tall. Aldri bare farge.
  const markørIkon = (nr, nøkkel, fremhevet = false) => { const s = SYMBOLER[nøkkel] || SYMBOLER.start; return L.divIcon({ className: `uf-markør uf-markør--${nøkkel} uf-markør--${s.form}${fremhevet ? ' uf-markør--fokus' : ''}`, html: `<span class="uf-symbol uf-symbol--${s.form} uf-symbol--t-${nøkkel}">${ikon(document, s.ikon).outerHTML}</span><b class="uf-markør-nr">${nr}</b>`, iconSize: [34, 34], iconAnchor: [17, 17] }); };
  const ruter = gangRuter(tur), valgt = ruter.find(r => r.i === fokus) || null;
  // Stedet (opplevelse/lunsj) som brukeren ba om å få se: det første punktet med samme nøkkel og navn. Finnes det ikke, vises hele turen.
  const stedPunkt = sted ? punkter.find(x => x.nøkkel === sted.nøkkel && x.navn === sted.navn) || null : null;
  for (const r of ruter) L.polyline(r.rute, r.i === (valgt && valgt.i) ? { color: '#2563eb', weight: 6, opacity: 0.95, lineCap: 'round' } : { color: '#64748b', weight: 3, opacity: 0.7, dashArray: '2 7', lineCap: 'round' }).addTo(map);
  punkter.forEach((x, i) => L.marker([x.lat, x.lon], { icon: markørIkon(i + 1, x.nøkkel, x === stedPunkt), title: x.navn ? `${(SYMBOLER[x.nøkkel] || SYMBOLER.start).ord}: ${x.navn}` : (SYMBOLER[x.nøkkel] || SYMBOLER.start).ord, keyboard: false }).addTo(map));
  const b = L.latLngBounds(stedPunkt ? [[stedPunkt.lat, stedPunkt.lon]] : valgt ? valgt.rute : punkter.map(x => [x.lat, x.lon])); map.fitBounds(b, { padding: [fitPadding(el.clientHeight || 220), fitPadding(el.clientHeight || 220)], maxZoom: stedPunkt ? 16 : valgt ? 17 : 15 }); setTimeout(() => map.invalidateSize(), 0); return map;
}
