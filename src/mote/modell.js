/**
 * MØTEMODELLEN (v1.218.760): rene funksjoner som gjør reisesøk til forklarbare KOMPONENTER per deltaker og per møtested. Ingen totalscore (kravet: anbefalingen skal kunne
 * forklares); ingen nettverk, ingen DOM. Gjenbruker `reiseRader` (reisene → rader) og etappetidene; ingen egen ruteplanlegger. Reisesøk kommer fra kalleren (`reiser`).
 *
 * Tre begreper holdes fra hverandre, som ellers i appen:  ok (beregnet av kilden)  ·  ukjent (søket feilet/svarte tomt — vi vet ikke)  ·  umulig (BEKREFTET: ingen reise når fram innen fristen).
 */
import { reiseRader } from '../reiseTil.js';
import { legStart, legSlutt, framme } from '../etappetid.js';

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
export function deltakerKomponenter(tps, { klarMs, fristMs = null }) {
  if (!Array.isArray(tps)) return { status: STATUS.UKJENT, grunn: 'søket feilet' };
  const rader = reiseRader(tps, klarMs, null).filter(r => r.type === 'kollektiv' && r.tp);
  if (!rader.length) return { status: STATUS.UKJENT, grunn: 'ingen reiser i svaret' };
  const gyldige = Number.isFinite(fristMs) ? rader.filter(r => r.ank <= fristMs) : rader;
  if (!gyldige.length) return { status: STATUS.UMULIG, grunn: 'ingen reise rekker fram innen fristen', tidligstAnk: Math.min(...rader.map(r => r.ank)) };
  const valgt = Number.isFinite(fristMs) ? gyldige.reduce((a, b) => (legStart(b.tp.legs[0]) > legStart(a.tp.legs[0]) ? b : a)) : gyldige.reduce((a, b) => (b.ank < a.ank ? b : a));
  return komponenterAvRad(valgt, klarMs);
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
    samletVentMin: rader.reduce((s, d) => s + d.ventMin, 0), samletGangMin: rader.reduce((s, d) => s + d.k.gangMin, 0),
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

/** Opptil tre alternativer, hvert med grunnen til at det er med. Samme sted som vinner flere kriterier slås sammen; resten fylles opp etter «tidligst». */
export function alternativer(vurderte, maks = 3) {
  const ok = vurderte.filter(v => v.v.status === STATUS.OK);
  const valgt = new Map();
  for (const k of KRITERIER) {
    if (!ok.length) break;
    const best = ok.reduce((a, b) => (k.verdi(b.v) < k.verdi(a.v) ? b : a));
    const e = valgt.get(best.id) || { ...best, grunner: [] };
    e.grunner.push(k.tekst); valgt.set(best.id, e);
  }
  for (const x of [...ok].sort((a, b) => a.v.møteMs - b.v.møteMs)) { if (valgt.size >= maks) break; if (!valgt.has(x.id)) valgt.set(x.id, { ...x, grunner: ['neste tidligste'] }); }
  return [...valgt.values()].slice(0, maks).sort((a, b) => a.v.møteMs - b.v.møteMs);
}
