/**
 * HVOR I REISEN ER DU? — fasen mellom «anbefalt» og «ombord» (v1.218.597). Ren, over det kontekst.js allerede vet: retningen mot stoppet (`retningTil`: mot|fra|staar|null,
 * bygd på bevegelse + stoppforhold), nærhet til stoppet og om turen er bekreftet. Appen TOLKER (ingen spørsmål): ingen faser uten et godt grunnlag; grå/ukjent posisjon gir ingen påstand.
 *
 *   ombord       turen er bekreftet (ombordModus)
 *   venter       ved stoppet (≤ AT_STOP_M) og avgangen er ikke gått
 *   på vei       beveger deg mot anbefalt avgangs stopp
 *   orienterer   alt annet (står, går bort, ukjent) — ingen påstand om hva du skal
 *
 * v1.218.614 (S2a): NÆRHET ALENE ER IKKE NOK. `venter` krever at du står stille (`bevegelse`) ved stoppet og ikke er i kjøretøy; et kjøretøy (`modus` vehicle eller `transit` onboard) gir aldri `venter`/`på vei`
 * (en buss som passerer stoppet er ikke deg til fots). `transit` «uncertain» ALENE er ikke en vakt: ved stoppet mens bussen kommer er «tvil» normalt, og vakten ville tatt bort nettopp den ventende.
 * Innenfor AT_STOPP_M kan retningen ikke avgjøres (stoppRelasjon sier `ved` før den ser på bevegelse): beveger du deg der, sier appen ingenting (orienterer) — å gå forbi og å gå siste biten er ikke til å skille.
 * Kjent begrensning: å STÅ STILLE nær stoppet er ikke det samme som å VENTE på avgangen (kafé 100 m unna gir `venter`); kortets «Ved X» sier det samme.
 * `distM` er GANGDISTANSE til radens påstigningspunkt (`gangTil.dist`, perrong på stasjon) — ikke luftlinjen som `stoppRelasjon` bruker; ulike mål, samme regel «ved stoppet» (AT_STOP_M).
 *
 * `tillit` er bevisets styrke (0–1), ikke en sannsynlighet; hysterese (ro) legges på av kalleren (`roligVerdi`). Tersklene er hypoteser, ikke målt på ekte turer.
 */
import { roligVerdi } from './ui/kartHysterese.js';

export const FASER = Object.freeze(['orienterer', 'på vei', 'venter', 'ombord']);

/**
 * @param {{bevegelse?:'moving'|'stationary'|'unknown', modus?:'walking'|'vehicle'|'unknown', transit?:'onboard'|'uncertain'|'unknown', ombord:boolean, harAnbefalt:boolean, distM:number|null, atStoppM:number, retning:'mot'|'fra'|'staar'|null, posGrå:boolean, minTilAvgang:number|null}} i
 * @returns {{fase:string, tillit:number, bevis:string[]}}
 */
export function kontekstFase(i) {
  const ingen = (bevis) => ({ fase: 'orienterer', tillit: 0, bevis });
  if (i.ombord) return { fase: 'ombord', tillit: 1, bevis: ['turen er bekreftet'] };
  if (!i.harAnbefalt) return ingen(['ingen anbefalt avgang']);
  if (i.posGrå) return ingen(['posisjonen er gammel eller ukjent']);
  if (Number.isFinite(i.minTilAvgang) && i.minTilAvgang < -1) return ingen(['avgangen er gått']);
  if (i.modus === 'vehicle' || i.transit === 'onboard') return ingen(['ser ut som du er i kjøretøy']);
  if (Number.isFinite(i.distM) && Number.isFinite(i.atStoppM) && i.distM <= i.atStoppM) {
    if (i.bevegelse === 'stationary') return { fase: 'venter', tillit: 0.9, bevis: ['står stille ved stoppet (' + Math.round(i.distM) + ' m)'] };
    if (i.bevegelse === 'moving' && i.retning === 'mot') return { fase: 'på vei', tillit: 0.7, bevis: ['beveger deg mot stoppet'] };
    return ingen([i.bevegelse === 'moving' ? 'beveger deg nær stoppet, retningen er uklar' : 'nær stoppet, men ukjent om du står stille']);
  }
  if (i.retning === 'mot') return { fase: 'på vei', tillit: 0.7, bevis: ['beveger deg mot stoppet'] };
  return ingen(i.retning === 'fra' ? ['beveger deg bort fra stoppet'] : ['ingen tydelig retning']);
}

/** Den dempede teksten i kortets tittel; tom når appen ikke har noen påstand (da står «Anbefalt akkurat nå»). */
export function faseTittel(fase) {
  return fase === 'venter' ? 'Du venter på denne' : fase === 'på vei' ? 'Du er på vei til denne' : '';
}

/** ÉN oppsettsfunksjon for fasens inndata fra brukerkonteksten (`kontekst.hent()`): auto.js og kjedetestene bruker den samme, så de ikke kan bli uenige. Ren. */
export function faseInput(ctx, { retning = null, ombord = false, harAnbefalt = true, distM = null, atStoppM, posGrå = false, minTilAvgang = null } = {}) {
  const c = ctx || {}, mv = c.movement || {}, tr = c.transit || {};
  return { ombord, harAnbefalt, distM, atStoppM, retning, posGrå, minTilAvgang, bevegelse: mv.state || 'unknown', modus: mv.mode || 'unknown', transit: tr.state || 'unknown' };
}

/**
 * Fasen med ro, knyttet til STOPPET påstanden gjelder (S2a, v1.218.614): byttes anbefalt stopp, arves ingen påstand fra det forrige — hysteresen nullstilles med `orienterer` som utgangspunkt, og en ny
 * påstand må holde `ROFASE_MS` (samme 8 s som før, ingen ny terskel). En ny AVGANG fra samme stopp nullstiller ikke (du går fortsatt dit). Første verdi for første stopp gjelder med en gang, som før. `t` er huskeobjektet.
 */
export const ROFASE_MS = 8000;
export function roligFase(t, stoppId, rå, nå) {
  if ('stoppId' in t && t.stoppId !== stoppId) { for (const k of Object.keys(t)) delete t[k]; t.stoppId = stoppId; roligVerdi(t, 'orienterer', String, nå, { nullMs: ROFASE_MS, byttMs: ROFASE_MS }); }
  else if (!('stoppId' in t)) t.stoppId = stoppId;
  return roligVerdi(t, rå, String, nå, { nullMs: ROFASE_MS, byttMs: ROFASE_MS });
}
