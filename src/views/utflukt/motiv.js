/**
 * Bilde og motiv for en tur. Foto fra Wikimedia Commons bare når motoren har bildefilnavnet (eksisterende Wikidata-kilde); ellers en ILLUSTRERT SVG-scene per opplevelsestype
 * (flate lag, åpenbart ikke foto — den utgir seg ikke for å være stedet). Et bilde som ikke lastes faller stille tilbake til scenen. Ingen dekorative stockbilder.
 */
import { el } from '../pakkerDom.js';
import { scene } from './scener.js';

/** Scenenavn for en tur: turrute → skog, utfartsområde → fjord, museum/kultur → by, ellers standard. */
export const scenenavn = tur => { const t = (tur.typer || [])[0] || ''; return /turrute/.test(t) ? 'skog' : /utfartsområde/.test(t) ? 'fjord' : /museum|galleri|kirke|kultur|slott|festning/i.test(t) ? 'by' : 'standard'; };

/** `<figure class="uf-bilde">` med scenen som bunn og (om det finnes) foto over. Foto er dekor (alt=""), turnavnet står i overskriften. */
export function byggBilde(doc, tur, { kreditering = false, klasse = '' } = {}) {
  const n = scenenavn(tur), f = el(doc, 'figure', { class: `uf-bilde uf-bilde--${n} ${klasse}`.trim(), 'data-bilde': tur.bilde ? 'foto' : 'motiv', 'data-scene': n }, scene(doc, n));
  if (tur.bilde) { const img = el(doc, 'img', { class: 'uf-foto', alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', src: tur.bilde.url }); img.addEventListener('error', () => { img.remove(); f.dataset.bilde = 'motiv'; }); f.append(img);
    if (kreditering) f.append(el(doc, 'figcaption', { class: 'uf-kreditering' }, el(doc, 'a', { href: tur.bilde.side, target: '_blank', rel: 'noopener noreferrer', text: tur.bilde.kreditering }))); }
  return f;
}
