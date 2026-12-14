/**
 * ÉN FREMSTILLING AV EN STREKNING PÅ HJEM (v1.218.524): «Fra → Til», fra øverst (dempet) og til under (full styrke), i Mest brukt, Dine reiser og Nylige.
 * Før stod målet som tittel i to av tre rader og «fra X» under, mens Dine reiser sa «Fra → Til»: to lesemåter for det samme.
 * Rene strenger; ingen state.
 */
import { esc } from '../../ui/fmt.js';

/** `<span class="hj-rute">`: fra og pil på første linje (klippes med …), til på neste (aldri klippet før fra). Tom fra: bare til. */
export function ruteTittelHtml(fra, til) {
  const t = '<span class="hj-rute-til">' + esc(til || '') + '</span>';
  if (!fra) return '<span class="hj-rute">' + t + '</span>';
  return '<span class="hj-rute"><span class="hj-rute-fra">' + esc(fra) + ' →</span> ' + t + '</span>';
}

/** «i dag» / «i går» / «N dager siden» / «over en måned siden». Ren; ukjent tid gir tom tekst. */
export function sistTekst(sistMs, nå) {
  if (!Number.isFinite(sistMs) || !(sistMs > 0) || !Number.isFinite(nå)) return '';
  const d = Math.floor((nå - sistMs) / 86400000);
  if (d <= 0) return 'i dag';
  if (d === 1) return 'i går';
  return d <= 30 ? d + ' dager siden' : 'over en måned siden';
}
