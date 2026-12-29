/**
 * MØTEMODELLEN (v1.218.760): rene funksjoner som gjør reisesøk til forklarbare KOMPONENTER per deltaker og per møtested. Ingen totalscore (kravet: anbefalingen skal kunne
 * forklares); ingen nettverk, ingen DOM. Gjenbruker `reiseRader` (reisene → rader) og etappetidene; ingen egen ruteplanlegger. Reisesøk kommer fra kalleren (`reiser`).
 *
 * Tre begreper holdes fra hverandre, som ellers i appen:  ok (beregnet av kilden)  ·  ukjent (søket feilet/svarte tomt — vi vet ikke)  ·  umulig (BEKREFTET: ingen reise når fram innen fristen).
 */
import { reiseRader, GÅ_MAKS_MIN } from '../reiseTil.js';
import { legStart, legSlutt, framme } from '../etappetid.js';
import { SPEED_MPN } from '../walkSpeed.js';

export const MIN = 60_000;
export const STATUS = Object.freeze({ OK: 'ok', UKJENT: 'ukjent', UMULIG: 'umulig' });
const min = ms => Math.round(ms / MIN);

/** Tynneste byttemargin i en reise (minutter): tid mellom to kollektivetapper minus gangen imellom. null uten bytte. */
export function byttemargin(tp) {
  const legs = (tp && tp.legs) || [];
  const kol = legs.filter(l => l.mode && l.mode !== 'foot');
  let m = null;
  for (let i = 0; i + 1 < kol.length; i++) {
    const a = legs.indexOf(kol[i]), b = legs.indexOf(kol[i + 1]);
    const gap = legStart(kol[i + 1]) - legSlutt(kol[i]);
    const gang = legs.slice(a + 1, b).filter(l => l.mode === 'foot').reduce((s, l) => s + Math.max(0, legSlutt(l) - legStart(l) || 0), 0);
    if (Number.isFinite(gap)) { const v = min(gap - gang); m = m == null ? v : Math.min(m, v); }
  }
  return m;
}

/** En rad (fra `reiseRader`) → komponentene for én person. `klarMs` = når personen kan begynne å gå. */
export function komponenterAvRad(rad, klarMs) {
  const tp = rad.tp, legs = (tp && tp.legs) || [];
  const start = legStart(legs[0]), kol = legs.find(l => l.mode && l.mode !== 'foot');
  return {
    status: STATUS.OK, ank: rad.ank, gåKl: start, avgKl: kol ? legStart(kol) : null, reiseMin: min(rad.ank - start),
    gangMin: rad.gangMin, bytter: rad.bytter, linjer: rad.linjer.map(l => l.kode), fra: rad.fra || null, margin: byttemargin(tp),
    startMargin: min(start - klarMs),   // hvor lenge du har før du MÅ gå (≥ 0)
  };
}

/**
 * Valget for én person mot ett møtested. Uten frist: den som er framme tidligst. Med frist: den som går SENEST og fortsatt er framme innen fristen (minst venting).
 * @param tps reisesøket (tripPatterns) eller null når søket feilet · @returns komponenter med `status`
 */
export const OMVEI_GANG = 1.3;   // luftlinje → gangvei, som src/geo.js
export function deltakerKomponenter(tps, { klarMs, fristMs = null, fristSøk = null, avstandM = null, gangMpm = SPEED_MPN.middels }) {
  if (!Array.isArray(tps)) return { status: STATUS.UKJENT, grunn: 'søket feilet' };
  const medFrist = Number.isFinite(fristMs);
  const rader = reiseRader(tps, klarMs, null).filter(r => r.type === 'kollektiv' && r.tp);
  const fot = gangAlene(tps, klarMs, fristMs) || gangAnslag(avstandM, gangMpm, klarMs, fristMs);
  if (!rader.length && !fot) return { status: STATUS.UKJENT, grunn: 'ingen reiser i svaret' };
  const gyldige = medFrist ? rader.filter(r => r.ank <= fristMs) : rader;
  const valgt = !gyldige.length ? null : medFrist ? gyldige.reduce((a, b) => (legStart(b.tp.legs[0]) > legStart(a.tp.legs[0]) ? b : a)) : gyldige.reduce((a, b) => (b.ank < a.ank ? b : a));
  const kol = valgt ? komponenterAvRad(valgt, klarMs) : null;
  // Gange alene velges bare når den er innen GÅ_MAKS_MIN og ikke lengre enn kollektivreisen (én regel, her).
  const k = fot && (!kol || fot.reiseMin <= kol.reiseMin) ? fot : kol;
  if (!k) return { status: STATUS.UMULIG, grunn: 'ingen reise rekker fram innen fristen', tidligstAnk: rader.length ? Math.min(...rader.map(r => r.ank)) : null };
  return fristSøk ? { ...k, fristSøk } : k;
}

/** Entur svarer ofte uten rene gangreiser. Da: anslag fra luftlinja (`avstandM`, meter) × OMVEI_GANG / gangfart (m/min). Merket `anslag` og sagt som «ca.» i visningen. */
function gangAnslag(avstandM, gangMpm, klarMs, fristMs) {
  if (!Number.isFinite(avstandM) || !(gangMpm > 0)) return null;
  const mins = Math.ceil(avstandM * OMVEI_GANG / gangMpm);
  if (mins > GÅ_MAKS_MIN) return null;
  const k = gangKomponent(mins * MIN, klarMs, fristMs);
  return k && { ...k, anslag: true };
}

