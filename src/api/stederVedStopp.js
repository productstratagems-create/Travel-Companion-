/**
 * STEDER VED ET STOPP (v1.218.576, revidert v1.218.579): butikker, kafeer, restauranter … innen gangavstand fra ET stopp (orientering: «kan jeg se skiltene?», og bruk: stedet kan være målet).
 * Overpass (OpenStreetMap); ingen nøkkel. Strenge grenser: radius (standard 250 m), tak per gruppe, ÉN henting per stopp og gruppesett, cachet i et døgn (feil i 60 s, så ny prøve).
 * v1.218.579 (rapportert «kunne ikke hente»): ÉN LITEN SPØRRING PER GRUPPE (maks 3 samtidig, så en tung gruppe ikke tar ned de andre), egen frist 25 s (ikke 10 s), reserveserver ved tidsavbrudd/429/5xx/nettverk,
 * bare navngitte steder, og ÅRSAKEN sies (`grunn`). Feiler noen grupper, vises de som lyktes (`delvis`). Svaret er `ok` / `tom` / `feil` — feil er ikke tom (AGENTS.md: si hva du ikke vet).
 * IKKE verifisert mot ekte Overpass fra sandkassen; spørringssyntaksen er den samme som appen bruker i dag (`api/places.js`).
 */
import { byggOverpassQL, parseOverpassElements } from './places.js';
import { kategorierFor, gruppeAv } from '../stedsgrupper.js';
import { storage } from '../storage.js';
import config from '../config.js';
import { haver } from '../geo.js';
import { hentOpplevelser } from './opplevelserKilder.js';
import { stoppNøkkel } from '../opplevelserVedMål.js';

export const STEDER_RADIUS_M = 250;
export const STEDER_MAKS = 40;
export const STEDER_CACHE_MS = 24 * 3600000;
export const STEDER_FEIL_MS = 60000;
export const STEDER_FRIST_MS = 25000;
export const STEDER_SAMTIDIG = 3;
export const OVERPASS_SERVERE = Object.freeze(['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']);
const _cache = new Map();
export const STEDER_LAGRE_NØKKEL = 't.stederCache', STEDER_LAGRE_MAKS = 30;
const _lagLeser = () => { try { return JSON.parse(storage.get(STEDER_LAGRE_NØKKEL) || '{}') || {}; } catch { return {}; } };
/** Svar som ikke er feil/delvis huskes også i `storage` (24 t, maks 30), så en omlasting ikke henter alt på nytt (v1.218.708). */
function _lagre(k, v) {
  if (v.status === 'feil' || v.delvis) return;
  try {
    const o = _lagLeser(); o[k] = v;
    const ks = Object.keys(o).sort((a, b) => o[b].t - o[a].t).slice(0, STEDER_LAGRE_MAKS);
    storage.set(STEDER_LAGRE_NØKKEL, JSON.stringify(Object.fromEntries(ks.map(x => [x, o[x]]))));
  } catch { /* fullt lager: minnecachen holder */ }
}
/** FELLES KØ (v1.218.708): all Overpass-trafikk i appen går etter hverandre, minst `avstandMs` mellom start. 12 spørringer i en byge ga HTTP 429 («for mange forespørsler»). */
export const kø = { avstandMs: 1000, vent: ms => new Promise(r => setTimeout(r, ms)), _hale: Promise.resolve(), _sist: 0 };
export function ikøet(fn) {
  const kjør = async () => { const d = kø.avstandMs - (Date.now() - kø._sist); if (d > 0) await kø.vent(d); kø._sist = Date.now(); return fn(); };
  const p = kø._hale.then(kjør, kjør);
  kø._hale = p.catch(() => {});
  return p;
}

