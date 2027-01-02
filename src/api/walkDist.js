/**
 * How long the walk to your stop actually is.
 *
 * `walkInfo()` has always estimated it as crow-flight × 1.3 — a detour
 * multiplier standing in for streets, crossings and the fact that you cannot
 * walk through buildings. That number decides when the app tells you to leave
 * the house, so it is one of the few estimates in here that people plan by.
 *
 * Meanwhile the app already fetches the REAL walking route for the same two
 * points (walk.js draws it on the walk map) and throws the length away,
 * reading only the shape. This keeps the length.
 *
 * Measured from the line's own vertices with `measurePath`, not from the
 * router's summary field: the app has two routers, and "the length of the
 * line we drew" is one rule that holds for both — and is the same length the
 * reader can see on the map.
 *
 * The crow-flight distance is passed IN rather than computed here. `haver`
 * lives in geo.js, geo.js is what reads this module, and a cycle between the
 * two is not worth a one-line convenience.
 */
import { storage } from '../storage.js';
import { metresBetween } from '../haversine.js';
import { measurePath } from '../ui/path.js';
import { nærmestIProfil } from '../gangStigning.js';

/* `2` fra v1.207.0. Avstandene under den gamle nøkkelen er målt langs
 * ruter der Valhalla var bedt om å UNNGÅ gangveier (se `WALK_COSTING`), og
 * de styrte «N min gange» og hva som ble strøket. De leses ikke igjen; den
 * gamle nøkkelen slettes fortsatt med profilen (`ALL_KEYS`). */
/* `3` fra v1.218.847: de gamle er målt langs korteste vei (jordsti, bilvei), ikke gangveien ruta følger nå. */
const KEY = 't.walkDist3';
const MAX_ENTRIES = 24;

/**
 * A key that survives GPS jitter.
 *
 * Four decimals is about 11 m. Finer and a phone standing still would miss
 * its own cached entry every few seconds and re-fetch for ever; coarser and
 * two genuinely different doorways would share an answer.
 */
export function walkKey(from, to) {
  const r = (n) => Number(n).toFixed(4);
  return r(from.lat) + ',' + r(from.lon) + '>' + r(to.lat) + ',' + r(to.lon);
}

function load() {
  try {
    const raw = storage.get(KEY);
    const o = raw ? JSON.parse(raw) : null;
    return o && typeof o === 'object' ? o : {};
  } catch { return {}; }
}

/**
 * Is this length believable?
 *
 * A walking route cannot be shorter than the straight line between its ends,
 * and one more than three times that is a router that has snapped an end onto
 * the wrong side of a fjord or routed you round a closed park. Either way the
 * estimate is the better answer — and this is the guard that keeps a bad
 * route from quietly moving when the app says to leave.
 */
export function plausible(metres, crowMetres) {
  if (!(metres > 0) || !(crowMetres > 0)) return false;
  return metres >= crowMetres * 0.95 && metres <= crowMetres * 3;
}

/** The measured length for this pair, or null when there is none to trust. */
export function getWalkDist(from, to, crowMetres) {
  if (!from || !to) return null;
  const alle = load();
  const hit = alle[walkKey(from, to)];
  if (typeof hit === 'number') return plausible(hit, crowMetres) ? hit : null;
  return nærMåling(alle, from, to, crowMetres);
}

/** Hvor langt du kan ha flyttet deg før en måling ikke gjelder lenger. */
export const MÅLING_NÆR_M = 100;
/**
 * MÅLINGEN FØLGER DEG NOEN SKRITT (v1.218.194). Nøkkelen er posisjonen
 * avrundet til ~10 m, så en gangrute målt for ti skritt siden ble ikke
 * funnet, og et tilbud ble stående som «ca.» selv om ruta var hentet. En
 * måling til SAMME stopp fra et punkt innen MÅLING_NÆR_M brukes, skalert med
 * luftlinja nå mot da — omveiene er de samme. Ren gitt lagret.
 */
