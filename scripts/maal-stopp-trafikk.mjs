/* MÅLING (v1.218.798): skiller Enturs egne tall (linjer, transportmåter, avganger) kjente knutepunkter fra vanlige holdeplasser?
 *   node scripts/maal-stopp-trafikk.mjs [ut-mappe]        |   node scripts/maal-stopp-trafikk.mjs --kort <sammendrag.json>
 * Fasit: NVDB-knutepunkter med NSR-id (vegobjekttype 42, åpent API). Kontroll: seedet, stratifisert utvalg av vanlige ONSTREET_BUS-stopp per fylke.
 * Per stopp: distinkte linjer, transportmåter og avganger i to FASTE vindu (neste tirsdag 07–09 og 20–22, Oslo-tid). Kjøres i GitHub Actions —
 * sandkassen når ikke api.entur.io. Ingen brukerflate leser dette; ingen nøkler; én forespørsel om gangen. docs/stoppested-standarder.md §9. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bla, kall, fylkeAv, FYLKER, fylkeNavn, persentil, TAKT_MS } from './maal-stoppested-norge.mjs';

const KLIENT = 'productstratagems-travel-companion';
const JP = 'https://api.entur.io/journey-planner/v3/graphql';
const REST = 'https://api.entur.io/stop-places/v1/read';
const NVDB = 'https://nvdbapiles.atlas.vegvesen.no/vegobjekter/api/v4/vegobjekter/42?antall=1000&inkluder=egenskaper';
export const PER_FYLKE = 20, SEED = 20261231, MAKS_AVGANGER = 100, VINDU_SEK = 7200;

/** NSR-id i alle former NVDB bruker («1234», «NSR:StopPlace:1234», «N/A», tom). null når den ikke er en id. Ren. */
export function normaliserNsrId(v) {
  const m = /^\s*(?:NSR:StopPlace:)?(\d+)\s*$/.exec(String(v ?? ''));
  return m ? 'NSR:StopPlace:' + m[1] : null;
}
/** Fasit ut av NVDB-svaret: [{ id, nivå, navn }] for knutepunkter med gyldig NSR-id. Nivå «uten nivå» når det mangler. Ren. */
export function fasitFraNvdb(svar) {
  const ut = [];
  for (const o of (svar && svar.objekter) || []) {
    const e = Object.fromEntries((o.egenskaper || []).map(a => [a.id, a.verdi]));
    const id = normaliserNsrId(e[10956]);
    if (id) ut.push({ id, nivå: e[10588] || 'uten nivå', navn: e[1075] || null });
  }
  return ut;
}
/** Deterministisk tilfeldighet (mulberry32). Ren. */
export function tilfeldig(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Seedet utvalg per fylke (bare 2024-fylker), `perFylke` av hvert; samme inndata gir samme utvalg. Ren. */
export function kontrollUtvalg(stoppesteder, { perFylke = PER_FYLKE, seed = SEED } = {}) {
  const grupper = new Map();
  for (const sp of stoppesteder) { const g = fylkeAv(sp); if (FYLKER[g] && sp && sp.id) (grupper.get(g) || grupper.set(g, []).get(g)).push(sp.id); }
  const ut = [];
  for (const g of [...grupper.keys()].sort()) {
    const ider = grupper.get(g).sort(), rng = tilfeldig(seed + Number(g));
    for (let i = ider.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ider[i], ider[j]] = [ider[j], ider[i]]; }
    ider.slice(0, perFylke).forEach(id => ut.push({ id, fylke: g }));
  }
  return ut;
}
/** Neste tirsdag (fra og med i morgen) i Oslo, med to FASTE vindu og riktig UTC-forskyvning den datoen. Uavhengig av klokkeslettet kjøringen starter. Ren. */
export function vinduer(nå) {
  const ukedag = d => new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Oslo', weekday: 'long' }).format(d);
  for (let d = 1; d <= 8; d++) {
    const dag = new Date(nå.getTime() + d * 864e5);
    if (ukedag(dag) !== 'Tuesday') continue;
    const ymd = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(dag);
    const del = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Oslo', timeZoneName: 'longOffset' }).formatToParts(new Date(ymd + 'T12:00:00Z')).find(x => x.type === 'timeZoneName').value;
    const m = /GMT([+-])(\d{1,2})(?::(\d\d))?/.exec(del); const off = m[1] + String(m[2]).padStart(2, '0') + ':' + (m[3] || '00');
    return { dato: ymd, morgen: ymd + 'T07:00:00' + off, kveld: ymd + 'T20:00:00' + off, sekunder: VINDU_SEK };
  }
  throw new Error('ingen tirsdag funnet');
}
/** JP-spørring for ett stopp: linjer per quay og avganger i begge vindu. Ren. */
export function trafikkSpørring(id, v) {
  const ec = (a, t) => a + ': estimatedCalls(startTime:"' + t + '", timeRange:' + v.sekunder + ', numberOfDepartures:' + MAKS_AVGANGER + ') { realtime }';
  return '{ stopPlace(id:"' + id + '") { id quays { lines { id transportMode } } ' + ec('m', v.morgen) + ' ' + ec('k', v.kveld) + ' } }';
}
/** Ett stopps tall ut av svaret. `tak`: avgangslista nådde grensen, så tallet er et minimum. null når stedet ikke finnes. Ren. */
export function tellStopp(svar) {
  const sp = svar && svar.data && svar.data.stopPlace; if (!sp) return null;
  const linjer = new Set(), modi = new Set();
  for (const q of sp.quays || []) for (const l of q.lines || []) { if (l.id) linjer.add(l.id); if (l.transportMode) modi.add(l.transportMode); }
  const m = (sp.m || []).length, k = (sp.k || []).length;
  return { linjer: [...linjer], modi: [...modi], morgen: m, kveld: k, tak: m >= MAKS_AVGANGER || k >= MAKS_AVGANGER };
}
/** Slår barnestedene til ett: linjer og modi som mengde (ingen dobbelttelling), avganger summert over DISTINKTE barn-id. Ren. */
export function slåSammen(deler) {
  const sett = new Map(); for (const d of deler) if (d && d.id && d.tall && !sett.has(d.id)) sett.set(d.id, d.tall);
  const t = [...sett.values()]; if (!t.length) return null;
  return { linjer: [...new Set(t.flatMap(x => x.linjer))], modi: [...new Set(t.flatMap(x => x.modi))], morgen: t.reduce((s, x) => s + x.morgen, 0), kveld: t.reduce((s, x) => s + x.kveld, 0), tak: t.some(x => x.tak) };
}
const FELT = { linjer: t => t.linjer.length, modi: t => t.modi.length, morgen: t => t.morgen, kveld: t => t.kveld };
const median = a => persentil(a, 50);
/** Én gruppe: antall og median/p10/p90 per felt. Mangler er null, aldri 0. Ren. */
export function oppsummerGruppe(tellinger) {
  const t = (tellinger || []).filter(Boolean);
  const ut = { antall: t.length, tak: t.filter(x => x.tak).length };
  for (const [navn, f] of Object.entries(FELT)) { const v = t.map(f); ut[navn] = v.length ? { p10: persentil(v, 10), median: median(v), p90: persentil(v, 90) } : null; }
  return ut;
}
/** Skiller feltet fasit fra kontroll? `fasitOverKontrollP90`: andel av fasit over kontrollens p90 (høy = skiller). `kontrollOverFasitMedian`: andel av kontroll over fasitens median (lav = skiller). null uten data. Ren. */
export function separasjon(fasit, kontroll, felt) {
  const f = (fasit || []).filter(Boolean).map(FELT[felt]), k = (kontroll || []).filter(Boolean).map(FELT[felt]);
  if (!f.length || !k.length) return null;
  const p90 = persentil(k, 90), med = median(f);
  return { fasitOverKontrollP90: +(f.filter(x => x > p90).length / f.length).toFixed(3), kontrollOverFasitMedian: +(k.filter(x => x > med).length / k.length).toFixed(3), n: { fasit: f.length, kontroll: k.length } };
}
/** Hele regnestykket: fasit per nivå, kontroll per fylke, og separasjon for hvert felt (fasit samlet mot kontroll samlet). Ren. */
export function oppsummerTrafikk({ fasit, kontroll }) {
  const nivåer = {}; for (const x of fasit) (nivåer[x.nivå] || (nivåer[x.nivå] = [])).push(x.tall);
  const fylker = {}; for (const x of kontroll) (fylker[x.fylke] || (fylker[x.fylke] = [])).push(x.tall);
  const alleF = fasit.map(x => x.tall), alleK = kontroll.map(x => x.tall);
  return {
    fasitPerNivå: Object.fromEntries(Object.entries(nivåer).map(([k, v]) => [k, oppsummerGruppe(v)])),
    kontrollPerFylke: Object.fromEntries(Object.entries(fylker).sort().map(([k, v]) => [k + ' ' + fylkeNavn(k), oppsummerGruppe(v)])),
    fasitSamlet: oppsummerGruppe(alleF), kontrollSamlet: oppsummerGruppe(alleK),
    separasjon: Object.fromEntries(Object.keys(FELT).map(f => [f, separasjon(alleF, alleK, f)])),
  };
}
const pst = x => (x == null ? 'n/a' : Math.round(x * 100) + '%');
const g = o => (o && o.antall ? o.antall + ' stopp · linjer ' + (o.linjer && o.linjer.median) + ' (' + o.linjer.p10 + '–' + o.linjer.p90 + ') · modi ' + o.modi.median + ' · morgen ' + o.morgen.median + ' (' + o.morgen.p10 + '–' + o.morgen.p90 + ') · kveld ' + o.kveld.median + (o.tak ? ' · tak nådd ' + o.tak : '') : 'ingen data');
/** Kompakt tekst for loggen; holdes under `tak` tegn. Ren. */
export function kortTrafikk(r, tak = 40_000) {
  const o = r.oppsummering || {};
  const ut = ['## kjøring', JSON.stringify({ tid: r.tid, vindu: r.vindu, feil: r.feil, fasitAntall: r.fasitAntall, kontrollAntall: r.kontrollAntall, utenSvar: r.utenSvar }),
    '## separasjon (fasit over kontrollens p90 / kontroll over fasitens median)', ...Object.entries(o.separasjon || {}).map(([k, v]) => k + ': ' + (v ? pst(v.fasitOverKontrollP90) + ' / ' + pst(v.kontrollOverFasitMedian) + ' (n ' + v.n.fasit + '/' + v.n.kontroll + ')' : 'n/a')),
    '## fasit samlet', g(o.fasitSamlet), '## fasit per nivå', ...Object.entries(o.fasitPerNivå || {}).map(([k, v]) => k + ': ' + g(v)),
    '## kontroll samlet', g(o.kontrollSamlet), '## kontroll per fylke', ...Object.entries(o.kontrollPerFylke || {}).map(([k, v]) => k + ': ' + g(v)),
    '## fasit enkeltvis', ...(r.fasitRader || []).map(x => x.id + ' ' + (x.navn || '?') + ' [' + x.nivå + ']: ' + (x.tall ? 'linjer ' + x.tall.linjer.length + ' · modi ' + x.tall.modi.join('/') + ' · morgen ' + x.tall.morgen + ' · kveld ' + x.tall.kveld : 'ingen svar'))].join('\n');
  return ut.length <= tak ? ut : ut.slice(0, tak - 40) + '\n… avkortet ved ' + tak + ' tegn';
}
const post = (f, q) => f(JP, { method: 'POST', headers: { 'Content-Type': 'application/json', 'ET-Client-Name': KLIENT }, body: JSON.stringify({ query: q }) });
async function hentTall(f, id, v, sov) {
  const svar = async i => { const r = await post(f, trafikkSpørring(i, v)); await sov(TAKT_MS); return r.ok ? r.json().catch(() => null) : null; };
  const hoved = tellStopp(await svar(id));
  if (hoved && (hoved.linjer.length || hoved.morgen || hoved.kveld)) return hoved;
  const r = await kall(f, REST + '/stop-places/' + id + '/children', { sov }); await sov(TAKT_MS);
  const barn = r && r.ok ? await r.json().catch(() => null) : null;
  const deler = []; for (const b of Array.isArray(barn) ? barn : []) if (b && b.id) deler.push({ id: b.id, tall: tellStopp(await svar(b.id)) });
  return slåSammen(deler) || hoved;
}
export async function kjør(f = (...a) => fetch(...a), ut = null, nå = new Date(), sov = ms => new Promise(r => setTimeout(r, ms))) {
  const res = { tid: nå.toISOString(), vindu: vinduer(nå), feil: null };
  const nv = await f(NVDB, { headers: { 'X-Client': KLIENT } }).catch(() => null);
  const fasit = nv && nv.ok ? fasitFraNvdb(await nv.json().catch(() => null)) : [];
  if (!fasit.length) res.feil = 'NVDB ga ingen fasit';
  const liste = await bla(f, REST + '/stop-places?stopPlaceTypes=ONSTREET_BUS', { sov });
  if (liste.feil) res.feil = (res.feil ? res.feil + '; ' : '') + 'NSR-liste: ' + liste.feil;
  const kontroll = kontrollUtvalg(liste.stoppesteder);
  res.fasitAntall = fasit.length; res.kontrollAntall = kontroll.length; res.utenSvar = 0;
  for (const x of fasit) { x.tall = await hentTall(f, x.id, res.vindu, sov); if (!x.tall) res.utenSvar++; }
  for (const x of kontroll) { x.tall = await hentTall(f, x.id, res.vindu, sov); if (!x.tall) res.utenSvar++; }
  res.oppsummering = oppsummerTrafikk({ fasit, kontroll });
  res.fasitRader = fasit;
  if (ut) { fs.mkdirSync(ut, { recursive: true }); fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(res, null, 2)); fs.writeFileSync(ut + '/kontroll.json', JSON.stringify(kontroll, null, 2)); }
  return res;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--kort') console.log(kortTrafikk(JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))));
  else kjør(undefined, process.argv[2] || 'stopp-trafikk-probe').then(r => console.log(kortTrafikk(r)));
}
