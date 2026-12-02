/**
 * SYMBOLER FOR UTFLUKT: ÉN definisjon som tidslinje, kart og tegnforklaring deler. Betydningen skal stå i formen, ikke bare i fargen (farge alene er ingen konvensjon):
 * hvert symbol har en GLYF (ikon), en FORM (sirkel, rute = avrundet firkant, prikket = gange) og et ORD. Ingen to symboler har samme glyf og form (de kan skilles uten farge).
 */
export const SYMBOLER = Object.freeze({
  opplevelse: Object.freeze({ ikon: 'stjerne', form: 'sirkel', ord: 'Opplevelse', forklaring: 'Opplevelse' }),
  lunsj: Object.freeze({ ikon: 'kopp', form: 'rute', ord: 'Lunsj', forklaring: 'Lunsj' }),
  start: Object.freeze({ ikon: 'hus', form: 'sirkel', ord: 'Start', forklaring: 'Start og hjem' }),
  hjem: Object.freeze({ ikon: 'hus', form: 'sirkel', ord: 'Hjem', forklaring: 'Start og hjem' }),
  gange: Object.freeze({ ikon: 'gange', form: 'prikket', ord: 'Gange', forklaring: 'Gange' }),
  transport: Object.freeze({ ikon: 'buss', form: 'sirkel', ord: 'Transport', forklaring: 'Transport' }),
});
/** Tidslinjens radtype → symbolnøkkel (mat heter lunsj i kartet). */
const TIDSLINJE = Object.freeze({ transport: 'transport', gange: 'gange', opplevelse: 'opplevelse', mat: 'lunsj' });
export const tidslinjeSymbol = type => TIDSLINJE[type] || null;
export const symbolFor = nøkkel => SYMBOLER[nøkkel] || null;
