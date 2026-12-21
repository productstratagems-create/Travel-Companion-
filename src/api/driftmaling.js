/**
 * GEOGRAFISK DRIFT — en diagnostisk måling (#809, v1.218.336). IKKE en produktfunksjon.
 *
 * Spørsmålet: når brukeren i praksis står stille, hvor ofte endrer appen likevel sin oppfatning av hvor hen er — og hva utløser det
 * nedstrøms? Appens oppfatning endres på flere lag: akseptert filtrert posisjon (`state.homeLL`, hver gode fiks), gangrute-nøkkelen
 * (`walkKey`, ~11 m → nytt rutekall), stoppoppslag (`_stationAnchor`), forkastede/holdt fikser. Dette måler hva appen FAKTISK gjorde, ikke om det var riktig.
 *
 * DATAMINIMERING: per MINUTT regnes noen tall i minnet, og ved minuttskifte FOLDES de straks inn i histogrammer og summer per
 * «netto forflytning»-bøtte. INGEN enkeltminutter, ingen rekkefølge, ingen tidsrekke lagres — bare tellere per døgn. Ikke lagret: koordinater,
 * enkeltposisjoner, klokkeslett, stopp, ruter. Posisjoner leses FLYKTIG i minnet for å regne avstander, og forkastes. Døgn er bare dato.
 * Plattform: grov klasse (ios/android/annet), ikke identifiserende. Hviteliste: `DRIFT_FELT` / `DRIFT_BUCKET_FELT` — alt som lagres vises i innstillinger.
 *
 * SAMTYKKE, FEILSIKKERHET, FORGRUNN: samme regler og samme port som `fikstakt.js` (`maalingAktiv`): av som standard, testposisjon sperrer, tilbaketrekking
 * sletter, 7 døgn, aldri synkron lagring i GPS-veien (skriving på timer/skjult side), alle feil svelges. Gjelder FORGRUNNSBRUK. `pos.timestamp`-semantikk er uvalidert.
 * Minutter med færre enn MIN_FIKSER_MINUTT fikser (oppstart, avbrudd) forkastes og telles bare i `minForkastet`.
 *
 * Importerer bare storage, haversine, onboarding (plattform) og fikstakt (porten/prune/bøtte).
 */
import { storage } from '../storage.js';
import { metresBetween } from '../haversine.js';
import { plattform } from '../onboarding.js';
import { maalingAktiv, pruneFikstakt, bøtte } from './fikstakt.js';
import { ÅRSAKER, KILDER } from './walkKeyÅrsak.js';

const KEY = 't.driftmaling';
export const MIN_FIKSER_MINUTT = 30;
export const MINUTT_MS = 60_000;
const AVBRUDD_MS = 120_000;
export const FLUSH_MS = 60_000;
/** Bøttekanter (HYPOTESER). Netto forflytning per minutt (m) → 5 bøtter; hver tabell har sine egne. */
export const KANT_NETTO = Object.freeze([5, 15, 50, 200]);
export const KANT_WK = Object.freeze([1, 2, 3, 6, 11]);       // 0 · 1 · 2 · 3–5 · 6–10 · ≥11 walkKey-endringer per minutt
export const KANT_BANE = Object.freeze([5, 15, 50, 100, 200, 500]);
export const KANT_STOPP = Object.freeze([1, 2, 3]);
export const KANT_ACC = Object.freeze([3, 5, 8, 12, 20, 40, 100]);
export const KANT_RETT = Object.freeze([0.3, 0.6, 0.85]);    // rettlinjethet (netto/banelengde) per minutt: <0,3 · 0,3–0,6 · 0,6–0,85 · ≥0,85
export const KANT_SG = Object.freeze([1, 2, 3]);              // fart-skifter (sakte ↔ rask) per minutt: 0 · 1 · 2 · ≥3
export const SAKTE_MPS = 0.5, RASK_MPS = 2;                 // HYPOTESER: under/over dette regnes som sakte/rask mellom to aksepterte posisjoner

