/* MÅLING (v1.218.803): hva betyr plattformens retningstall (`compassBearing`, Quay) — kjøretøyets kjøreretning, eller retningen plattformen vender?
 *   node scripts/maal-retning.mjs [ut-mappe]        |   node scripts/maal-retning.mjs --kort <sammendrag.json>
 * Fasit uavhengig av registeret: kompasskurs fra plattformen til NESTE stopp på avgangenes turer (Journey Planner). d = (retningstall − kurs) mod 360.
 * Fire sektorer à 90°: samme (d≈0), tvers-høyre (≈90), motsatt (≈180), tvers-venstre (≈270). Rapporterer også åtte kasser à 45° (kasse 0 er −22,5…+22,5).
 * Per plattform: avganger fra flere turer; spriker kursene (>90° fra den første) er plattformen «uavklart», ikke tellet. Kjøres i GitHub Actions
 * (sandkassen når ikke api.entur.io). Ingen brukerflate leser dette; ingen nøkler; ett kall om gangen. docs/stoppested-standarder.md §9. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bla, kall, fylkeAv, FYLKER, fylkeNavn, quaysAv, TAKT_MS } from './maal-stoppested-norge.mjs';
import { tilfeldig, kontrollUtvalg } from './maal-stopp-trafikk.mjs';
import { haver } from '../src/haversine.js';

const KLIENT = 'productstratagems-travel-companion';
const JP = 'https://api.entur.io/journey-planner/v3/graphql';
const REST = 'https://api.entur.io/stop-places/v1/read';
export const SEED = 20261231, PER_FYLKE = 20, TAK_SPORVEI = 60, MIN_AVSTAND_M = 30, MAKS_TURER = 6, SPRIK_GRADER = 90, MIN_UTVALG = 30, KLAR_ANDEL = 0.6;
export const SEKTORER = ['samme', 'tvers-høyre', 'motsatt', 'tvers-venstre'];

const rad = g => (g * Math.PI) / 180, grader = r => (r * 180) / Math.PI;
/** Kompasskurs (0 = nord, med klokka) fra a til b, `{lat, lon}`. Ren. */
export function kompassKurs(a, b) {
  const f1 = rad(a.lat), f2 = rad(b.lat), dl = rad(b.lon - a.lon);
  const y = Math.sin(dl) * Math.cos(f2), x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (grader(Math.atan2(y, x)) + 360) % 360;
}
/** Retningstall minus kurs, normalisert til [0, 360). Ren. */
export function vinkelForskjell(retning, kurs) { return (((retning - kurs) % 360) + 360) % 360; }
/** Minste avstand mellom to kurs, 0–180. Ren. */
export const minsteVinkel = (a, b) => { const d = vinkelForskjell(a, b); return d > 180 ? 360 - d : d; };
/** Åtte kasser à 45°: kasse 0 = −22,5…+22,5 grader. Ren. */
export const kasse = d => Math.floor((((d % 360) + 360 + 22.5) % 360) / 45);
/** Fire sektorer à 90°: 0 samme, 1 tvers-høyre, 2 motsatt, 3 tvers-venstre. Ren. */
export const sektor = d => Math.floor((((d % 360) + 360 + 45) % 360) / 90);
/** Snitt av kurs (vektorsum). Ren. */
export function kursSnitt(kurs) {
  const s = kurs.reduce((a, k) => [a[0] + Math.sin(rad(k)), a[1] + Math.cos(rad(k))], [0, 0]);
  return (grader(Math.atan2(s[0], s[1])) + 360) % 360;
}

