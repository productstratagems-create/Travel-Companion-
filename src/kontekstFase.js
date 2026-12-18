/**
 * HVOR I REISEN ER DU? — fasen mellom «anbefalt» og «ombord» (v1.218.597). Ren, over det kontekst.js allerede vet: retningen mot stoppet (`retningTil`: mot|fra|staar|null,
 * bygd på bevegelse + stoppforhold), nærhet til stoppet og om turen er bekreftet. Appen TOLKER (ingen spørsmål): ingen faser uten et godt grunnlag; grå/ukjent posisjon gir ingen påstand.
 *
 *   ombord       turen er bekreftet (ombordModus)
 *   venter       ved stoppet (≤ AT_STOP_M) og avgangen er ikke gått
 *   på vei       beveger deg mot anbefalt avgangs stopp
 *   orienterer   alt annet (står, går bort, ukjent) — ingen påstand om hva du skal
 *
 * `tillit` er bevisets styrke (0–1), ikke en sannsynlighet; hysterese (ro) legges på av kalleren (`roligVerdi`). Tersklene er hypoteser, ikke målt på ekte turer.
 */
export const FASER = Object.freeze(['orienterer', 'på vei', 'venter', 'ombord']);

/**
 * @param {{ombord:boolean, harAnbefalt:boolean, distM:number|null, atStoppM:number, retning:'mot'|'fra'|'staar'|null, posGrå:boolean, minTilAvgang:number|null}} i
 * @returns {{fase:string, tillit:number, bevis:string[]}}
 */
export function kontekstFase(i) {
  const ingen = (bevis) => ({ fase: 'orienterer', tillit: 0, bevis });
  if (i.ombord) return { fase: 'ombord', tillit: 1, bevis: ['turen er bekreftet'] };
  if (!i.harAnbefalt) return ingen(['ingen anbefalt avgang']);
  if (i.posGrå) return ingen(['posisjonen er gammel eller ukjent']);
  if (Number.isFinite(i.minTilAvgang) && i.minTilAvgang < -1) return ingen(['avgangen er gått']);
  if (Number.isFinite(i.distM) && Number.isFinite(i.atStoppM) && i.distM <= i.atStoppM) return { fase: 'venter', tillit: 0.9, bevis: ['ved stoppet (' + Math.round(i.distM) + ' m)'] };
  if (i.retning === 'mot') return { fase: 'på vei', tillit: 0.7, bevis: ['beveger deg mot stoppet'] };
  return ingen(i.retning === 'fra' ? ['beveger deg bort fra stoppet'] : ['ingen tydelig retning']);
}

/** Den dempede teksten i kortets tittel; tom når appen ikke har noen påstand (da står «Anbefalt akkurat nå»). */
export function faseTittel(fase) {
  return fase === 'venter' ? 'Du venter på denne' : fase === 'på vei' ? 'Du er på vei til denne' : '';
}