/** Alt som kan lagres per døgn, og navnet et menneske ser. */
export const DRIFT_FELT = Object.freeze({ dag: 'døgn (dato)', plattform: 'plattformklasse', acc: 'nøyaktighet ± m (histogram)', minForkastet: 'minutter forkastet (for få fikser)', b: 'minutter per netto forflytning (tabell)' });
/** Alt som kan lagres per netto-forflytningsbøtte (tabell, aldri enkeltminutter). */
export const DRIFT_BUCKET_FELT = Object.freeze({
  n: 'antall minutter', fiks: 'sum fikser', wk: 'walkKey-endringer per minutt (histogram)', bane: 'banelengde per minutt (histogram, m)', stopp: 'stoppoppslag per minutt (histogram)',
  s5: 'steg > 5 m', s11: 'steg > 11 m', s25: 'steg > 25 m', gated: 'fikser forkastet av nøyaktighetsporten', hopp: 'fikser holdt tilbake som hopp',
  rawN: 'rå steg', raw10: 'rå steg > 10 m', raw25: 'rå steg > 25 m', raw50: 'rå steg > 50 m',
  wkå: 'walkKey-endringer per årsak (FØRSTE, MÅL, TILBAKE, FLIPP, SMÅ_STEG, BEVEGELSE)',
  wkk: 'walkKey-endringer per skjerm (auto, tavle, valgt, ukjent) og årsak',
  rett: 'rettlinjethet per minutt (histogram)', sg: 'fart-skifter sakte↔rask per minutt (histogram)',
});
const nyÅrsaker = () => new Array(ÅRSAKER.length).fill(0);
const nyKilder = () => new Array(KILDER.length * ÅRSAKER.length).fill(0);
const nyHist = k => new Array(k.length + 1).fill(0);
const nyBucket = () => ({ n: 0, fiks: 0, wk: nyHist(KANT_WK), bane: nyHist(KANT_BANE), stopp: nyHist(KANT_STOPP), s5: 0, s11: 0, s25: 0, gated: 0, hopp: 0, rawN: 0, raw10: 0, raw25: 0, raw50: 0, wkå: nyÅrsaker(), wkk: nyKilder(), rett: nyHist(KANT_RETT), sg: nyHist(KANT_SG) });
const nyDag = (dag, p) => ({ dag, plattform: p, acc: nyHist(KANT_ACC), minForkastet: 0, b: {} });
const nyMin = start => ({ start, n: 0, første: null, siste: null, bane: 0, s5: 0, s11: 0, s25: 0, wk: 0, stopp: 0, gated: 0, hopp: 0, rawN: 0, raw10: 0, raw25: 0, raw50: 0, wkå: nyÅrsaker(), wkk: nyKilder(), sg: 0 });

let _dager = null, _dirty = false, _timer = null, _bundet = false;
let _min = null, _forrigeRå = null, _forrigeAkseptert = null, _fartTilstand = null;
const dagNøkkel = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const platt = () => { try { return plattform(navigator.userAgent, navigator.maxTouchPoints); } catch { return 'annet'; } };

