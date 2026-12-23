/**
 * STEDER VED ET STOPP (v1.218.576, revidert v1.218.579): butikker, kafeer, restauranter … innen gangavstand fra ET stopp (orientering: «kan jeg se skiltene?», og bruk: stedet kan være målet).
 * Overpass (OpenStreetMap); ingen nøkkel. Strenge grenser: radius (standard 250 m), tak per gruppe, ÉN henting per stopp og gruppesett, cachet i et døgn (feil i 60 s, så ny prøve).
 * v1.218.579 (rapportert «kunne ikke hente»): ÉN LITEN SPØRRING PER GRUPPE (maks 3 samtidig, så en tung gruppe ikke tar ned de andre), egen frist 25 s (ikke 10 s), reserveserver ved tidsavbrudd/429/5xx/nettverk,
 * bare navngitte steder, og ÅRSAKEN sies (`grunn`). Feiler noen grupper, vises de som lyktes (`delvis`). Svaret er `ok` / `tom` / `feil` — feil er ikke tom (AGENTS.md: si hva du ikke vet).
 * IKKE verifisert mot ekte Overpass fra sandkassen; spørringssyntaksen er den samme som appen bruker i dag (`api/places.js`).
 */
import { byggOverpassQL, parseOverpassElements } from './places.js';
import { kategorierFor, gruppeAv } from '../stedsgrupper.js';

export const STEDER_RADIUS_M = 250;
export const STEDER_MAKS = 40;
export const STEDER_CACHE_MS = 24 * 3600000;
export const STEDER_FEIL_MS = 60000;
export const STEDER_FRIST_MS = 25000;
export const STEDER_SAMTIDIG = 3;
export const OVERPASS_SERVERE = Object.freeze(['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']);
const _cache = new Map();

export const stederNøkkel = (stopp, ider) => (stopp && stopp.id ? stopp.id : '') + '|' + [...(ider || [])].sort().join(',');
/** Siste kjente svar (eller null) uten å hente. Feil og delvise svar prøves igjen etter STEDER_FEIL_MS. */
export function stederCache(stopp, ider, nå = Date.now()) {
  const v = _cache.get(stederNøkkel(stopp, ider));
  if (!v) return null;
  return nå - v.t < (v.status === 'feil' || v.delvis ? STEDER_FEIL_MS : STEDER_CACHE_MS) ? v : null;
}
/** Treffene som markørdata: gruppe, dedupet på osmId/navn, nærmest først, tak. Ren. */
export function stederTilListe(rå, ider) {
  const ønsket = new Set(ider || []), sett = new Set(), ut = [];
  for (const p of (rå || []).slice().sort((a, b) => (a.dist || 0) - (b.dist || 0))) {
    const g = gruppeAv(p.amenity);
    if (!g || !ønsket.has(g) || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const k = p.osmId || (p.name + '|' + p.lat.toFixed(4));
    if (sett.has(k)) continue; sett.add(k);
    ut.push({ ...p, gruppe: g });
    if (ut.length >= STEDER_MAKS) break;
  }
  return ut;
}
/** Hvorfor en henting feilet, i ord brukeren kan lese. Ren. */
export function feilGrunn(e) {
  if (!e) return 'ukjent';
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return 'tidsavbrudd';
  if (e.status === 429) return 'for mange forespørsler';
  if (e.status >= 500) return 'serverfeil (HTTP ' + e.status + ')';
  if (e.status) return 'avvist (HTTP ' + e.status + ')';
  if (e instanceof TypeError) return 'nettverk';
  if (e instanceof SyntaxError) return 'ugyldig svar fra serveren';   // Overpass svarer 200 med HTML når den er overbelastet (v1.218.665)
  const n = Number(e.message);   // reservekilden kaster new Error(status)
  if (Number.isInteger(n) && n >= 400) return feilGrunn({ status: n });
  return 'ukjent';
}
/** Reserveserver prøves bare når feilen kan gå over (tidsavbrudd, 429, 5xx, nettverk) — ikke ved 4xx. */
export const erForbigående = e => !!e && (e.name === 'TimeoutError' || e.name === 'AbortError' || e.status === 429 || e.status >= 500 || (!e.status && (e instanceof TypeError || e instanceof SyntaxError)));

async function _post(url, ql, fetchFn) {
  const r = await fetchFn(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(ql), signal: AbortSignal.timeout(STEDER_FRIST_MS) });
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  const j = await r.json();   // ugyldig JSON kaster SyntaxError (forbigående → reserveserver)
  // Overpass sier fra i `remark` når spørringen ble avbrutt; uten elementer er det en feil, ikke «ingen steder» (v1.218.665).
  if (j && j.remark && /runtime error|timed out|out of memory/i.test(j.remark) && !(j.elements || []).length) throw Object.assign(new Error('overpass avbrutt'), { name: 'TimeoutError' });
  return j;
}
/** Standardhenteren: ÉN gruppe, hovedserver, så reserveserver ved forbigående feil. Gir parsede steder. */
export async function hentOverpassGruppe(lat, lon, catStr, radius, { fetchFn = (typeof fetch === 'function' ? fetch : null), servere = OVERPASS_SERVERE, kunNavngitte = true } = {}) {
  const ql = byggOverpassQL(lat, lon, catStr, radius, { timeout: 25, maks: STEDER_MAKS, kunNavngitte });
  if (!ql) return [];
  let siste;
  for (const url of servere) {
    try { return parseOverpassElements((await _post(url, ql, fetchFn)).elements, lat, lon, { reserveNavn: !kunNavngitte }); }
    catch (e) { siste = e; if (!erForbigående(e)) break; }
  }
  throw siste;
}
/** Henter (og cacher) stedene. `hent(lat, lon, kategoristreng, radius)` kalles ÉN gang per valgt gruppe og kan byttes i tester. */
export async function hentStederVedStopp(stopp, ider, { radius = STEDER_RADIUS_M, hent = hentOverpassGruppe, nå = Date.now() } = {}) {
  if (!stopp || !Number.isFinite(stopp.lat) || !Number.isFinite(stopp.lon) || !(ider || []).length) return { status: 'tom', steder: [], t: nå };
  const k = stederNøkkel(stopp, ider), c = stederCache(stopp, ider, nå);
  if (c) return c;
  const rå = [], feil = [];
  for (let i = 0; i < ider.length; i += STEDER_SAMTIDIG) {
    const bit = ider.slice(i, i + STEDER_SAMTIDIG);
    const svar = await Promise.allSettled(bit.map(id => hent(stopp.lat, stopp.lon, kategorierFor([id]), radius)));
    svar.forEach(s => (s.status === 'fulfilled' ? rå.push(...(s.value || [])) : feil.push(s.reason)));
  }
  const steder = stederTilListe(rå, ider), noeFeilet = feil.length > 0, alleFeilet = feil.length === ider.length;
  const v = alleFeilet || (noeFeilet && !steder.length)
    ? { status: 'feil', steder: [], t: nå, grunn: feilGrunn(feil[0]) }
    : { status: steder.length ? 'ok' : 'tom', steder, t: nå, ...(noeFeilet ? { delvis: true, grunn: feilGrunn(feil[0]) } : {}) };
  _cache.set(k, v);
  return v;
}
export function _tømStederCache() { _cache.clear(); }
