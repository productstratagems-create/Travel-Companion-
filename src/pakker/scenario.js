/**
 * SCENARIO (B1): alt en pakke avhenger av, samlet og validert ett sted. Grenser, søkeområder og retursøk er scenarioverdier — ikke globale
 * innstillinger — og hele scenarioet (med hva som er standard og hva som er overstyrt) følger resultatet.
 */
import { ANTAKELSER, STANDARD_GRENSER, GRENSE_BEGRUNNELSE } from './konstanter.js';
import { STANDARD_UTVALG } from './utvalg.js';

export const STANDARD_LUNSJ = Object.freeze({
  radiusM: 600,                                                    // som B0 (rundt opplevelse A), nå også rundt stoppene
  områder: Object.freeze(['opplevelse', 'holdeplass1', 'holdeplass2']),
  maksKontroll: 6,                                                 // høyst så mange kandidater får gangrute-kontroll (Valhalla-kall)
  søk: 'behovsstyrt',                                              // B2: lunsjsøket kjøres først når planleggingen når lunsjen; 'alltid' = B1 (bare til sammenligning)
});
export const STANDARD_RETUR = Object.freeze({ vinduerMin: Object.freeze([0, 45, 90, 180]), antallPerSøk: 5 });

const POSITIV = ['maksGangMin', 'gangbufferMin'];
function sjekk(navn, v, { heltall = false, min0 = false } = {}) {
  if (!Number.isFinite(v) || (min0 ? v < 0 : v <= 0) || (heltall && !Number.isInteger(v))) throw new RangeError('UGYLDIG_SCENARIO: ' + navn + ' = ' + v);
}
/** Bygger et frosset scenario. Ugyldige verdier kaster (en feil grense må aldri bli «ingen grense» i det stille). */
export function lagScenario(o = {}) {
  const { start, tidligst, senest } = o;
  if (!start || !Number.isFinite(start.lat) || !Number.isFinite(start.lon)) throw new RangeError('UGYLDIG_SCENARIO: start');
  if (!Number.isFinite(tidligst) || !Number.isFinite(senest) || senest <= tidligst) throw new RangeError('UGYLDIG_SCENARIO: tidsramme');
  const grenser = { ...STANDARD_GRENSER, ...(o.grenser || {}) };
  for (const k of Object.keys(STANDARD_GRENSER)) sjekk('grenser.' + k, grenser[k]);
  const lunsj = { ...STANDARD_LUNSJ, ...(o.lunsj || {}) };
  if (!['behovsstyrt', 'alltid'].includes(lunsj.søk)) throw new RangeError('UGYLDIG_SCENARIO: lunsj.søk');
  sjekk('lunsj.radiusM', lunsj.radiusM); sjekk('lunsj.maksKontroll', lunsj.maksKontroll, { heltall: true });
  if (!Array.isArray(lunsj.områder) || !lunsj.områder.length || lunsj.områder.some(x => !STANDARD_LUNSJ.områder.includes(x))) throw new RangeError('UGYLDIG_SCENARIO: lunsj.områder');
  const utvalg = { ...STANDARD_UTVALG, ...(o.utvalg || {}) };
  for (const k of Object.keys(STANDARD_UTVALG)) sjekk('utvalg.' + k, utvalg[k], { heltall: true });
  const retur = { ...STANDARD_RETUR, ...(o.retur || {}) };
  if (!Array.isArray(retur.vinduerMin) || !retur.vinduerMin.length || retur.vinduerMin.some(v => !Number.isFinite(v) || v < 0)) throw new RangeError('UGYLDIG_SCENARIO: retur.vinduerMin');
  sjekk('retur.antallPerSøk', retur.antallPerSøk, { heltall: true });
  const antall = o.antallOpplevelser ?? 2, måltid = o.måltid ?? 'lunsj';
  if (![1, 2, 3].includes(antall)) throw new RangeError('UGYLDIG_SCENARIO: antallOpplevelser = ' + antall);
  if (!['lunsj', 'ingen'].includes(måltid)) throw new RangeError('UGYLDIG_SCENARIO: måltid = ' + måltid);
  const s = { start, tidligst, senest, dato: o.dato ?? null, maksGangMin: o.maksGangMin ?? ANTAKELSER.maksGangMin, gangbufferMin: o.gangbufferMin ?? ANTAKELSER.gangbufferMin,
    gangtempo: o.gangtempo ?? ANTAKELSER.gangtempo, antallOpplevelser: antall, måltid, måltidMin: o.måltidMin ?? ANTAKELSER.måltidMin, grenser, lunsj, retur, utvalg };
  for (const k of POSITIV) sjekk(k, s[k]);
  const overstyrt = [...Object.keys(o.utvalg || {}).filter(k => o.utvalg[k] !== STANDARD_UTVALG[k]).map(k => 'utvalg.' + k), ...Object.keys(o.grenser || {}).filter(k => o.grenser[k] !== STANDARD_GRENSER[k]).map(k => 'grenser.' + k), ...Object.keys(o.lunsj || {}).filter(k => JSON.stringify(o.lunsj[k]) !== JSON.stringify(STANDARD_LUNSJ[k])).map(k => 'lunsj.' + k),
    ...(o.antallOpplevelser != null && o.antallOpplevelser !== 2 ? ['antallOpplevelser'] : []), ...(o.måltid != null && o.måltid !== 'lunsj' ? ['måltid'] : []), ...Object.keys(o.retur || {}).filter(k => JSON.stringify(o.retur[k]) !== JSON.stringify(STANDARD_RETUR[k])).map(k => 'retur.' + k), ...['maksGangMin', 'gangbufferMin', 'gangtempo', 'måltidMin'].filter(k => o[k] != null && o[k] !== ANTAKELSER[k === 'måltidMin' ? 'måltidMin' : k])];
  s.provenanse = { standardGrenser: STANDARD_GRENSER, begrunnelse: GRENSE_BEGRUNNELSE, overstyrt };
  return Object.freeze(s);
}