function les() {
  if (_dager) return _dager;
  try { const v = JSON.parse(storage.get(KEY) || 'null'); _dager = v && Array.isArray(v.dager) ? v.dager.filter(d => d && typeof d.dag === 'string' && d.b) : []; } catch { _dager = []; }
  return _dager;
}
function skriv() {
  _timer = null;
  if (!_dirty) return;
  try { storage.set(KEY, JSON.stringify({ v: 1, dager: pruneFikstakt(les(), Date.now()) })); _dirty = false; } catch { /* data kan gå tapt */ }
}
function nullstill() { _min = null; _forrigeRå = null; _forrigeAkseptert = null; _fartTilstand = null; }
function bind() {
  if (_bundet || typeof document === 'undefined') return;
  _bundet = true;
  try { document.addEventListener('visibilitychange', () => { nullstill(); if (document.visibilityState === 'hidden') skriv(); }); } catch { /* */ }
  try { window.addEventListener('pagehide', () => { nullstill(); skriv(); }); } catch { /* */ }
}
function dagFor(nå) {
  const dag = dagNøkkel(nå), l = les();
  let d = l.find(x => x.dag === dag);
  if (!d) { l.push(nyDag(dag, platt())); _dager = pruneFikstakt(l, nå); d = _dager.find(x => x.dag === dag); }
  return d;
}
/** Fold ferdig minutt inn i døgnets tabell. Ingenting av minuttet bevares utover tellere/histogrammer. */
function foldMinutt(m, nå) {
  const d = dagFor(m.start);
  if (m.n < MIN_FIKSER_MINUTT || !m.første || !m.siste) { d.minForkastet++; _dirty = true; return; }
  const netto = metresBetween(m.første, m.siste), k = String(bøtte(KANT_NETTO, netto));
  const b = d.b[k] || (d.b[k] = nyBucket());
  b.n++; b.fiks += m.n; b.wk[bøtte(KANT_WK, m.wk)]++; b.bane[bøtte(KANT_BANE, m.bane)]++; b.stopp[bøtte(KANT_STOPP, m.stopp)]++;
  for (const f of ['s5', 's11', 's25', 'gated', 'hopp', 'rawN', 'raw10', 'raw25', 'raw50']) b[f] += m[f];
  b.wkk = sumArr(b.wkk || nyKilder(), m.wkk);   // eldre døgn (v3) har ikke feltet
  b.wkå = sumArr(b.wkå || nyÅrsaker(), m.wkå);   // eldre lagrede døgn har ikke feltet
  const rett = m.bane > 0 ? Math.min(1, netto / m.bane) : 1;
  (b.rett || (b.rett = nyHist(KANT_RETT)))[bøtte(KANT_RETT, rett)]++; (b.sg || (b.sg = nyHist(KANT_SG)))[bøtte(KANT_SG, m.sg)]++;
  _dirty = true;
}
function rull(nå) {
  if (_min && nå - _min.start >= MINUTT_MS) {
    const ferdig = _min;   // minuttets egne fikser (≥ MIN_FIKSER_MINUTT) avgjør om det teller; et hull etterpå gjør det ikke ugyldig
    _min = nyMin(nå);
    foldMinutt(ferdig, nå);
  }
  if (!_min) _min = nyMin(nå);
  if (_timer == null && typeof setTimeout === 'function') _timer = setTimeout(skriv, FLUSH_MS);
}

/** Rå levert fiks. Leser bare avstand og nøyaktighet; ingenting bevares. */
export function driftRå(coords, nå) {
  try {
    if (!coords || !Number.isFinite(nå) || !maalingAktiv(nå)) return;
    bind(); rull(nå);
    const d = dagFor(nå), m = _min;
    if (Number.isFinite(coords.accuracy)) d.acc[bøtte(KANT_ACC, coords.accuracy)]++;
    m.n++;
    const p = { lat: coords.latitude, lon: coords.longitude, nå };
    if (_forrigeRå && nå - _forrigeRå.nå <= AVBRUDD_MS && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
      const s = metresBetween(_forrigeRå, p); m.rawN++; if (s > 10) m.raw10++; if (s > 25) m.raw25++; if (s > 50) m.raw50++;
    }
    _forrigeRå = p; _dirty = true;
  } catch { /* målingen må aldri påvirke GPS-behandlingen */ }
}
/** Akseptert (filtrert) posisjon, `state.homeLL`. */
export function driftAkseptert(lat, lon, nå) {
  try {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(nå) || !maalingAktiv(nå)) return;
    rull(nå); const m = _min, p = { lat, lon, nå };
    if (!m.første) m.første = p;
    if (_forrigeAkseptert && nå - _forrigeAkseptert.nå <= AVBRUDD_MS) { const s = metresBetween(_forrigeAkseptert, p); m.bane += s; if (s > 5) m.s5++; if (s > 11) m.s11++; if (s > 25) m.s25++;
      // Fart-skifter (sakte ↔ rask) mellom to aksepterte posisjoner: grunnlag for stopp-og-start (buss/lysstopp) mot jevn gange. Bare en teller.
      const dtS = (nå - _forrigeAkseptert.nå) / 1000;
      if (dtS >= 0.5) { const v = s / dtS, t = v < SAKTE_MPS ? 'sakte' : v > RASK_MPS ? 'rask' : null; if (t) { if (_fartTilstand && _fartTilstand !== t) m.sg++; _fartTilstand = t; } } }
    else _fartTilstand = null;
    m.siste = p; _forrigeAkseptert = p; _dirty = true;
  } catch { /* */ }
}
/** Hendelser appen faktisk utløste: 'walkKey' (nytt gangrutekall), 'stopp' (stoppoppslag), 'forkastet' (acc-porten), 'hopp' (holdt tilbake). */
export function driftHendelse(type, nå = Date.now(), årsak = null, kilde = 'ukjent') {
  try {
    if (!maalingAktiv(nå)) return;
    rull(nå); const m = _min;
    if (type === 'walkKey') { m.wk++; const i = ÅRSAKER.indexOf(årsak); if (i >= 0) { m.wkå[i]++; const kk = KILDER.indexOf(kilde); m.wkk[(kk >= 0 ? kk : KILDER.indexOf('ukjent')) * ÅRSAKER.length + i]++; } } else if (type === 'stopp') m.stopp++; else if (type === 'forkastet') m.gated++; else if (type === 'hopp') m.hopp++;
    _dirty = true;
  } catch { /* */ }
}

