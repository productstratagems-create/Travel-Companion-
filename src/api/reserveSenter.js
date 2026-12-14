/**
 * RESERVESENTRUM FRA GEOKODEREN (v1.218.517): «mot sentrum» fantes bare i 18 byer (`SENTRA`). Utenfor dem spør vi geokoderen etter stedet du står i (kommunen fra `hentHerInfo`)
 * og bruker treffets koordinat som sentrum — men bare når det passer: navnet må stemme med kommunen og punktet ligge innen RESERVE_MAKS_KM fra deg. Ellers: ingen reserve.
 * KAN IKKE PRØVES HERFRA (sandkassen når ikke geokoderen): bygget som probe — feil, ingen treff eller uventet form gir `null`, aldri en gjetning. Resultatet huskes per 0,01°.
 */
import { geoJson, GEO } from './kommuner.js';
import { kmTo, RESERVE_MAKS_KM } from './centre.js';

const norm = s => String(s || '').trim().toLowerCase();
const _cache = new Map(), _spurt = new Set();
export const nøkkel = p => (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? p.lat.toFixed(2) + ',' + p.lon.toFixed(2) : null);

/**
 * Godtar et geokoder-treff som sentrum? Navnet (locality/name) må være kommunen (eller begynne med den), og punktet ligge innen RESERVE_MAKS_KM fra `pos`. Ren.
 * @returns {{ by:string, lat:number, lon:number }|null}
 */
export function godtaReserve(pos, feature, kommune) {
  const c = feature && feature.geometry && feature.geometry.coordinates, p = (feature && feature.properties) || {};
  if (!Array.isArray(c) || !Number.isFinite(c[1]) || !Number.isFinite(c[0]) || !kommune) return null;
  const navn = p.name || p.locality || '';
  if (!(norm(navn) === norm(kommune) || norm(navn).startsWith(norm(kommune) + ' ') || norm(p.locality) === norm(kommune))) return null;
  const pt = { lat: c[1], lon: c[0] }, d = kmTo(pos, pt);
  return d != null && d <= RESERVE_MAKS_KM ? { by: String(kommune), lat: pt.lat, lon: pt.lon } : null;
}
/** Husket reservesentrum for stedet (synkront), eller null. */
export const reserveFor = pos => { const k = nøkkel(pos); return k ? _cache.get(k) || null : null; };
/** Hent reservesentrum én gang per sted; `ved` kalles når noe nytt kom. `hent` kan injiseres (tester). */
export function sikreReserve(pos, kommune, ved, hent = url => geoJson(url)) {
  const k = nøkkel(pos);
  if (!k || !kommune || _cache.has(k) || _spurt.has(k)) return Promise.resolve(null);
  _spurt.add(k);
  return Promise.resolve().then(() => hent(GEO + '/search?text=' + encodeURIComponent(kommune) + '&layers=locality&size=1'))
    .then(j => { const r = godtaReserve(pos, j && j.features && j.features[0], kommune); if (r) { _cache.set(k, r); if (ved) ved(); } return r; })
    .catch(() => null);
}
export function _nullstillReserve() { _cache.clear(); _spurt.clear(); }
