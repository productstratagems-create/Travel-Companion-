/**
 * DE TO REISEOPPGAVENE: MOT SENTRUM OG HJEMOVER (v1.218.287).
 *
 * Plangrunnlaget steg 1 (docs/plangrunnlag.md): «Isoler og beskytt dagens
 * Mot sentrum og Hjemover.» Dette er personlige reiseoppgaver med et definert
 * mål — ikke kategorier i en generell algoritme for reisemuligheter. Hver har
 * ÉN inngang her; views/auto.js bygger konteksten og viser resultatet.
 *
 *   motSentrum(retninger, ktx)  → { oppgave, retninger, beste }
 *   hjemover(retninger, ktx)    → { oppgave, retninger, beste }
 *
 * Felles beregning (rekker du den, stoppene videre) ligger i reiseberegning.js
 * og kjenner ikke disse oppgavene. Ny mulighetsoppdagelse (lokalt, regionalt,
 * nasjonalt) skal ligge ved siden av, og skal ikke kunne endre resultatet her
 * — det bindes av tests/reiseoppgaver.test.js.
 *
 * Kontekst (ktx), alle felt valgfrie:
 *   her        { lat, lon } — stoppet tavla er hentet for
 *   fraNavn    navnet på det stoppet (stoppene videre leses derfra)
 *   gang       min å gå dit, eller null (ingen posisjon: alt rekkes)
 *   nå         ms
 *   hjemListe  hjemover-stoppene [{ id, name }] (hjemStopp)
 *   hjemSøk    { etapper, gange } — reisesøket hjem for stoppet, når det finnes
 *   reiser     tripPatterns fra der du er til sentrum (reisesøket), når det finnes
 * Rene funksjoner.
 */
import { centreward } from './api/centre.js';
import { hjemDom } from './hjemover.js';
import { gårMot } from './reisekontekst.js';
import { stoppVidere } from './reiseberegning.js';
import { besteFraReiser } from './reiseTil.js';
import { retningMotFlyplass } from './api/flyplasser.js';

export const MOT_SENTRUM = 'mot';
export const HJEMOVER = 'hjem';
/** «Dine snarveier» — de personlige reiseoppgavene, i fast rekkefølge (steg 1b). */
export const SNARVEIER = [MOT_SENTRUM, HJEMOVER];

/**
 * Retningene én snarvei slipper gjennom. Dommene kommer inn som funksjoner
 * (gårMotSentrum/hjemoverDom bundet til konteksten i presentasjonslaget), så
 * utvalget og beregningen er samme regel overalt. Ren.
 */
export function iSnarvei(retninger, valg, erMot, erHjem) {
  if (valg === MOT_SENTRUM) return (retninger || []).filter(d => erMot(d));
  if (valg === HJEMOVER) return (retninger || []).filter(d => erHjem(d));
  return [];
}

/** Går retningen mot sentrum? Dømt etter turen du faktisk tar. */
export function gårMotSentrum(d, ktx = {}) {
  return retningDom(d, ktx) === 'mot';
}

/**
 * Dommen over en retning: 'mot' (går mot sentrum), 'ukjent' (turens stoppliste mangler — vi VET ikke, v1.218.515) eller null (går ikke mot sentrum / sentrum ikke kjent her).
 * Før lå «ukjent» under «andre retninger», og T3 fra Mortensrud forsvant fra «mot sentrum» uten at noe sa det.
 */
export function retningDom(d, ktx = {}) {
  const fram = stoppVidere(d, ktx.fraNavn, ktx.gang ?? null, ktx.nå);
  if (!fram || !fram.length) return 'ukjent';
  return centreward(ktx.her || null, fram, ktx.senter || null) === 'mot' ? 'mot' : null;
}

/**
 * FLYPLASS (v1.218.557): dommen over en retning mot den nærmeste flyplassen (`ktx.flyplass`, fra `nærmesteFlyplass(her)`): 'mot' | 'ukjent' (stoppliste mangler) | null.
 * Samme regel som mot sentrum (`retningMotPunkt`), flyplassens grenser. Uten flyplass i nærheten: null (ingen påstand, ingen chip).
 */