/** Samtykke endret: nullstill pågående minutt (porten er delt med fikstakt, som ugyldiggjør bufferen). */
export function oppdaterDrift() { nullstill(); }
export function slettDrift() {
  _dager = []; _dirty = false; nullstill();
  if (_timer != null && typeof clearTimeout === 'function') { clearTimeout(_timer); _timer = null; }
  try { storage.remove(KEY); } catch { /* */ }
}
export function skrivDrift() { skriv(); }
export function _nullstillDriftMinne() { _dager = null; _dirty = false; _timer = null; nullstill(); }

const sumArr = (a, b) => a.map((x, i) => x + (b[i] || 0));
const tot = h => h.reduce((x, y) => x + y, 0);
const NETTO_NAVN = ['under 5 m', '5–15 m', '15–50 m', '50–200 m', 'over 200 m'];
const avr = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
/** Måleresultatet som JSON. Tabell per netto-forflytning; «stille» = under 15 m per minutt. Ingen koordinater, ingen tidspunkt, ingen enkeltminutter. */
export function driftStatistikk(nå = Date.now()) {
  const dager = pruneFikstakt(les(), nå), plattformer = [...new Set(dager.map(d => d.plattform))];
  const tabell = {};
  for (let i = 0; i < 5; i++) {
    const rader = dager.map(d => d.b[String(i)]).filter(Boolean);
    const T = rader.reduce((a, r) => ({ n: a.n + r.n, fiks: a.fiks + r.fiks, wk: sumArr(a.wk, r.wk), bane: sumArr(a.bane, r.bane), stopp: sumArr(a.stopp, r.stopp),
      s5: a.s5 + r.s5, s11: a.s11 + r.s11, s25: a.s25 + r.s25, gated: a.gated + r.gated, hopp: a.hopp + r.hopp, rawN: a.rawN + r.rawN, raw10: a.raw10 + r.raw10, raw25: a.raw25 + r.raw25, raw50: a.raw50 + r.raw50, wkå: sumArr(a.wkå, r.wkå || nyÅrsaker()), wkk: sumArr(a.wkk, r.wkk || nyKilder()), rett: sumArr(a.rett, r.rett || nyHist(KANT_RETT)), sg: sumArr(a.sg, r.sg || nyHist(KANT_SG)) }), nyBucket());
    const n = T.n;
    tabell[NETTO_NAVN[i]] = { antallMinutter: n, snittPerMinutt: n ? { fikser: avr(T.fiks / n, 1), steg5m: avr(T.s5 / n, 2), steg11m: avr(T.s11 / n, 2), steg25m: avr(T.s25 / n, 2), walkKeyEndringer: avr(T.wk.reduce((s, x, j) => s + x * [0, 1, 2, 4, 8, 11][j], 0) / n, 2), stoppoppslag: avr(T.stopp.reduce((s, x, j) => s + x * [0, 1, 2, 3][j], 0) / n, 2), forkastetAvNøyaktighetsporten: avr(T.gated / n, 2), hoppHoldtTilbake: avr(T.hopp / n, 3) } : null,
      andelMinutterMedMinstEnWalkKeyEndring: n ? avr(1 - T.wk[0] / n) : null, andelMinutterMedMinstEttStoppoppslag: n ? avr(1 - T.stopp[0] / n) : null,
      andelRåStegOver: T.rawN ? { '10m': avr(T.raw10 / T.rawN), '25m': avr(T.raw25 / T.rawN), '50m': avr(T.raw50 / T.rawN) } : null,
      walkKeyÅrsaker: Object.fromEntries(ÅRSAKER.map((a, j) => [a, T.wkå[j]])),
      walkKeyÅrsakerPerSkjerm: Object.fromEntries(KILDER.map((kk, i) => [kk, Object.fromEntries(ÅRSAKER.map((a, j) => [a, T.wkk[i * ÅRSAKER.length + j]]))])),
      histogrammer: { walkKeyPerMinutt: T.wk, banelengdePerMinutt: T.bane, stoppoppslagPerMinutt: T.stopp, rettlinjethetPerMinutt: T.rett, fartSkifterPerMinutt: T.sg } };
  }
  const acc = dager.reduce((a, d) => sumArr(a, d.acc), nyHist(KANT_ACC));
  return {
    type: 'gps-drift', versjon: 4,   // 4: walkKey-årsaker per skjerm (auto/tavle/valgt), TILBAKE foran MÅL; 3: rettlinjethet og fart-skifter per minutt (histogrammer); 2: walkKeyÅrsaker per bøtte (kategorier, ingen koordinater)
    merknader: ['Måling i FORGRUNNEN (GPS-watchen stoppes i bakgrunnen).', 'pos.timestamp er ikke validert på faktiske iOS- og Android-enheter.',
      'Måler hva appen FAKTISK gjorde ved drift, ikke om endringene var riktige; «stille» skilles bare grovt via minuttets netto forflytning.',
      'Bare tellere og histogrammer per døgn; ingen koordinater, enkeltminutter, klokkeslett eller rekkefølge er lagret eller eksportert.', 'Minutter med færre enn ' + MIN_FIKSER_MINUTT + ' fikser er forkastet.'],
    dager: dager.map(d => d.dag), antallDager: dager.length, plattformer,
    minutterForkastet: dager.reduce((s, d) => s + d.minForkastet, 0),
    kanter: { nettoForflytningM: KANT_NETTO, walkKeyPerMinutt: KANT_WK, banelengdeM: KANT_BANE, rettlinjethet: KANT_RETT, fartSkifterPerMinutt: KANT_SG, stoppoppslagPerMinutt: KANT_STOPP, nøyaktighetM: KANT_ACC },
    nøyaktighet: { n: tot(acc), histogram: acc },
    perNettoForflytning: tabell,
  };
}
/** Én rad per lagret felt (invarianten: alt som lagres vises). */
export function driftRader(nå = Date.now()) {
  const dager = pruneFikstakt(les(), nå), bs = dager.flatMap(d => Object.values(d.b));
  const sum = f => bs.reduce((a, b) => a + (b[f] || 0), 0);
  const v = { dag: dager.map(d => d.dag).join(', ') || '–', plattform: [...new Set(dager.map(d => d.plattform))].join(', ') || '–', acc: tot(dager.reduce((a, d) => sumArr(a, d.acc), nyHist(KANT_ACC))) + ' målinger',
    minForkastet: dager.reduce((s, d) => s + d.minForkastet, 0), b: sum('n') + ' minutter' };
  const rad = Object.keys(DRIFT_FELT).map(k => ({ felt: k, navn: DRIFT_FELT[k], verdi: String(v[k]) }));
  for (const f of Object.keys(DRIFT_BUCKET_FELT)) rad.push({ felt: 'b.' + f, navn: DRIFT_BUCKET_FELT[f], verdi: String(Array.isArray(bs[0] && bs[0][f]) ? bs.reduce((a, b) => a + tot(b[f]), 0) : sum(f)) });
  return rad;
}
