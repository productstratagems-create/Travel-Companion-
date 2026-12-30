/* MÅLING av stoppestedsregisteret (NSR) for hele Norge — v1.218.793, oppfølging av docs/stoppested-standarder.md §9.
 *   node scripts/maal-stoppested-norge.mjs [ut-mappe]
 * Måler hva Entur faktisk har UTFYLT: stoppestedstype, leskur/utstyr, byttevekting, tilgjengelighet, innganger, keyValues, og hvilke felt som finnes i det hele tatt —
 * totalt og per fylke (storby, småby og bygd, ikke bare Oslo). Trinn A: enum-listene fra OpenAPI. B: alle StopPlace via REST-lista (GraphQL er stengt for oss),
 * sekvensielt og høflig. C: ren oppsummering. D: CORS. Svarformen er ikke sett herfra: oppsummeringen er TOLERANT og råprøven lagres.
 * Kjøres i GitHub Actions — sandkassen når ikke Entur. «Mangler» er aldri 0. Ingen brukerflate leser dette. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ORIGIN as APP_ORIGIN } from '../src/origin.js';

const KLIENT = 'productstratagems-travel-companion';
const REST = 'https://api.entur.io/stop-places/v1/read';
const OPENAPI = 'https://developer.entur.no/apis/stop-place-v1-read/latest/openapi.json';
const ORIGIN = new URL(APP_ORIGIN).origin;
export const LITE_UTVALG = 30;      // færre StopPlace i en gruppe: ingen prosent
export const MAKS_KALL = 400;       // hard grense mot løpsk paginering
export const TAKT_MS = 1000;        // høflig: ett kall i sekundet, aldri samtidig

const val = x => (x && typeof x === 'object' && 'value' in x ? x.value : x);
const liste = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
/** Alle verdier under en nøkkel, hvor som helst i treet. Ren. */
export function finnAlle(obj, nøkkel, ut = []) {
  if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) { if (k === nøkkel) ut.push(v); finnAlle(v, nøkkel, ut); }
  return ut;
}
/** StopPlace-liste ut av et svar (array, {stopPlace:[…]}, eller NeTEx-JSON). null når formen ikke kjennes igjen. Ren. */
export function stoppestederFraSvar(j) {
  if (Array.isArray(j)) return j;
  if (j && typeof j === 'object') {
    for (const k of ['stopPlaces', 'stopPlace', 'StopPlace', 'content', 'items', 'data']) { const v = j[k]; if (Array.isArray(v)) return v; if (v && Array.isArray(v.stopPlace)) return v.stopPlace; }
    if (j.id && (j.quays || j.stopPlaceType)) return [j];
  }
  return null;
}
/** Quays, uansett om de ligger som liste eller som NeTEx `quayRefOrQuay` (der hver kan være pakket i `Quay`). Ren. */
export function quaysAv(sp) {
  const q = sp && sp.quays;
  const rå = Array.isArray(q) ? q : (q && q.quayRefOrQuay) ? liste(q.quayRefOrQuay) : [];
  return rå.map(w => (w && w.Quay) || w).filter(x => x && typeof x === 'object');
}
const kode = x => { const v = val(x); return v != null && String(v).trim() !== '' ? String(v) : null; };
const teller = () => new Map();
const øk = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
const obj = m => Object.fromEntries([...m.entries()].sort((a, b) => b[1] - a[1]));
export const andel = (med, av) => (av > 0 ? +(med / av).toFixed(3) : null);
export function persentil(tall, p) { const a = tall.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] : null; }