export function flyDom(d, ktx = {}) {
  if (!ktx.flyplass) return null;
  const fram = stoppVidere(d, ktx.fraNavn, ktx.gang ?? null, ktx.nå);
  if (!fram || !fram.length) return 'ukjent';
  return retningMotFlyplass(ktx.her || null, fram, ktx.flyplass) === 'mot' ? 'mot' : null;
}

/** Retningene som går mot flyplassen — og de vi ikke vet retningen på (ukjent filtreres aldri bort). `fly` = dommen per retning (flyDom). Ren. */
export function iFlyplass(retninger, fly) {
  return (retninger || []).filter(d => { const f = fly(d); return f === 'mot' || f === 'ukjent'; });
}

/**
 * JOBBOVER (v1.218.608): likeverdig personlig kontekst ved siden av hjemover (src/reisekontekst.js). Direkte treff: retningen kjører videre til et av jobbstoppene (`ktx.jobbListe`).
 * Ingen bytteforslag ennå (reisesøk for jobb kommer i en senere skive) — da påstår vi ikke mer enn det vi vet. Ren.
 */
export const JOBBOVER = 'jobb';
export function jobboverDom(d, ktx = {}) {
  const liste = ktx.jobbListe;
  if (!liste || !liste.length) return false;
  return gårMot(stoppVidere(d, ktx.fraNavn, ktx.gang ?? null, ktx.nå), liste);
}
/** Retningene som kjører videre til et jobbstopp. `jobb` = dommen per retning (jobboverDom). */
export function iJobbover(retninger, jobb) { return (retninger || []).filter(d => jobb(d)); }

/** Går retningen hjemover, og eventuelt med bytte? { hjem, bytte } */
export function hjemoverDom(d, ktx = {}) {
  const liste = ktx.hjemListe;
  if (!liste || !liste.length) return { hjem: false, bytte: null };
  const fram = stoppVidere(d, ktx.fraNavn, ktx.gang ?? null, ktx.nå);
  const l = (d && d.lines && d.lines[0]) || {};
  const s = ktx.hjemSøk || null;
  return hjemDom(l.id, fram, liste, s && s.etapper, s && s.gange);
}

/**
 * MOT SENTRUM: retningene som går dit, og beste påstigning — slik Entur velger
 * den (tidligst framme, gangen medregnet), når reisesøket har svart.
 */
export function motSentrum(retninger, ktx = {}) {
  const r = (retninger || []).filter(d => gårMotSentrum(d, ktx));
  return { oppgave: MOT_SENTRUM, retninger: r, beste: Array.isArray(ktx.reiser) ? besteFraReiser(ktx.reiser, ktx.nå) : null };
}

/**
 * BESTE PÅSTIGNING HJEM (v1.218.631, plangrunnlaget åpent spørsmål 3): første etappe av det raskeste reisesøk-forslaget hjem (`hjemRaskest`, lagret som `hjemSøk.raskest`), på samme form som `besteFraReiser`: { id, name, ank }. Null uten søk, uten stopp-id, eller når gange alene er raskest (hjemRaskest gir da null). Ren.
 */
export function besteHjem(hjemSøk) {
  const rk = hjemSøk && hjemSøk.raskest;
  if (!rk || !rk.fraId) return null;
  return { id: rk.fraId, name: rk.fraNavn || '', lat: rk.lat, lon: rk.lon, ank: Number.isFinite(rk.framme) ? rk.framme : null };
}

/**
 * HJEMOVER: retningene som når et hjemover-stopp (eventuelt via bytte), og
 * beste påstigning slik reisesøket hjem velger den (som mot sentrum). Uten
 * søk er `beste` null, og overskriften følger telleregelen.
 */
export function hjemover(retninger, ktx = {}) {
  const r = (retninger || []).filter(d => hjemoverDom(d, ktx).hjem);
  return { oppgave: HJEMOVER, retninger: r, beste: besteHjem(ktx.hjemSøk) };
}
