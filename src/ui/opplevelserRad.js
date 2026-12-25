/**
 * EN OPPLEVELSESRAD (v1.218.693): brukt av underkortet (Reisekort) og panelet «ved <stopp>» (avgangsdetaljer/bytter). Kategori-ikonet står først og er det samme som kartmarkøren (`ikonFor`, via rad.ikon).
 * Ikonet er dekor (aria-hidden): kategorien står i teksten. Ren: HTML-streng.
 */
import { ikonHtml } from '../views/utflukt/ikoner.js';
import { smilefjesSvg } from '../smilefjesVisning.js';
import { esc } from './fmt.js';

/** @param r rad fra `opplevelserForPanel` @param i radindeks @param attr navnet på data-attributtet som bærer indeksen (f.eks. 'data-opp-sted') */
export function oppRadHtml(r, i, attr) {
  return '<li><button type="button" class="sv-opp-lenke" ' + attr + '="' + i + '" aria-haspopup="dialog">'
    + '<span class="sv-opp-ikon" aria-hidden="true">' + ikonHtml(r.ikon, 20) + '</span>'
    + '<span class="sv-opp-tekst"><strong>' + esc(r.navn) + '</strong> <span>' + (r.smil ? smilefjesSvg(r.smil) + ' ' : '') + esc([r.hva, r.avstand, r.smil ? r.smil.tekst : null].filter(Boolean).join(' · ')) + '</span></span>'
    + ' <i aria-hidden="true">›</i></button></li>';
}