export const stederNøkkel = (stopp, ider) => (stopp && stopp.id ? stopp.id : '') + '|' + [...(ider || [])].sort().join(',');
/** Siste kjente svar (eller null) uten å hente. Feil og delvise svar prøves igjen etter STEDER_FEIL_MS. */
export function stederCache(stopp, ider, nå = Date.now()) {
  const k = stederNøkkel(stopp, ider);
  let v = _cache.get(k);
  if (!v) { const l = _lagLeser()[k]; if (l && Number.isFinite(l.t)) { _cache.set(k, l); v = l; } }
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
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status, retryAfter: Number(r.headers && r.headers.get && r.headers.get('Retry-After')) || null });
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
  return ikøet(async () => {
    for (const url of servere) {
      for (let forsøk = 0; forsøk < 2; forsøk++) {   // 429/503: vent (Retry-After, maks 10 s) og prøv SAMME server én gang til før reserveserveren (v1.218.708)
        try { return parseOverpassElements((await _post(url, ql, fetchFn)).elements, lat, lon, { reserveNavn: !kunNavngitte }); }
        catch (e) {
          siste = e;
          if (forsøk === 0 && e && (e.status === 429 || e.status === 503)) { await kø.vent(Math.min(10000, Math.max(1500, (e.retryAfter || 0) * 1000))); continue; }
          break;
        }
      }
      if (!erForbigående(siste)) break;
    }
    throw siste;
  });
}
/** GEOAPIFY SOM HOVEDKILDE (v1.218.709): den offentlige Overpass-serveren svarte 429 selv med kø og retry. Geoapify bruker de samme kategoriene som stedsgruppene. Treffene får gruppens kategori (første av treffets kategorier gruppen kjenner, også underkategorier). Ren. */
export function geoapifySteder(features, lat, lon) {
  const ut = [];
  for (const f of features || []) {
    const p = f && f.properties; if (!p || !p.name) continue;
    const cats = p.categories || [];
    const amenity = cats.find(c => gruppeAv(c)) || cats.map(c => c.split('.').slice(0, 2).join('.')).find(c => gruppeAv(c));
    const la = p.lat ?? (f.geometry && f.geometry.coordinates[1]), lo = p.lon ?? (f.geometry && f.geometry.coordinates[0]);
    if (!amenity || !Number.isFinite(la) || !Number.isFinite(lo)) continue;
    ut.push({ name: p.name, amenity, lat: la, lon: lo, dist: Math.round(haver(lat, lon, la, lo)), osmId: (p.datasource && p.datasource.raw && p.datasource.raw.osm_id ? 'geo/' + p.datasource.raw.osm_id : null) });
  }
  return ut;
}
async function _geoapify(lat, lon, catStr, radius, nøkkel, fetchGeo) {
  const url = 'https://api.geoapify.com/v2/places?categories=' + encodeURIComponent(catStr) + '&filter=circle:' + lon.toFixed(6) + ',' + lat.toFixed(6) + ',' + radius
    + '&bias=proximity:' + lon.toFixed(6) + ',' + lat.toFixed(6) + '&limit=' + STEDER_MAKS + '&apiKey=' + nøkkel;
  const r = await fetchGeo(url, { signal: AbortSignal.timeout(STEDER_FRIST_MS) });
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  return geoapifySteder((await r.json()).features, lat, lon);
}
/** Standardhenteren (v1.218.709): Geoapify når nøkkel finnes, ved feil Overpass (kø + retry). Begge feil → Geoapify-årsaken. Et gyldig tomt Geoapify-svar er «ingen», ikke grunn til reserve. */
export async function hentGruppeMedKilder(lat, lon, catStr, radius, { nøkkel = config.api.geoapifyKey, fetchGeo = (typeof fetch === 'function' ? fetch : null), overpass = hentOverpassGruppe } = {}) {
  if (!nøkkel) return overpass(lat, lon, catStr, radius);
  try { return await _geoapify(lat, lon, catStr, radius, nøkkel, fetchGeo); }
  catch (geoFeil) { try { return await overpass(lat, lon, catStr, radius); } catch { throw geoFeil; } }
}
/**
 * STEDENE FRA ✦-LØPET (v1.218.726). Bestilt: «ustabilt med stedene under kaffekoppen, gjenbruker vi stedene under diamanten». ✦ (`hentOpplevelser`) har mat (Mattilsynets smilefjes-data, lagret i appen)
 * og kultur (Wikidata o.l.), cachet per stopp i et døgn, hver kilde feiler for seg. Treffene som er mat eller kultur og innen `radius` blir ☕-stedene. Ren bortsett fra kallet.
 * Status: smilefjes `mangler`/`feil` → mat er IKKE hentet (sagt som `delvis`/`feil`, aldri «ingen mat»); wikidata `feil` → kultur ikke hentet.
 */
