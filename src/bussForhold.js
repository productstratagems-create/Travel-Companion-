/**
 * BUSSEN OG DU (v1.218.741, strategiens «relasjonell reiseforståelse», docs/kjøretøydekning.md): hvor er DEN BUSSEN i forhold til stoppet du skal til?
 * Ren: ingen DOM, nett eller state. Målingen (fase 1) viste at dekningen er ufullstendig — ingen Ruter, T-bane eller trikk, og ferskheten varierer sterkt
 * per område — så «vet ikke» er normaltilfellet, og det sier vi bare der det hjelper.
 *
 * REGLER
 *  - Avstanden er LANGS ENTURS LINJEFORM (`projectOnPath`), aldri luftlinje og aldri en stoppkjede (samme regel som v1.218.731/732). Uten form: `skjult`.
 *  - `live` er resultatet av `livePosition` (60 s ferskhet, én definisjon). Fersk posisjon som ikke kan settes på formen (lenger enn `BUSS_PÅ_FORM_M`): `skjult`.
 *  - TIE UTEN Å GJETTE: `skjult` = ingenting vises (området/linja leverer ikke, eller avgangen ligger lenger fram enn bussen kan forventes å ha startet). `ingen` = «ingen posisjon fra denne bussen»,
 *    bare når linja ellers har fersk posisjon og avgangen er innen `BUSS_INGEN_INNEN_MIN`.
 *  - Ingen «gå nå» her: det er `gåOm` på raden som sier det. Denne modellen sier bare hvor bussen er.
 */
import { projectOnPath } from './ui/path.js';
import { BUSS_VED_STOPP_M, BUSS_PÅ_FORM_M, BUSS_INGEN_INNEN_MIN } from './terskler.js';

/**
 * @param {{live:{lat:number,lon:number}|null, form:number[][]|null, stopp:{lat:number,lon:number}|null, minTilAvgang:number|null, linjeHarPosisjon:boolean}} inn
 * @returns {{tilstand:'nærmer'|'ved'|'passert'|'ingen'|'skjult', avstandM:number|null, sikkerhet:'kjent'|'ukjent'}}
 */
export function bussForhold({ live = null, form = null, stopp = null, minTilAvgang = null, linjeHarPosisjon = false } = {}) {
  const skjult = { tilstand: 'skjult', avstandM: null, sikkerhet: 'ukjent' };
  if (!live) {
    if (linjeHarPosisjon && Number.isFinite(minTilAvgang) && minTilAvgang <= BUSS_INGEN_INNEN_MIN) return { tilstand: 'ingen', avstandM: null, sikkerhet: 'ukjent' };
    return skjult;
  }
  if (!stopp || !Array.isArray(form) || form.length < 2) return skjult;
  const v = projectOnPath(live, form), s = projectOnPath(stopp, form);
  if (!v || !s || v.dist > BUSS_PÅ_FORM_M || s.dist > BUSS_PÅ_FORM_M) return skjult;
  const avstand = s.along - v.along;   // positiv: bussen har stoppet foran seg
  if (Math.abs(avstand) <= BUSS_VED_STOPP_M) return { tilstand: 'ved', avstandM: 0, sikkerhet: 'kjent' };
  if (avstand < 0) return { tilstand: 'passert', avstandM: Math.round(-avstand), sikkerhet: 'kjent' };
  return { tilstand: 'nærmer', avstandM: Math.round(avstand), sikkerhet: 'kjent' };
}