export function nærMåling(alle, from, to, crowMetres) {
  const tk = (n) => Number(n).toFixed(4);
  const målNøkkel = '>' + tk(to.lat) + ',' + tk(to.lon);
  let best = null;
  for (const [k, m] of Object.entries(alle || {})) {
    if (typeof m !== 'number' || !k.endsWith(målNøkkel)) continue;
    const [la, lo] = k.slice(0, k.indexOf('>')).split(',').map(Number);
    const flytt = _m(la, lo, from.lat, from.lon);
    if (flytt > MÅLING_NÆR_M || (best && flytt >= best.flytt)) continue;
    const crowDa = _m(la, lo, to.lat, to.lon);
    if (!(crowDa > 0)) continue;
    best = { flytt, m: m * (crowMetres / crowDa) };
  }
  return best && plausible(best.m, crowMetres) ? best.m : null;
}
function _m(a1, o1, a2, o2) { return metresBetween({ lat: a1, lon: o1 }, { lat: a2, lon: o2 }); }

/**
 * Remember the length of a route someone just drew.
 *
 * Kept in storage rather than in memory so the honest number is there on the
 * first render of the next morning, not after the map has loaded again.
 */
export function saveWalkDist(from, to, latlngs, crowMetres) {
  if (!from || !to || !Array.isArray(latlngs) || latlngs.length < 2) return null;
  const m = measurePath(latlngs);
  const metres = m && m.total;
  if (!plausible(metres, crowMetres)) return null;
  const all = load();
  all[walkKey(from, to)] = Math.round(metres);
  // Oldest out first. A commuter has a handful of pairs; a wanderer should not
  // grow this without bound.
  const keys = Object.keys(all);
  if (keys.length > MAX_ENTRIES) keys.slice(0, keys.length - MAX_ENTRIES).forEach(k => delete all[k]);
  try { storage.set(KEY, JSON.stringify(all)); } catch { /* full or blocked */ }
  return Math.round(metres);
}

/* BAKKENE (v1.218.846): profilene fra `gangStigning.js`, ved siden av lengdene. Lengden i meter røres aldri. Nyeste sist. */
const STIGNING_KEY = 't.gangStigning2', PROFILER_MAKS = 8;
/** Målet er «samme stopp» innenfor dette: tavla regner til stoppestedet, kartet til plattformen. */
const SAMME_MÅL_M = 60;
/** En vei er kjent når hvert punkt ligger så nær en profil vi har. */
const SAMME_VEI_M = 30;
let _profilRå = null, _profiler = [];
function profiler() {
  const rå = storage.get(STIGNING_KEY) || null;
  if (rå !== _profilRå) {   // leses på hver rad i tavla; tolkes bare når den er endret
    _profilRå = rå;
    try { const a = rå ? JSON.parse(rå) : []; _profiler = Array.isArray(a) ? a.filter(x => x && Array.isArray(x.p) && x.p.length) : []; } catch { _profiler = []; }
  }
  return _profiler;
}
const tilMål = stopp => profiler().filter(x => metresBetween(x, stopp) <= SAMME_MÅL_M);
/** Hva bakken legger til fra `from` til stoppet: {tillegg, opp} i meter, eller null når høydene ikke er kjent der du er. */
export function getStigning(from, to) {
  if (!from || !to) return null;
  let best = null;
  for (const x of tilMål(to)) { const n = nærmestIProfil(x.p, from); if (n.d <= MÅLING_NÆR_M && (!best || n.d < best.d)) best = n; }
  return best && { tillegg: best.tillegg, opp: best.opp };
}
/** Kjenner vi alt høydene langs hele denne veien til stoppet? */
export const dekkerProfil = (stopp, punkter) => tilMål(stopp).some(x => punkter.every(p => nærmestIProfil(x.p, { lat: p[0], lon: p[1] }).d <= SAMME_VEI_M));
export function saveStigning(stopp, profil) {
  const alle = [...profiler(), { lat: stopp.lat, lon: stopp.lon, p: profil }].slice(-PROFILER_MAKS);
  try { storage.set(STIGNING_KEY, JSON.stringify(alle)); } catch { /* fullt eller sperret */ }
}