/** Korteste reise som bare er gange (alle ben `foot`), innen GÅ_MAKS_MIN. Med frist går du `frist − varighet` (gange kan starte når som helst, men ikke før `klarMs`). */
function gangAlene(tps, klarMs, fristMs) {
  let best = null;
  for (const tp of tps) {
    const legs = (tp && tp.legs) || [];
    if (!legs.length || legs.some(l => !l.mode || l.mode !== 'foot')) continue;
    const dur = legSlutt(legs[legs.length - 1]) - legStart(legs[0]);
    if (!Number.isFinite(dur) || dur < 0 || min(dur) > GÅ_MAKS_MIN) continue;
    if (!best || dur < best) best = dur;
  }
  return best == null ? null : gangKomponent(best, klarMs, fristMs);
}
function gangKomponent(best, klarMs, fristMs) {
  const gå = Number.isFinite(fristMs) ? fristMs - best : klarMs;
  if (gå < klarMs) return null;
  return { status: STATUS.OK, ank: gå + best, gåKl: gå, avgKl: null, reiseMin: min(best), gangMin: min(best), bytter: 0, linjer: [], fra: null, margin: null, startMargin: min(gå - klarMs), tilFots: true };
}

/** Gruppen mot ett møtested. Aldri en totalscore: hvert tall står for seg. */
export function vurderKandidat(deltakere, { fristMs = null } = {}) {
  const ukjente = deltakere.filter(d => d.k.status === STATUS.UKJENT), umulige = deltakere.filter(d => d.k.status === STATUS.UMULIG);
  if (umulige.length) return { status: STATUS.UMULIG, umulige: umulige.map(d => d.navn), deltakere };
  if (ukjente.length) return { status: STATUS.UKJENT, ukjente: ukjente.map(d => d.navn), deltakere };
  const møteMs = Number.isFinite(fristMs) ? fristMs : Math.max(...deltakere.map(d => d.k.ank));
  const rader = deltakere.map(d => ({ ...d, ventMin: min(møteMs - d.k.ank) }));
  const marginer = deltakere.map(d => d.k.margin).filter(Number.isFinite);
  return {
    status: STATUS.OK, deltakere: rader, møteMs,
    lengsteReiseMin: Math.max(...rader.map(d => d.k.reiseMin)), samletReiseMin: rader.reduce((s, d) => s + d.k.reiseMin, 0),
    samletVentMin: rader.reduce((s, d) => s + d.ventMin, 0), samletTidMin: rader.reduce((s, d) => s + d.k.reiseMin + d.ventMin, 0),   // fra hver går til møtet: reise + venting (én definisjon)
    samletGangMin: rader.reduce((s, d) => s + d.k.gangMin, 0),
    bytterTotalt: rader.reduce((s, d) => s + d.k.bytter, 0), tynnesteMargin: marginer.length ? Math.min(...marginer) : null,
    tynnesteStartMargin: Math.min(...rader.map(d => d.k.startMargin)),
  };
}

/** De navngitte rangeringene. Hver er ett kriterium, ikke en blanding. */
export const KRITERIER = Object.freeze([
  { id: 'tidligst', tekst: 'tidligst felles ankomst', verdi: v => v.møteMs },
  { id: 'kortest', tekst: 'korteste lengste reise', verdi: v => v.lengsteReiseMin },
  { id: 'tryggest', tekst: 'tryggest margin', verdi: v => -(v.tynnesteMargin == null ? 999 : v.tynnesteMargin) },
]);

/** Med frist er alle felles ankomst lik fristen: «tidligst» er en uavgjort og byttes mot «minst samlet tid underveis» (reise + venting; v767 — bare venting valgte steder med 55–58 min reise). */
export function kriterierFor(frist) { return frist ? KRITERIER.map(k => (k.id === 'tidligst' ? { id: 'tid', tekst: 'minst samlet tid underveis', verdi: v => v.samletTidMin } : k)) : KRITERIER; }

/** Opptil tre alternativer, hvert med grunnen til at det er med. Samme sted som vinner flere kriterier slås sammen; resten fylles opp etter «tidligst» (med frist: etter minst venting). */
export function alternativer(vurderte, maks = 3, { frist = false } = {}) {
  const ok = vurderte.filter(v => v.v.status === STATUS.OK);
  const valgt = new Map();
  for (const k of kriterierFor(frist)) {
    if (!ok.length) break;
    const best = ok.reduce((a, b) => (k.verdi(b.v) < k.verdi(a.v) ? b : a));
    const e = valgt.get(best.id) || { ...best, grunner: [] };
    e.grunner.push(k.tekst); valgt.set(best.id, e);
  }
  const rang = frist ? (a, b) => a.v.samletTidMin - b.v.samletTidMin : (a, b) => a.v.møteMs - b.v.møteMs;
  for (const x of [...ok].sort(rang)) { if (valgt.size >= maks) break; if (!valgt.has(x.id)) valgt.set(x.id, { ...x, grunner: [frist ? 'neste minste tid underveis' : 'neste tidligste'] }); }
  return [...valgt.values()].slice(0, maks).sort(rang);
}
