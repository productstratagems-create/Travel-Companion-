/** Steder for bil-modus (v1.218.653): Overpass med radiusstige 3 → 10 → 25 km, stopp ved første treff. Cache per behov og 2 km-rute. Tynt lag over `hentOverpassGruppe`. */
import { hentOverpassGruppe, feilGrunn } from './stederVedStopp.js';
import { fetchNearbyPlaces } from './places.js';
import { BIL_BEHOV, RADIUS_STIGE_M } from '../bilForan.js';
import { logMsg } from '../ui/log.js';

const _cache = new Map();
export const BIL_CACHE_MS = 15 * 60_000, RUTE_GRAD = 0.02;   // 0,02° ≈ 2 km
export const bilNøkkel = (id, pos) => id + '|' + Math.round(pos.lat / RUTE_GRAD) + '|' + Math.round(pos.lon / RUTE_GRAD);
/** Reservekilden: appens vanlige stedssøk (Geoapify når nøkkel finnes + Overpass via appens nettverkshjelper). */
const reserveHent = (la, lo, kat, r) => fetchNearbyPlaces(la, lo, kat, 40, r);
export async function hentBilSteder(id, pos, { hent = hentOverpassGruppe, reserve = reserveHent, nå = Date.now() } = {}) {
  const b = BIL_BEHOV.find(x => x.id === id);
  if (!b || !pos) return { status: 'feil', steder: [], radiusM: 0 };
  const k = bilNøkkel(id, pos), c = _cache.get(k);
  if (c && nå - c.t < BIL_CACHE_MS) return c;
  let steder = [], radiusM = RADIUS_STIGE_M[RADIUS_STIGE_M.length - 1];
  const kat = b.kat.join(',');
  const trinn = async (r) => {
    try { return (await hent(pos.lat, pos.lon, kat, r, { kunNavngitte: !b.navnløse })) || []; }
    catch (e1) {
      try { return (await reserve(pos.lat, pos.lon, kat, r)) || []; }
      catch (e2) { throw Object.assign(new Error('begge kilder feilet'), { grunn: feilGrunn(e1), grunnReserve: feilGrunn(e2) }); }
    }
  };
  try {
    for (const r of RADIUS_STIGE_M) { steder = await trinn(r); radiusM = r; if (steder.length) break; }
  } catch (e) {
    try { logMsg('✗ bil-steder ' + id + ': ' + e.grunn + ' / reserve: ' + e.grunnReserve, 'err'); } catch { /* */ }
    return { status: 'feil', steder: [], radiusM, grunn: e.grunn || 'ukjent', grunnReserve: e.grunnReserve || null, t: nå };   // feil caches ikke: «Prøv igjen» henter på nytt
  }
  const v = { status: 'ok', steder, radiusM, t: nå, pos: { lat: pos.lat, lon: pos.lon } };
  _cache.set(k, v);
  return v;
}
export function _tømBilCache() { _cache.clear(); }