export function stederFraOpplevelser(res, ider, radius = STEDER_RADIUS_M, nå = Date.now()) {
  const ønsket = new Set(ider || []);
  if (!res || !res.status) return { status: 'feil', steder: [], t: nå, grunn: 'ukjent' };
  const manglerFor = { mat: res.status.smilefjes === 'feil' || res.status.smilefjes === 'mangler', kultur: res.status.wikidata === 'feil' };
  const utilgjengelig = [...ønsket].filter(g => manglerFor[g]);
  const sett = new Set(), steder = [];
  for (const u of (res.liste || []).slice().sort((a, b) => (a.luft || 0) - (b.luft || 0))) {
    if (!Number.isFinite(u.lat) || !Number.isFinite(u.lon) || !(u.luft <= radius)) continue;
    for (const g of u.hoved || []) {
      if (!ønsket.has(g) || manglerFor[g]) continue;
      const sid = (u.kilder && u.kilder[0] && u.kilder[0].sid) || null, k = g + '|' + (sid || u.navn + '|' + u.lat.toFixed(4)); if (sett.has(k)) continue; sett.add(k);
      steder.push({ name: u.navn, amenity: null, lat: u.lat, lon: u.lon, dist: Math.round(u.luft), osmId: sid, gruppe: g, ...(u.smilefjes ? { smilefjes: u.smilefjes } : {}) });
    }
  }
  steder.sort((a, b) => a.dist - b.dist); steder.length = Math.min(steder.length, STEDER_MAKS);
  const grunn = res.status.smilefjes === 'mangler' && manglerFor.mat && ønsket.has('mat') ? 'mangler data her' : 'ikke alle kilder svarte';
  if (utilgjengelig.length === ønsket.size) return { status: 'feil', steder: [], t: nå, grunn };
  return { status: steder.length ? 'ok' : 'tom', steder, t: nå, ...(utilgjengelig.length ? { delvis: true, grunn } : {}) };
}
/**
 * Henter (og cacher) stedene fra ✦-løpet. `hent(lat, lon, kategoristreng, radius)` (den gamle Geoapify/Overpass-veien, FOLDET SAMMEN v1.218.726: bare når den sendes inn, i tester) kalles ÉN gang per valgt gruppe.
 */
export async function hentStederVedStopp(stopp, ider, { radius = STEDER_RADIUS_M, hent = null, hentOpp = hentOpplevelser, nå = Date.now() } = {}) {
  if (!stopp || !Number.isFinite(stopp.lat) || !Number.isFinite(stopp.lon) || !(ider || []).length) return { status: 'tom', steder: [], t: nå };
  const k = stederNøkkel(stopp, ider), c = stederCache(stopp, ider, nå);
  if (c) return c;
  if (!hent) {
    let v;
    try { v = stederFraOpplevelser(await hentOpp({ id: stoppNøkkel(stopp), lat: stopp.lat, lon: stopp.lon, navn: stopp.name || stopp.navn || '' }, { nå }), ider, radius, nå); }
    catch (e) { v = { status: 'feil', steder: [], t: nå, grunn: feilGrunn(e) }; }
    _cache.set(k, v); _lagre(k, v);
    return v;
  }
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
  _cache.set(k, v); _lagre(k, v);
  return v;
}
export function _tømStederCache() { _cache.clear(); }