/** Plattformens punkt og retning ut av et REST-StopPlace: `[{ id, bearing, ll }]`, bare gyldig retning (0–359) og kjent punkt. Ren. */
export function plattformerMedRetning(sp) {
  const ut = [];
  for (const q of quaysAv(sp)) {
    const v = q.compassBearing != null && typeof q.compassBearing === 'object' ? q.compassBearing.value : q.compassBearing;
    const b = v === '' || v == null ? NaN : Number(v);
    const loc = (q.centroid && q.centroid.location) || null;
    const ll = loc && Number.isFinite(Number(loc.latitude)) ? { lat: Number(loc.latitude), lon: Number(loc.longitude) }
      : q.geometry && Array.isArray(q.geometry.coordinates) ? { lat: Number(q.geometry.coordinates[1]), lon: Number(q.geometry.coordinates[0]) } : null;
    if (q.id && Number.isFinite(b) && b >= 0 && b < 360 && ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lon)) ut.push({ id: q.id, bearing: b, ll });
  }
  return ut;
}
/** JP-spørring: kommende avganger fra plattformen, og for hver tur alle kall med plattform-id og punkt. Ren. */
export function retningsSpørring(quayId) {
  return '{ quay(id:"' + quayId + '") { id estimatedCalls(numberOfDepartures:' + MAKS_TURER + ') { serviceJourney { id estimatedCalls { quay { id latitude longitude } } } } } }';
}
/** Kurs ut av plattformen for hver tur i svaret: mot første etterfølgende kall som er over MIN_AVSTAND_M unna. Turer uten slikt kall (siste stopp) teller ikke. Ren. */
export function kurserFraSvar(svar, quayId, ll) {
  const q = svar && svar.data && svar.data.quay; if (!q) return null;
  const ut = [], sett = new Set();
  for (const c of q.estimatedCalls || []) {
    const sj = c && c.serviceJourney; if (!sj || sett.has(sj.id)) continue; sett.add(sj.id);
    const kall = sj.estimatedCalls || [], i = kall.findIndex(k => k && k.quay && k.quay.id === quayId); if (i < 0) continue;
    for (const k of kall.slice(i + 1)) {
      const p = k && k.quay; if (!p || !Number.isFinite(Number(p.latitude))) continue;
      const neste = { lat: Number(p.latitude), lon: Number(p.longitude) };
      if (haver(ll.lat, ll.lon, neste.lat, neste.lon) > MIN_AVSTAND_M) { ut.push(kompassKurs(ll, neste)); break; }
    }
  }
  return ut;
}
export const ÅRSAKER = ['ingen avganger', 'turen mangler kall', 'plattformen ikke på turen', 'siste stopp', 'neste stopp under 30 m', 'ukjent plattform i JP'];
/** Hvorfor det ikke ble noen kurs (v1.218.805): første årsak som treffer, i fast rekkefølge; null når det finnes en kurs. Ren. */
export function årsakFraSvar(svar, quayId, ll) {
  const q = svar && svar.data && svar.data.quay; if (!q) return 'ukjent plattform i JP';
  if ((kurserFraSvar(svar, quayId, ll) || []).length) return null;
  const turer = []; const sett = new Set();
  for (const c of q.estimatedCalls || []) { const sj = c && c.serviceJourney; if (sj && !sett.has(sj.id)) { sett.add(sj.id); turer.push(sj); } }
  if (!turer.length) return 'ingen avganger';
  const medKall = turer.filter(t => (t.estimatedCalls || []).length);
  if (!medKall.length) return 'turen mangler kall';
  const plass = medKall.map(t => t.estimatedCalls.findIndex(k => k && k.quay && k.quay.id === quayId)).map((i, n) => ({ i, n: medKall[n].estimatedCalls.length })).filter(x => x.i >= 0);
  if (!plass.length) return 'plattformen ikke på turen';
  return plass.every(x => x.i === x.n - 1) ? 'siste stopp' : 'neste stopp under 30 m';
}
/** Én plattform: status og, når avklart, kursen og d. Ren. */
export function vurderPlattform(bearing, kurser) {
  if (kurser == null) return { status: 'uten svar' };
  if (!kurser.length) return { status: 'uten neste stopp' };
  if (kurser.some(k => minsteVinkel(k, kurser[0]) > SPRIK_GRADER)) return { status: 'uavklart' };
  const kurs = kursSnitt(kurser), d = vinkelForskjell(bearing, kurs);
  return { status: 'ok', kurs: Math.round(kurs), d: Math.round(d), kasse: kasse(d), sektor: sektor(d), turer: kurser.length };
}
const andel = (a, n) => (n > 0 ? +(a / n).toFixed(3) : null);
/** Opptelling over rader `{ status, kasse, sektor }`. Ren. */
export function oppsummerRetning(rader) {
  const o = { antall: rader.length, årsaker: {}, ok: 0, uavklart: 0, utenNesteStopp: 0, utenSvar: 0, kasser: Array(8).fill(0), sektorer: Array(4).fill(0) };
  for (const r of rader) {
    if (r.status === 'ok') { o.ok++; o.kasser[r.kasse]++; o.sektorer[r.sektor]++; }
    else if (r.status === 'uavklart') o.uavklart++; else if (r.status === 'uten neste stopp') o.utenNesteStopp++; else o.utenSvar++;
    if (r.årsak) o.årsaker[r.årsak] = (o.årsaker[r.årsak] || 0) + 1;
  }
  o.andelKasser = o.kasser.map(n => andel(n, o.ok)); o.andelSektorer = o.sektorer.map(n => andel(n, o.ok));
  return o;
}
/** Hva tallet betyr, bare med klar topp (≥ KLAR_ANDEL). Ren. */
export function tolkning(o) {
  if (o.ok < MIN_UTVALG) return 'for få (' + o.ok + ' av minst ' + MIN_UTVALG + ')';
  const a = o.andelSektorer;
  for (let i = 0; i < 4; i++) if (a[i] >= KLAR_ANDEL) return SEKTORER[i];
  if (a[1] + a[3] >= KLAR_ANDEL) return 'tvers-blandet';
  return 'ingen klar sammenheng';
}
/** Utvalg: for hver stoppestedstype, seedet — ONSTREET_BUS: PER_FYLKE stopp per fylke; trikk/T-bane: TAK_SPORVEI plattformer. Ren. */
export function utvalgFor(typer) {
  const ut = [];
  for (const [type, sps] of Object.entries(typer)) {
    if (type === 'ONSTREET_BUS') {
      const med = sps.filter(sp => plattformerMedRetning(sp).length);
      const lagt = new Map(med.map(sp => [sp.id, sp]));
      for (const { id, fylke } of kontrollUtvalg(med)) { const p = plattformerMedRetning(lagt.get(id))[0]; ut.push({ ...p, stopp: id, fylke, type }); }
    } else {
      const alle = []; for (const sp of sps) for (const p of plattformerMedRetning(sp)) alle.push({ ...p, stopp: sp.id, fylke: fylkeAv(sp), type });
      alle.sort((a, b) => (a.id < b.id ? -1 : 1)); const rng = tilfeldig(SEED + type.length);
      for (let i = alle.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [alle[i], alle[j]] = [alle[j], alle[i]]; }
      ut.push(...alle.slice(0, TAK_SPORVEI));
    }
  }
  return ut;
}
export function oppsummerAlt(rader) {
  const gr = (nøkkel, navn = x => x) => { const m = new Map(); for (const r of rader) (m.get(nøkkel(r)) || m.set(nøkkel(r), []).get(nøkkel(r))).push(r); return Object.fromEntries([...m.entries()].sort().map(([k, v]) => [navn(k), { ...oppsummerRetning(v), tolkning: tolkning(oppsummerRetning(v)) }])); };
  const alle = oppsummerRetning(rader);
  return { landet: { ...alle, tolkning: tolkning(alle) }, perType: gr(r => r.type), perFylke: gr(r => r.fylke, fylkeNavn) };
}
export function kortRetning(r, tak = 40_000) {
  const ut = JSON.stringify({ tid: r.tid, feil: r.feil, utvalg: r.utvalgAntall, ...r.oppsummering }, null, 1);
  return ut.length <= tak ? ut : ut.slice(0, tak - 40) + '\n… avkortet ved ' + tak + ' tegn';
}
const post = (f, q) => f(JP, { method: 'POST', headers: { 'Content-Type': 'application/json', 'ET-Client-Name': KLIENT }, body: JSON.stringify({ query: q }) });
export async function kjør(f = (...a) => fetch(...a), ut = null, nå = new Date(), sov = ms => new Promise(r => setTimeout(r, ms))) {
  const res = { tid: nå.toISOString(), feil: null };
  const typer = {};
  for (const t of ['ONSTREET_BUS', 'ONSTREET_TRAM', 'METRO_STATION']) {
    const l = await bla(f, REST + '/stop-places?stopPlaceTypes=' + t, { sov });
    if (l.feil) res.feil = (res.feil ? res.feil + '; ' : '') + t + ': ' + l.feil;
    typer[t] = l.stoppesteder;
  }
  const utvalg = utvalgFor(typer); res.utvalgAntall = utvalg.length;
  const rader = [];
  for (const p of utvalg) {
    const r = await post(f, retningsSpørring(p.id)); await sov(TAKT_MS);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    const v = vurderPlattform(p.bearing, kurserFraSvar(j, p.id, p.ll));
    rader.push({ id: p.id, stopp: p.stopp, fylke: p.fylke, type: p.type, bearing: p.bearing, ...v, ...(v.status === 'uten neste stopp' || v.status === 'uten svar' ? { årsak: årsakFraSvar(j, p.id, p.ll) } : {}) });
  }
  res.oppsummering = oppsummerAlt(rader);
  if (ut) { fs.mkdirSync(ut, { recursive: true }); fs.writeFileSync(ut + '/sammendrag.json', JSON.stringify(res, null, 2)); fs.writeFileSync(ut + '/rader.json', JSON.stringify(rader, null, 1)); }
  return res;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--kort') console.log(kortRetning(JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))));
  else kjør(undefined, process.argv[2] || 'retning-probe').then(r => console.log(kortRetning(r)));
}
