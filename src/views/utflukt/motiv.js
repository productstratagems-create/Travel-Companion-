/**
 * Bilde og motiv for en tur. Foto fra Wikimedia Commons bare når motoren har bildefilnavnet (eksisterende Wikidata-kilde); ellers en ILLUSTRERT SVG-scene per opplevelsestype
 * (flate lag, åpenbart ikke foto — den utgir seg ikke for å være stedet). Fotoet legges over scenen først når fotograf og lisens er kjent (v1.218.844); ellers, og når bildet ikke lastes, står scenen. Ingen dekorative stockbilder.
 */
import { el } from '../pakkerDom.js';
import { scene } from './scener.js';

/** Scenenavn for en tur: turrute → skog, utfartsområde → fjord, museum/kultur → by, ellers standard. */
export const scenenavn = tur => { const t = (tur.typer || [])[0] || ''; return /turrute/.test(t) ? 'skog' : /utfartsområde/.test(t) ? 'fjord' : /museum|galleri|kirke|kultur|slott|festning/i.test(t) ? 'by' : 'standard'; };

const _kreditt = fil => import('../../api/bildekreditt.js').then(m => m.hentBildekreditt(fil));

/** Turer lagret før v1.218.844 har bildesiden, ikke filnavnet. */
const filFor = b => b ? b.fil || decodeURIComponent((/\/wiki\/File:(.+)$/.exec(b.side || '') || [])[1] || '') || null : null;

/** «Foto: navn · lisens», begge deler lenket dit de hører hjemme. */
function kredittlinje(doc, b) {
  const a = (href, text) => href ? el(doc, 'a', { href, target: '_blank', rel: 'noopener noreferrer', text }) : text;
  return el(doc, 'p', { class: 'uf-kreditering' }, a(b.side, 'Foto: ' + b.fotograf), ' · ', a(b.lisensUrl, b.lisens));
}
/** `<figure class="uf-bilde">` med scenen som bunn og (om det finnes) foto over. Foto er dekor (alt=""), turnavnet står i overskriften.
 * `onKreditt(linje)` får krediteringen når fotoet legges på, og `null` når det tas bort igjen. */
export function byggBilde(doc, tur, { klasse = '', onKreditt = null, hent = _kreditt } = {}) {
  const n = scenenavn(tur), f = el(doc, 'figure', { class: `uf-bilde uf-bilde--${n} ${klasse}`.trim(), 'data-bilde': 'motiv', 'data-scene': n }, scene(doc, n));
  const fil = filFor(tur.bilde);
  if (fil) Promise.resolve().then(() => hent(fil)).catch(() => null).then(b => {
    if (!b) return;
    const img = el(doc, 'img', { class: 'uf-foto', alt: '', decoding: 'async', referrerpolicy: 'no-referrer', src: b.url });
    img.addEventListener('error', () => { img.remove(); f.dataset.bilde = 'motiv'; if (onKreditt) onKreditt(null); });
    f.append(img); f.dataset.bilde = 'foto'; if (onKreditt) onKreditt(kredittlinje(doc, b));
  });
  return f;
}
