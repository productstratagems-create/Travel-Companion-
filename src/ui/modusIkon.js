/**
 * MODUSIKONER FRA ENTUR (v1.218.475): ÉN definisjon av hvordan transportmidlene vises som ikon i Hjem (og kan brukes andre steder). Bygd på `linjemerke.js` — Enturs ikoner (@entur/icons)
 * og Linjes farger — ingen egne ikoner. Tre former: brikke (ett transportmiddel), kjede (kombinasjon i reisens rekkefølge) og klynge (kollektiv, når transportmiddelet er ukjent:
 * ukjent ≠ feil, så vi påstår ikke et bestemt ett). Ren: returnerer HTML-strenger.
 */
import { LINJE_FARGE, modusGlyf, modusOrd } from './linjemerke.js';

const KJENT = ['bus', 'metro', 'tram', 'rail', 'water'];
const harGlyf = m => !!(m && modusGlyf(m, 14));

/** Ett transportmiddel: Enturs glyf, hvit, på Linjes farge. Tom streng for ukjent modus. */
export function modusBrikke(modus, px = 18) {
  if (!harGlyf(modus)) return '';
  const navn = modusOrd(modus) || modus;
  return '<span class="mi-brikke" data-modus="' + modus + '" role="img" aria-label="' + navn + '" title="' + navn + '" style="--mi:' + (LINJE_FARGE[modus] || '#181c56') + ';--mi-px:' + px + 'px">' + modusGlyf(modus, Math.round(px * 0.75)) + '</span>';
}

/** Kollektiv-klynge: buss, T-bane, trikk og tog, små og dempede. «Alle»-chipen og ukjent modus. */
export function kollektivKlynge(px = 16) {
  return '<span class="mi-klynge" role="img" aria-label="kollektiv" style="--mi-px:' + px + 'px">' + ['bus', 'metro', 'tram', 'rail'].map(m => modusGlyf(m, px)).join('') + '</span>';
}

/** Kombinasjon: brikker i rekkefølge med pil mellom (unike, ukjente utelatt), maks `maks` synlige + «+N». Ingen kjente modi: klynge. */
export function modusKjede(modi, { maks = 3, px = 18 } = {}) {
  const liste = [...new Set((modi || []).filter(harGlyf))];
  if (!liste.length) return kollektivKlynge(Math.round(px * 0.9));
  const vis = liste.slice(0, maks), rest = liste.length - vis.length;
  return '<span class="mi-kjede">' + vis.map(m => modusBrikke(m, px)).join('<span class="mi-pil" aria-hidden="true">›</span>') + (rest > 0 ? '<span class="mi-mer">+' + rest + '</span>' : '') + '</span>';
}
export { KJENT as MODI_MED_IKON };