/** Oppsummering av én gruppe StopPlace. «mangler» (null) når nevneren er 0 eller utvalget er lite — aldri 0. Ren. */
export function oppsummer(sps) {
  const n = sps.length, lite = n < LITE_UTVALG;
  const typer = teller(), modi = teller(), vekt = teller(), felt = teller(), qfelt = teller(), utstyr = teller(), tilg = teller(), kv = teller();
  let multiBarn = 0, multiForelder = 0, qAntall = 0, qKode = 0, qPriv = 0, qBesk = 0, qUtstyr = 0, qLeskur = 0, inng = 0, tilgangsrom = 0, lenker = 0, polygon = 0, soner = 0;
  const qPer = [];
  for (const sp of sps) {
    øk(typer, kode(sp.stopPlaceType) || 'mangler'); øk(modi, kode(sp.transportMode) || 'mangler');
    if (kode(sp.weighting)) øk(vekt, kode(sp.weighting)); else øk(vekt, 'mangler');
    Object.keys(sp).forEach(k => øk(felt, k));
    if (sp.parentSiteRef || sp.parentStopPlace || sp.parent) multiBarn++;
    if (finnAlle(sp, 'adjacentSites').length) multiForelder++;
    inng += finnAlle(sp, 'entrances').reduce((s, x) => s + liste(x).length, 0);
    tilgangsrom += finnAlle(sp, 'accessSpaces').reduce((s, x) => s + liste(x).length, 0);
    lenker += ['pathLinks', 'sitePathLinks', 'navigationPaths'].reduce((s, k) => s + finnAlle(sp, k).reduce((t, x) => t + liste(x).length, 0), 0);
    if (finnAlle(sp, 'polygon').length) polygon++;
    if (finnAlle(sp, 'tariffZones').length) soner++;
    liste(sp.keyValues).forEach(e => { const k = e && (val(e.key) ?? Object.keys(e)[0]); if (k != null) øk(kv, String(k)); });
    const qs = quaysAv(sp); qPer.push(qs.length);
    for (const q of qs) {
      qAntall++; Object.keys(q).forEach(k => øk(qfelt, k));
      if (kode(q.publicCode)) qKode++; if (kode(q.privateCode)) qPriv++; if (kode(q.description)) qBesk++;
      const typerHer = new Set();
      finnAlle(q, 'placeEquipments').forEach(pe => { const rå = JSON.stringify(pe) || ''; (rå.match(/"([A-Za-z]*Equipment)"/g) || []).forEach(m => typerHer.add(m.replace(/"/g, ''))); });
      if (typerHer.size) qUtstyr++;
      typerHer.forEach(t => øk(utstyr, t));
      if (typerHer.has('ShelterEquipment')) qLeskur++;
      ['stepFreeAccess', 'wheelchairAccess'].forEach(f => finnAlle(q, f).forEach(v => øk(tilg, f + '=' + val(v))));
    }
    ['stepFreeAccess', 'wheelchairAccess'].forEach(f => finnAlle(sp.accessibilityAssessment, f).forEach(v => øk(tilg, 'stoppested.' + f + '=' + val(v))));
  }
  const prosent = (med, av) => (lite ? null : andel(med, av));
  return {
    antallStopPlace: n, liteUtvalg: lite,
    stopPlaceType: obj(typer), transportMode: obj(modi), weighting: obj(vekt),
    andelMedForelder: prosent(multiBarn, n), andelMedNabosteder: prosent(multiForelder, n),
    quays: { antall: qAntall, perStoppP50: persentil(qPer, 50), perStoppP95: persentil(qPer, 95),
      medPublicCode: prosent(qKode, qAntall), medPrivateCode: prosent(qPriv, qAntall), medBeskrivelse: prosent(qBesk, qAntall),
      medUtstyr: prosent(qUtstyr, qAntall), medLeskur: prosent(qLeskur, qAntall) },
    utstyrstyper: obj(utstyr), tilgjengelighet: obj(tilg),
    innganger: inng, tilgangsrom, gangforbindelser: lenker, andelMedPolygon: prosent(polygon, n), andelMedTariffsoner: prosent(soner, n),
    keyValuesNøkler: obj(kv), feltStopPlace: obj(felt), feltQuay: obj(qfelt),
  };
}
/** Alle enum-lister i et OpenAPI-dokument: { «sti» : [verdier] }. Ren. */
export function enumerasjoner(api) {
  const ut = {};
  (function gå(o, sti) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.enum) && o.enum.length) ut[sti] = o.enum;
    for (const [k, v] of Object.entries(o)) if (k !== 'enum') gå(v, sti ? sti + '.' + k : k);
  })(api && (api.components || api), '');
  return ut;
}
/** Fylkes-/gruppenavn for et StopPlace når vi ikke blar fylke for fylke. «ukjent» er et eget svar, ikke en gjetning. Ren. */
export function fylkeAv(sp) {
  const c = finnAlle(sp, 'topographicPlaceView').concat(finnAlle(sp, 'topographicPlace'));
  for (const t of c) { const f = finnAlle(t, 'county').concat(finnAlle(t, 'parentTopographicPlaceView')); if (f.length) { const v = val(f[0] && (f[0].name ?? f[0])); if (typeof v === 'string') return v; } }
  return 'ukjent';
}

/** Ett kall med takt og gjentak ved 429. fetch/sov injiseres. Ren nok til test. */
export async function kall(f, url, { sov = ms => new Promise(r => setTimeout(r, ms)), gjentak = 3, headers = {} } = {}) {
  for (let i = 0; i <= gjentak; i++) {
    const r = await f(url, { headers: { Accept: 'application/json', 'ET-Client-Name': KLIENT, ...headers } });
    if (r.status === 429 && i < gjentak) { await sov(10_000); continue; }
    return r;
  }
}
/** Blar alle sider (page 0-basert) til en side har færre enn `side` rader. Sekvensiell; hard grense. Ren nok til test. */
export async function bla(f, grunnUrl, { side = 500, sov = ms => new Promise(r => setTimeout(r, ms)), maks = MAKS_KALL, tilKall = kall, rå = null } = {}) {
  const alle = []; let kallTall = 0, tolket = true;
  for (let p = 0; p < maks; p++) {
    const r = await tilKall(f, grunnUrl + (grunnUrl.includes('?') ? '&' : '?') + 'count=' + side + '&page=' + p, { sov });
    kallTall++;
    if (!r.ok) return { stoppesteder: alle, kall: kallTall, feil: 'HTTP ' + r.status, tolket };
    const j = await r.json().catch(() => null);
    if (p === 0 && rå) rå(j);
    const rader = stoppestederFraSvar(j);
    if (!rader) { tolket = false; return { stoppesteder: alle, kall: kallTall, feil: 'ikke tolket', tolket }; }
    alle.push(...rader);
    if (rader.length < side) break;
    await sov(TAKT_MS);
  }
  return { stoppesteder: alle, kall: kallTall, feil: null, tolket };
}

export async function kjør(f = (...a) => fetch(...a), ut = null) {
  const res = { tid: new Date().toISOString(), origin: ORIGIN };
  try { const r = await f(OPENAPI); res.enumer = r.ok ? enumerasjoner(await r.json()) : 'HTTP ' + r.status; } catch (e) { res.enumer = 'feil: ' + String(e && e.message || e); }
  let prøve = null;
  const alt = await bla(f, REST + '/stop-places', { rå: j => { prøve = j; } });
  res.kall = alt.kall; res.feil = alt.feil; res.tolket = alt.tolket;
  const grupper = new Map();
  for (const sp of alt.stoppesteder) { const g = fylkeAv(sp); (grupper.get(g) || grupper.set(g, []).get(g)).push(sp); }
  res.landet = oppsummer(alt.stoppesteder);
  res.perFylke = Object.fromEntries([...grupper.entries()].map(([g, v]) => [g, oppsummer(v)]));
  // Nøkkeleksempler (Oslo): rå felt per kjent StopPlace, til å lese av hva registeret faktisk sier om steder vi kjenner.
  res.eksempler = {};
  for (const id of ['NSR:StopPlace:58366', 'NSR:StopPlace:4000', 'NSR:StopPlace:4004', 'NSR:StopPlace:59872']) {
    try { const r = await kall(f, REST + '/stop-places/' + id); const sp = r.ok ? stoppestederFraSvar(await r.json().catch(() => null)) : null; res.eksempler[id] = sp && sp[0] ? oppsummer([sp[0]]) : 'HTTP ' + r.status; } catch (e) { res.eksempler[id] = 'feil'; }
  }
  const cors = await f(REST + '/stop-places?count=1', { headers: { Origin: ORIGIN, 'ET-Client-Name': KLIENT } }).catch(() => null);
  res.cors = cors && cors.headers ? cors.headers.get('access-control-allow-origin') : null;
  if (ut) { fs.mkdirSync(ut, { recursive: true }); fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(res, null, 2)); fs.writeFileSync(ut + '/prove.json', JSON.stringify(prøve && (Array.isArray(prøve) ? prøve.slice(0, 3) : prøve), null, 2).slice(0, 200_000)); }
  return res;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) kjør(undefined, process.argv[2] || 'stoppested-probe').then(r => console.log(JSON.stringify(r, null, 2).slice(0, 60_000)));
