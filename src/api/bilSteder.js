/** Steder for bil-modus (v1.218.653): Overpass med radiusstige 3 → 10 → 25 km, stopp ved første treff. Cache per behov og 2 km-rute. Tynt lag over `hentOverpassGruppe`. */
import { hentOverpassGruppe, feilGrunn } from './stederVedStopp.js';
import { BIL_BEHOV, RADIUS_STIGE_M } from '../bilForan.js';

const _cache = new Map();
export const BIL_CACHE_MS = 15 * 60_000, RUTE_GRAD = 0.02;   // 0,02° ≈ 2 km
export const bilNøkkel = (id, pos) => id + '|' + Math.round(pos.lat / RUTE_GRAD) + '|' + Math.round(pos.lon / RUTE_GRAD);
export async function hentBilSteder(id, pos, { hent = hentOverpassGruppe, nå = Date.now() } = {}) {
  const b = BIL_BEHOV.find(x => x.id === id);
  if (!b || !pos) return { status: 'feil', steder: [], radiusM: 0 };
  const k = bilNøkkel(id, pos), c = _cache.get(k);
  if (c && nå - c.t < BIL_CACHE_MS) return c;
  let steder = [], radiusM = RADIUS_STIGE_M[RADIUS_STIGE_M.length - 1];
  try {
    for (const r of RADIUS_STIGE_M) {
      steder = (await hent(pos.lat, pos.lon, b.kat.join(','), r, { kunNavngitte: !b.navnløse })) || []; radiusM = r;
      if (steder.length) break;
    }
  } catch (e) { return { status: 'feil', steder: [], radiusM, grunn: feilGrunn(e), t: nå }; }
  const v = { status: 'ok', steder, radiusM, t: nå, pos: { lat: pos.lat, lon: pos.lon } };
  _cache.set(k, v);
  return v;
}
export function _tømBilCache() { _cache.clear(); }
