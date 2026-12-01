/**
 * Bilde og motiv for en tur. Foto fra Wikimedia Commons bare når motoren har bildefilnavnet (eksisterende Wikidata-kilde); ellers et ILLUSTRERT motiv per opplevelsestype
 * (gradient + ikon, åpenbart ikke foto — det utgir seg ikke for å være stedet). Et bilde som ikke lastes faller stille tilbake til motivet. Ikke-dekorative stockbilder finnes ikke.
 */
import { el } from '../pakkerDom.js';

export const MOTIV = Object.freeze({
  turrute: { ikon: '🥾', klasse: 'uf-motiv--tur' }, 'nasjonal turrute': { ikon: '🥾', klasse: 'uf-motiv--tur' }, 'regional turrute': { ikon: '🥾', klasse: 'uf-motiv--tur' },
  utfartsområde: { ikon: '🏞', klasse: 'uf-motiv--ut' }, museum: { ikon: '🏛', klasse: 'uf-motiv--kultur' },
});
export const STANDARD_MOTIV = Object.freeze({ ikon: '📍', klasse: 'uf-motiv--std' });
export const motivFor = tur => MOTIV[(tur.typer || [])[0]] || STANDARD_MOTIV;

/** `<figure class="uf-bilde">` med motivet som bunn og (om det finnes) foto over. Foto er dekor (alt=""), turnavnet står i overskriften. */
export function byggBilde(doc, tur, { kreditering = false, klasse = '' } = {}) {
  const m = motivFor(tur), f = el(doc, 'figure', { class: `uf-bilde ${m.klasse} ${klasse}`.trim(), 'data-bilde': tur.bilde ? 'foto' : 'motiv' }, el(doc, 'span', { class: 'uf-motiv-ikon', 'aria-hidden': 'true', text: m.ikon }));
  if (tur.bilde) { const img = el(doc, 'img', { class: 'uf-foto', alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', src: tur.bilde.url }); img.addEventListener('error', () => { img.remove(); f.dataset.bilde = 'motiv'; }); f.append(img);
    if (kreditering) f.append(el(doc, 'figcaption', { class: 'uf-kreditering' }, el(doc, 'a', { href: tur.bilde.side, target: '_blank', rel: 'noopener noreferrer', text: tur.bilde.kreditering }))); }
  return f;
}
