/**
 * OPPLEVELSER VED ET STOPP, I ET UNDERKORT (v1.218.686): brukt i Reisekort/Auto-tavla (✦ ved avgangsstedet). Underkortet ligger inni bunnkortet (`åpneUnderkort`), viser inntil fem steder fra samme kilde
 * som ved målet (`hentOpplevelser`), og trykk på et sted åpner stedet i SAMME underkort med ‹ tilbake til listen. Ikonene på kartet kommer fra den delte `opplevelserKart.js`.
 * Henter aldri av seg selv: kalles først ved trykk. Tomt, feil og «ikke alle kilder svarte» sies hver for seg (som ved målet).
 */
import { åpneUnderkort } from './underkort.js';
import { tegnOppIkoner, fjernOppIkoner, nyIkonTilstand } from './opplevelserKart.js';
import { opplevelserForPanel, oppKartPunkter, stoppNøkkel, OPP_TEKST } from '../opplevelserVedMål.js';
import { smilefjesSvg } from '../smilefjesVisning.js';
import { byggOpplevelseArk } from '../views/utflukt/opplevelseark.js';
import { hentOpplevelser, hentBerikelse } from '../api/opplevelserKilder.js';
import { visStopp } from '../stopId.js';
import { esc } from './fmt.js';

/** Listen som HTML (ren): tittel, status eller rader. `res`: undefined/'henter' = leter, null = feil, ellers svaret. */
export function listeHtml(navn, res) {
  const n = visStopp(navn || '');
  let kropp;
  if (res === undefined || res === 'henter') kropp = '<p class="sv-opp-merk">' + esc(OPP_TEKST.henter) + '</p>';
  else {
    const p = opplevelserForPanel(res);
    if (p.status === 'feil') kropp = '<p class="sv-opp-merk">' + esc(OPP_TEKST.feil) + '</p> <button type="button" class="sv-bytt" data-ou-igjen="1">prøv igjen</button>';
    else if (p.status === 'tom') kropp = '<p class="sv-opp-merk">' + esc(OPP_TEKST.tom(n)) + '</p>';
    else {
      kropp = '<ul class="sv-opp-liste">' + p.rader.map((r, i) => '<li><button type="button" class="sv-opp-lenke" data-ou-sted="' + i + '" aria-haspopup="dialog"><strong>' + esc(r.navn) + '</strong> <span>'
        + (r.smil ? smilefjesSvg(r.smil) + ' ' : '') + esc([r.hva, r.avstand, r.smil ? r.smil.tekst : null].filter(Boolean).join(' · ')) + '</span> <i aria-hidden="true">›</i></button></li>').join('') + '</ul>';
      if (p.delvis) kropp += '<p class="sv-opp-merk">' + esc(OPP_TEKST.delvis) + '</p>';
      kropp += '<button type="button" class="sv-bytt" data-ou-utflukt="1">' + esc(OPP_TEKST.utflukt) + '</button>';
    }
  }
  return '<div class="ou"><h3 class="ou-tittel">Ved ' + esc(n) + '</h3>' + kropp + '</div>';
}

/**
 * @param o { kort: #rk-ark, stopp: {id?, navn, lat, lon}, kart: ()=>Leaflet|null, onLukk?, utflukt?: ()=>void }
 * @returns {{ lukk: ()=>void } | null}  null når stoppet mangler koordinater eller kortet mangler
 */
export function åpneOpplevelserUnderkort({ kort, stopp, kart = () => null, onLukk = null, utflukt = null }) {
  if (!kort || !stopp || !Number.isFinite(stopp.lat) || !Number.isFinite(stopp.lon)) return null;
  const id = stoppNøkkel({ id: stopp.id, lat: stopp.lat, lon: stopp.lon }), t = nyIkonTilstand();
  let res, valgt = -1, lukket = false;
  const uk = åpneUnderkort(kort, { onLukk: () => { if (lukket) return; lukket = true; fjernOppIkoner(t); if (onLukk) onLukk(); } });
  const ikoner = () => tegnOppIkoner(kart(), t, res && res !== 'henter' ? oppKartPunkter(opplevelserForPanel(res).rader) : [], { valgt, onKlikk: åpneSted, ramNøkkel: id, mål: [stopp.lat, stopp.lon] });
  const vis = () => { valgt = -1; uk.rot.innerHTML = listeHtml(stopp.navn, res); ikoner(); };
  function åpneSted(i) {
    const r = opplevelserForPanel(res).rader[i]; if (!r) return;
    valgt = i; uk.rot.innerHTML = ''; ikoner();
    byggOpplevelseArk(document, uk.rot, r.ark, { berik: o => hentBerikelse(o), onLukk: () => { if (!lukket) vis(); } });
  }
  const hent = () => { res = 'henter'; vis(); hentOpplevelser({ id, lat: stopp.lat, lon: stopp.lon, navn: stopp.navn }).then(r => r, () => null).then(r => { if (lukket) return; res = r; if (valgt < 0) vis(); }); };
  uk.rot.addEventListener('click', e => {
    const t0 = e.target && e.target.closest ? e.target : null; if (!t0) return;
    const s = t0.closest('[data-ou-sted]');
    if (s) { åpneSted(Number(s.dataset.ouSted)); return; }
    if (t0.closest('[data-ou-igjen]')) { hent(); return; }
    if (t0.closest('[data-ou-utflukt]') && utflukt) utflukt();
  });
  hent();
  return { lukk: uk.lukk };
}
