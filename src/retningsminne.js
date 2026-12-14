/**
 * RETNINGSVALGETS MINNE (v1.218.518): hvor lenge et valg gjelder, og hva appen lærer av valgene. Ren — lagring og klokke injiseres.
 *  1. KORTLEVD VALG: «hjemover» eller «nært» valgt i går kveld skal ikke stå og tømme lista neste morgen uten at du vet det. Et valg gjelder i VALG_LEVETID_T timer
 *     (eller til du trykker «husk valget»); eldre, eller uten kjent alder, går tilbake til «alle».
 *  2. LÆRING (lokalt, ingen sporing): hvert valg av et formål logges (høyst LOGG_MAKS). Når det er minst LÆR_MIN_VALG valg i samme 2-timers vindu (±1) og samme dagtype,
 *     og ett formål har minst LÆR_ANDEL av dem, står det først i chip-raden. Bare REKKEFØLGE — aldri et forhåndsvalg (ro, ikke gjetting).
 * Tallene er hypoteser, ikke kalibrert mot ekte bruk (docs/retningschips.md).
 */
import { erHelgLik } from './dagtype.js';

export const VALG_LEVETID_T = 12;
export const LOGG_MAKS = 60;
export const LÆR_MIN_VALG = 5;
export const LÆR_ANDEL = 0.6;
const T = 3_600_000;

/** Gjelder et lagret valg fortsatt? `tid`: da det ble gjort (ms); `husk`: brukeren har bedt om at det huskes. Ukjent alder = utløpt. Ren. */
export function levende({ tid, husk, nå = Date.now() }) {
  if (husk) return true;
  return Number.isFinite(tid) && nå - tid >= 0 && nå - tid <= VALG_LEVETID_T * T;
}

const bøtte = ms => Math.floor(new Date(ms).getHours() / 2);
const passer = (e, nå) => { const d = Math.abs(e.b - bøtte(nå)); return !!e.h === erHelgLik(nå) && Math.min(d, 12 - d) <= 1; };

/** Legg et valg til loggen (nyeste sist, høyst LOGG_MAKS). Bare formål logges (ikke «alle»). Ren. */
export function leggTilLogg(logg, valg, nå = Date.now()) {
  const l = Array.isArray(logg) ? logg.filter(e => e && typeof e.v === 'string') : [];
  if (!valg || valg === 'alle') return l;
  return [...l, { v: valg, b: bøtte(nå), h: erHelgLik(nå), t: nå }].slice(-LOGG_MAKS);
}

/**
 * Rekkefølgen chipsene bør stå i NÅ: [formål, …] med det dominerende først, eller [] (ingen endring) uten nok data. Ren.
 * @returns {string[]}
 */
export function lærtRekkefølge(logg, nå = Date.now()) {
  const her = (Array.isArray(logg) ? logg : []).filter(e => e && typeof e.v === 'string' && Number.isFinite(e.b) && passer(e, nå));
  if (her.length < LÆR_MIN_VALG) return [];
  const tell = new Map(); her.forEach(e => tell.set(e.v, (tell.get(e.v) || 0) + 1));
  const rangert = [...tell.entries()].sort((a, b) => b[1] - a[1]);
  return rangert[0][1] / her.length >= LÆR_ANDEL ? [rangert[0][0]] : [];
}
