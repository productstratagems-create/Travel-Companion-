/**
 * STOPP ↔ TRANSPORTMIDDEL: ÉN OBJEKTIV SANNHET (v1.218.580). Rapportert (Olasrudveien, kun bussstopp, vist med T-bane-glyf og «3 · nå»): en avgang kan ikke «tilhøre» et stopp bare fordi den
 * ble hentet mens det stoppet var ankeret. Reglene, uavhengig av sted:
 *  1. En avgang hører til stoppet dens EGET `quay.stopPlace.id` sier (Enturs fakta). Er det stoppet ikke blant dem kartet kjenner, hører den ikke til noe av dem (aldri hengt på ankeret «for sikkerhets skyld»).
 *  2. Mangler avgangen egen stoppid, gjelder `_fra` (nabostoppet den ble hentet for), og først deretter ankeret — merket `kilde: 'anker'` (uverifisert).
 *  3. Et stopps transportmiddelsett er modiene til avgangene som faktisk går FRA det (pluss Enturs `StopPlace.transportMode` der den er kjent) — aldri fra naboer eller linjer som passerer.
 * Ren: ingen DOM, intet nett.
 */
import { normMode } from './api/stopCats.js';
import { metresBetween } from './haversine.js';

/** Enturs eget svar på «hvilket stopp er dette kallet fra», eller null. */
export const kallStoppId = call => (call && call.quay && call.quay.stopPlace && call.quay.stopPlace.id) || null;
/** Foreldrestoppet (flerstopps-stopp som «Mortensrud» = T-bane + buss), når spørringen ber om det. */
export const kallForeldreId = call => (call && call.quay && call.quay.stopPlace && call.quay.stopPlace.parent && call.quay.stopPlace.parent.id) || null;
/** Barnestoppets posisjon (kallets egen), eller null. */
function _kallPos(call) {
  const q = call && call.quay, sp = q && q.stopPlace;
  const lat = sp && Number.isFinite(sp.latitude) ? sp.latitude : (q && q.latitude), lon = sp && Number.isFinite(sp.longitude) ? sp.longitude : (q && q.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}
/** Så nær må barnestoppet ligge foreldrestoppets posisjon når Entur ikke oppgir forelder (flerstopps-stopp har barn på samme sted). */
export const BARN_MAKS_M = 250;

/**
 * Stoppet en avgang hører til blant de kjente (`kjente`: Map id → {id, lat, lon}, eller Set med id-er), eller null (hører til et stopp kartet ikke viser).
 * Enturs flerstopps-stopp («Mortensrud» = T-bane-stopp 5687 + bussstopp 5690) har barn med egen id, så kallets id er ofte BARNET:
 *  1. kallets stopp-id, eller foreldre-id (`parent{id}`) — nøyaktig treff mot et kjent stopp;
 *  2. ellers nærmeste kjente stopp innen BARN_MAKS_M fra kallets egen posisjon (barn ligger ved foreldrestoppet), aldri et fjernere;
 *  3. har kallet egen stoppid/posisjon men det ikke passer noe kjent stopp: ingen (aldri hengt på ankeret);
 *  4. uten egen stoppinfo: `_fra`, og som siste utvei ankeret — merket `kilde: 'anker'` (uverifisert).
 * @returns {{id:string, kilde:'kall'|'posisjon'|'fra'|'anker'}|null}
 */
export function stoppForKall(call, kjente, ankerId = null) {
  const har = id => !!id && (kjente instanceof Set || kjente instanceof Map ? kjente.has(id) : false);
  const eget = kallStoppId(call), forelder = kallForeldreId(call);
  if (har(eget)) return { id: eget, kilde: 'kall' };
  if (har(forelder)) return { id: forelder, kilde: 'kall' };
  const pos = _kallPos(call);
  if (kjente instanceof Map && pos) {
    let best = null, bd = Infinity;
    for (const s of kjente.values()) { if (!s || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue; const d = metresBetween(pos, s); if (d < bd) { bd = d; best = s; } }
    if (best && bd <= BARN_MAKS_M) return { id: best.id, kilde: 'posisjon' };
  }
  if (eget || forelder || pos) return null;   // 3: kallet vet hvor det går fra, og det er ikke blant stoppene vi viser
  const fra = call && call._fra && call._fra.id;
  if (fra) return har(fra) ? { id: fra, kilde: 'fra' } : null;
  return ankerId && har(ankerId) ? { id: ankerId, kilde: 'anker' } : null;
}

/**
 * RADER FRA ET ANNET STOPP FÅR `_fra` (v1.218.581): «fra Mortensrud T · 7 min å gå». Rader uten `_fra` hører til ankeret i lista, så en T3 fra Mortensrud sto som «gå om 2 min» ved Olasrudveien.
 * For hver avgang uten `_fra`: er eieren (`stoppForKall`) et ANNET kjent stopp enn ankeret, settes `_fra` med gangtid (`gangTil(stopp)` → {mins, målt}). Anker-rader og rader uten kjent eier røres ikke;
 * rader som alt har `_fra` røres ikke (idempotent, samme form som `naboRaderFra`). Muterer kallene (som nabohenteren). Gir antallet merkede. Ren bortsett fra mutasjonen.
 * @param kjente Map id → {id, name, lat, lon}
 */
export function merkFraAndreStopp(dirs, kjente, ankerId, gangTil = () => null) {
  let n = 0;
  for (const d of dirs || []) for (const c of (d && d.calls) || []) {
    const call = c && c.call;
    if (!call || call._fra) continue;
    const hit = stoppForKall(call, kjente, ankerId);
    if (!hit || hit.kilde === 'anker' || hit.id === ankerId) continue;
    const s = kjente.get(hit.id);
    if (!s) continue;
    const g = gangTil(s), o = g && typeof g === 'object';
    call._fra = { id: s.id, name: s.name, lat: s.lat, lon: s.lon, gangMin: o ? g.mins : g, målt: o ? g.målt !== false : true };
    n++;
  }
  return n;
}

/** Transportmiddelsettet til et stopp: modiene til radene som går fra det, pluss Enturs `transportMode` hvis kjent. Ren. */
export function modiVedStopp(modiFraRader, stopPlaceModes = []) {
  return new Set([...(modiFraRader || []), ...(stopPlaceModes || [])].map(m => normMode(m)).filter(Boolean));
}
