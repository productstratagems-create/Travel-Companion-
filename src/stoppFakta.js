/**
 * «Hvor er stoppet, og hvilken vei?» som fakta (v1.218.432, steg 4 av hvorErDu()-videreutviklingen).
 *
 * Ren. Regner ut det hver skjerm til nå har regnet for seg: avstanden fra `ll` til nærmeste stopp og retningen dit (grader + kompassord).
 * Gangtid hører ikke hjemme her — den eies av `walkMinsTo` (måler ekte gangavstand) og `gangGjelder`. Kompassordet er det brukeren leser
 * («mot nordøst»); gradene er det kartet/pila trenger. Ukjent posisjon eller stopp gir null, aldri et påfunn («Si hva du ikke vet»).
 */
import { haver } from './haversine.js';

const ORD = ['nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest'];

/** Grader (0 = nord, med klokka) fra A til B; null for samme punkt. */
export function retningGrader(a, b) {
  if (!a || !b) return null;
  const dLat = b.lat - a.lat, dLon = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
  if (dLat === 0 && dLon === 0) return null;
  return (Math.atan2(dLon, dLat) * 180 / Math.PI + 360) % 360;
}
/** Åtte kompassord. */
export const kompassOrd = g => (Number.isFinite(g) ? ORD[Math.round(g / 45) % 8] : null);

/** Nærmeste stopp sett fra `ll`: { id, navn, lat, lon, distM, retningGrader, retning } eller null. */
export function stoppFakta(ll, stopp) {
  if (!ll || !stopp || !Number.isFinite(stopp.lat) || !Number.isFinite(stopp.lon)) return null;
  const distM = Math.round(haver(ll.lat, ll.lon, stopp.lat, stopp.lon));
  const g = retningGrader(ll, stopp);
  return { id: stopp.id || null, navn: stopp.name || stopp.navn || null, lat: stopp.lat, lon: stopp.lon, distM, retningGrader: g, retning: kompassOrd(g) };
}

/** «mot nordøst» (v1.218.439): hvilken vei stoppet ligger. Tom når den ikke hjelper: ukjent retning, du står ved stoppet (< 50 m), eller du er i fart/om bord. Ren. */
export const RETNING_MIN_M = 50;
export function retningTekst(f, { fart = false, ombord = false } = {}) {
  if (!f || fart || ombord || !f.retning || !Number.isFinite(f.distM) || f.distM < RETNING_MIN_M) return '';
  return 'mot ' + f.retning;
}
