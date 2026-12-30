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
export const MAKS_KALL = 400;       // hard grense mot løpsk paginering (nås den uten slutt, er det en FEIL)
export const SIDE = 1000;           // Enturs /stop-places: `count` støttes opp til 1000; paginering er `skip` + `count` (ikke `page`)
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
    if (j.id) return [j];   // også overordnede steder (uten quays/stopPlaceType)
  }
  return null;
}
/** Quays, uansett om de ligger som liste eller som NeTEx `quayRefOrQuay` (der hver kan være pakket i `Quay`). Ren. */
export function quaysAv(sp) {
  const q = sp && sp.quays;
  const rå = Array.isArray(q) ? q : (q && q.quayRefOrQuay) ? liste(q.quayRefOrQuay) : [];
  return rå.map(w => (w && w.Quay) || w).filter(x => x && typeof x === 'object');
}
/** Utstyr på en Quay, uansett form: objekter med `type: '…Equipment'` (Enturs JSON) ELLER med nøkkelen `…Equipment` (NeTEx-lignende). `installedEquipment…` er pakken rundt, ikke en type. Ren. */
export function utstyrIn(pe, ut = []) {
  if (Array.isArray(pe)) { pe.forEach(x => utstyrIn(x, ut)); return ut; }
  if (pe && typeof pe === 'object') {
    if (typeof pe.type === 'string' && /Equipment$/.test(pe.type)) ut.push({ type: pe.type, o: pe });
    for (const [k, v] of Object.entries(pe)) {
      if (/Equipment$/.test(k) && !/^installedEquipment/i.test(k)) liste(v).forEach(x => ut.push({ type: k, o: x && typeof x === 'object' ? x : {} }));
      utstyrIn(v, ut);
    }
  }
  return ut;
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
  let utenType = 0; const utenTypeEks = [], tagNavn = teller();
  const qPer = [], leskur = { lukket: 0, åpent: 0, ukjent: 0, medSeter: 0 };
  const SEKTORER = ['N', 'NØ', 'Ø', 'SØ', 'S', 'SV', 'V', 'NV'], kompass = { med: 0, ugyldig: 0, sek: Object.fromEntries(SEKTORER.map(x => [x, 0])) };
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
    // Enturs JSON har `keyList.keyValue[]` ({key, value}), ikke `keyValues`.
    liste(sp.keyList && sp.keyList.keyValue).concat(liste(sp.keyValues)).forEach(e => { const k = e && (val(e.key) ?? Object.keys(e)[0]); if (k != null) { øk(kv, String(k)); if (/^TAG-\d+-name$/.test(String(k)) && val(e.value) != null) øk(tagNavn, String(val(e.value)).slice(0, 80)); } });
    const qs = quaysAv(sp); qPer.push(qs.length);
    for (const q of qs) {
      qAntall++; Object.keys(q).forEach(k => øk(qfelt, k));
      if (kode(q.publicCode)) qKode++; if (kode(q.privateCode)) qPriv++; if (kode(q.description)) qBesk++;
      const typerHer = new Set();
      const funnet = finnAlle(q, 'placeEquipments').flatMap(pe => utstyrIn(pe));
      funnet.forEach(({ type }) => typerHer.add(type));
      new Set(funnet.filter(x => x.type === 'ShelterEquipment').map(x => x.o)).forEach(o => { const e = val(o.enclosed ?? (o.value && o.value.enclosed)); const sete = Number(val(o.seats ?? (o.value && o.value.seats))); if (e === true || e === 'true') leskur.lukket++; else if (e === false || e === 'false') leskur.åpent++; else leskur.ukjent++; if (sete > 0) leskur.medSeter++; });
      if (!funnet.length && finnAlle(q, 'placeEquipments').some(pe => (JSON.stringify(pe) || '').length > 4)) { utenType++; if (utenTypeEks.length < 3) utenTypeEks.push(JSON.stringify(finnAlle(q, 'placeEquipments')[0]).slice(0, 400)); }
      const kb = val(q.compassBearing); if (kb != null && kb !== '') { const g = Number(kb); if (Number.isFinite(g) && g >= 0 && g < 360) { kompass.med++; kompass.sek[SEKTORER[Math.floor(((g + 22.5) % 360) / 45)]]++; } else kompass.ugyldig++; }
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
    utstyrstyper: obj(utstyr), utstyrUtenKjentType: { antall: utenType, eksempler: utenTypeEks }, leskur, tagVerdier: Object.fromEntries(Object.entries(obj(tagNavn)).slice(0, 30)), tilgjengelighet: obj(tilg),
    kompass: { antallMed: kompass.med, ugyldig: kompass.ugyldig, andelAvQuays: prosent(kompass.med, qAntall), sektorer: kompass.sek },
    innganger: inng, tilgangsrom, gangforbindelser: lenker, andelMedPolygon: prosent(polygon, n), andelMedTariffsoner: prosent(soner, n),
    keyValuesNøkler: obj(kv), feltStopPlace: obj(felt), feltQuay: obj(qfelt),
  };
}
const pst = x => (x == null ? 'n/a' : Math.round(x * 100) + '%');
const topp = (o, n) => Object.entries(o || {}).slice(0, n).map(([k, v]) => k + ' ' + v).join(', ');
/** Ett oppsummer()-resultat som én linje. Ren. */
export function linje(o) {
  if (!o || typeof o !== 'object') return String(o);
  const t = o.tilgjengelighet || {}; const kjent = Object.entries(t).filter(([k]) => k.startsWith('stoppested.stepFreeAccess=') && !k.endsWith('UNKNOWN')).reduce((a, [, v]) => a + v, 0);
  return [o.antallStopPlace + ' stopp', 'quays ' + (o.quays && o.quays.antall), 'priv ' + pst(o.quays && o.quays.medPrivateCode), 'publ ' + pst(o.quays && o.quays.medPublicCode), 'utstyr ' + pst(o.quays && o.quays.medUtstyr), 'leskur ' + pst(o.quays && o.quays.medLeskur),
    'retning ' + pst(o.kompass && o.kompass.andelAvQuays), 'forelder ' + pst(o.andelMedForelder), 'trinnfri kjent ' + kjent, 'typer: ' + topp(o.stopPlaceType, 4), 'vekt: ' + topp(o.weighting, 3)].join(' · ');
}
/** Kompakt tekstutskrift av hele kjøringen: én linje per fylke/type/eksempel, landet i sin helhet uten de lange felt-listene. Hele utskriften holdes under `tak` tegn. Ren. */
export function kortSammendrag(r, tak = 40_000) {
  const { landet, perFylke, perType, eksempler, enumer, ...topp0 } = r;
  const L = landet ? { ...landet, feltStopPlace: undefined, feltQuay: undefined, keyValuesNøkler: Object.fromEntries(Object.entries(landet.keyValuesNøkler || {}).slice(0, 15)) } : null;
  const ut = ['## kjøring', JSON.stringify({ ...topp0, enumerasjonerAntall: enumer && typeof enumer === 'object' ? Object.keys(enumer).length : enumer }), '## landet', JSON.stringify(L, null, 1),
    '## per fylke', ...Object.entries(perFylke || {}).map(([k, v]) => k + ': ' + linje(v)),
    '## per type', ...Object.entries(perType || {}).map(([k, v]) => k + ': ' + (v && v.feil ? 'FEIL ' + v.feil + ' · ' : '') + linje(v)),
    '## eksempler', ...Object.entries(eksempler || {}).map(([k, v]) => k + ': ' + linje(v) + (v && v.barn ? ' · barn ' + (Array.isArray(v.barn) ? v.barn.map(b => b.id + ' ' + (b.type || '?')).join(', ') : v.barn) : ''))].join('\n');
  return ut.length <= tak ? ut : ut.slice(0, tak - 40) + '\n… avkortet ved ' + tak + ' tegn';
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
/** Fylkeskoder 2024 → navn. Alt annet er en utgått eller ukjent kode (eget svar, ikke gjetning). */
export const FYLKER = { '03': 'Oslo', 11: 'Rogaland', 15: 'Møre og Romsdal', 18: 'Nordland', 31: 'Østfold', 32: 'Akershus', 33: 'Buskerud', 34: 'Innlandet', 39: 'Vestfold', 40: 'Telemark', 42: 'Agder', 46: 'Vestland', 50: 'Trøndelag', 55: 'Troms', 56: 'Finnmark' };
export const fylkeNavn = kode => (kode === 'ukjent' ? 'ukjent kommune' : FYLKER[kode] || 'utgått/ukjent kode ' + kode);
/** Fylkeskode for et StopPlace: `topographicPlaceRef` er en KOMMUNE-referanse (`KVE:TopographicPlace:0301`); fylke = de to første sifrene i kommunenummeret. «ukjent» er et eget svar, ikke en gjetning. Ren. */
export function fylkeAv(sp) {
  const r = sp && sp.topographicPlaceRef; const ref = typeof r === 'string' ? r : r && (r.ref || r.id || (r.TopographicPlaceRef && r.TopographicPlaceRef.ref));
  const m = /TopographicPlace:(\d{4})\b/.exec(String(ref || ''));
  return m ? m[1].slice(0, 2) : 'ukjent';
}

/** Ett kall med takt og gjentak ved 429. fetch/sov injiseres. Ren nok til test. */
export async function kall(f, url, { sov = ms => new Promise(r => setTimeout(r, ms)), gjentak = 3, headers = {} } = {}) {
  for (let i = 0; i <= gjentak; i++) {
    const r = await f(url, { headers: { Accept: 'application/json', 'ET-Client-Name': KLIENT, ...headers } });
    if (r.status === 429 && i < gjentak) { await sov(10_000); continue; }
    return r;
  }
}
/** Blar alle sider med `skip` + `count` til en side har færre rader enn `side`. Sekvensiell; deduplisert på id. FEIL (ikke stille) når serveren gir samme side igjen eller grensen nås. Ren nok til test. */
export async function bla(f, grunnUrl, { side = SIDE, sov = ms => new Promise(r => setTimeout(r, ms)), maks = MAKS_KALL, tilKall = kall, rå = null } = {}) {
  const alle = [], sett = new Set(); let kallTall = 0, sistFørste = null;
  for (let p = 0; p < maks; p++) {
    const r = await tilKall(f, grunnUrl + (grunnUrl.includes('?') ? '&' : '?') + 'count=' + side + '&skip=' + (p * side), { sov });
    kallTall++;
    if (!r.ok) return { stoppesteder: alle, kall: kallTall, feil: 'HTTP ' + r.status, tolket: true };
    const j = await r.json().catch(() => null);
    if (p === 0 && rå) rå(j);
    const rader = stoppestederFraSvar(j);
    if (!rader) return { stoppesteder: alle, kall: kallTall, feil: 'ikke tolket', tolket: false };
    const første = rader[0] && rader[0].id;
    let nye = 0; for (const x of rader) { const id = x && x.id; if (id == null) { alle.push(x); nye++; } else if (!sett.has(id)) { sett.add(id); alle.push(x); nye++; } }
    if (rader.length && (nye === 0 || (første != null && første === sistFørste))) return { stoppesteder: alle, kall: kallTall, feil: 'paginering virker ikke (samme side to ganger)', tolket: true };
    sistFørste = første;
    if (rader.length < side) return { stoppesteder: alle, kall: kallTall, feil: null, tolket: true };
    await sov(TAKT_MS);
  }
  return { stoppesteder: alle, kall: kallTall, feil: 'grense nådd', tolket: true };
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
  res.perFylke = Object.fromEntries([...grupper.entries()].sort().map(([g, v]) => [g + ' ' + fylkeNavn(g), oppsummer(v)]));
  // Per stoppestedstype, hentet med eget filter (utvalget skal ikke bare være buss).
  res.perType = {};
  for (const t of ['METRO_STATION', 'TRAM_STATION', 'ONSTREET_TRAM', 'RAIL_STATION', 'BUS_STATION', 'FERRY_STOP', 'FERRY_PORT']) {
    const r = await bla(f, REST + '/stop-places?stopPlaceTypes=' + t); res.perType[t] = { kall: r.kall, feil: r.feil, ...oppsummer(r.stoppesteder) };
  }
  // Nøkkeleksempler (Oslo), inkl. overordnede steder og deres barn.
  res.eksempler = {};
  for (const id of ['NSR:StopPlace:58366', 'NSR:StopPlace:4000', 'NSR:StopPlace:4004', 'NSR:StopPlace:59872']) {
    try {
      const r = await kall(f, REST + '/stop-places/' + id); const sp = r.ok ? stoppestederFraSvar(await r.json().catch(() => null)) : null;
      const barn = await kall(f, REST + '/stop-places/' + id + '/children'); const b = barn.ok ? stoppestederFraSvar(await barn.json().catch(() => null)) : null;
      res.eksempler[id] = sp && sp[0] ? { ...oppsummer([sp[0]]), barn: b ? b.map(x => ({ id: x.id, type: val(x.stopPlaceType) || null, modus: val(x.transportMode) || null })) : 'HTTP ' + barn.status } : 'HTTP ' + r.status;
    } catch (e) { res.eksempler[id] = 'feil'; }
  }
  const cors = await f(REST + '/stop-places?count=1', { headers: { Origin: ORIGIN, 'ET-Client-Name': KLIENT } }).catch(() => null);
  res.cors = cors && cors.headers ? cors.headers.get('access-control-allow-origin') : null;
  if (ut) { fs.mkdirSync(ut, { recursive: true }); fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(res, null, 2)); fs.writeFileSync(ut + '/prove.json', JSON.stringify(prøve && (Array.isArray(prøve) ? prøve.slice(0, 3) : prøve), null, 2).slice(0, 200_000)); }
  return res;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--kort') console.log(kortSammendrag(JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))));
  else kjør(undefined, process.argv[2] || 'stoppested-probe').then(r => console.log(kortSammendrag(r)));
}
