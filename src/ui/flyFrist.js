/**
 * FRIST-LINJA FOR FLYPLASS (v1.218.561): «Være ved Gardermoen kl. [HH:MM]» og svaret under. Ren HTML (ingen state): tilstanden kommer fra kalleren (src/views/auto.js).
 * Ukjent er ikke «nei»: en feil i søket sier at vi ikke kunne sjekke, og «ingen reise» sier at søket ikke er uttømmende. Ingen antakelser om innsjekk/sikkerhet.
 */
import { esc, clk } from './fmt.js';
import { linjemerke } from './linjemerke.js';
import { senestTekst, fristDato, FLY_FRIST_MAKS_DAGER } from '../flyAnkomst.js';
import { flyAvTekst } from '../api/flyplasser.js';

/** @param tilstand 'ingen' (ingen frist) | 'henter' | 'feil' | 'ok'; @param rader senesteReiser(...) når 'ok' */
export function flyFristHtml({ navn, frist = '', fristMs = null, tilstand = 'ingen', rader = [] } = {}) {
  const nå = Date.now(), p2 = n => String(n).padStart(2, '0'), lok = ms => { const d = new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const verdi = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(frist) ? frist : '';
  const felt = '<label class="fly-frist-felt">Være ved ' + esc(navn || 'flyplassen') + ' <input type="datetime-local" class="fly-frist-inn" data-fly-frist value="' + esc(verdi) + '" min="' + lok(nå) + '" max="' + lok(nå + FLY_FRIST_MAKS_DAGER * 86400000) + '" aria-label="Dato og klokkeslett du må være ved flyplassen"></label>'
    + (fristMs ? '<div class="fly-frist-uttrykt">' + esc(fristDato(fristMs, nå) + 'kl. ' + clk(fristMs)) + '</div>' : '');
  let svar = '';
  if (tilstand === 'henter') svar = '<div class="fly-svar">Ser etter reiser …</div>';
  else if (tilstand === 'feil') svar = '<div class="fly-svar fly-ukjent">Kunne ikke sjekke reisene nå — prøv igjen om litt.</div>';
  else if (tilstand === 'ok' && !rader.length) svar = '<div class="fly-svar fly-ukjent">Fant ingen reise som er framme innen ' + esc(fristDato(fristMs, nå) + 'kl. ' + clk(fristMs)) + '. Søket er ikke uttømmende: en senere avgang kan finnes.</div>';
  else if (tilstand === 'ok') svar = '<div class="fly-svar">' + rader.map((r, i) => '<button type="button" class="fly-rad" data-fly-i="' + i + '">'
    + '<span class="fly-linjer">' + r.linjer.map(l => linjemerke({ kode: l.kode, farge: l.farge, tekst: l.tekst, modus: l.modus })).join('<span class="hva-pil">→</span>') + '</span>'
    + '<span class="fly-tekst">' + esc(senestTekst(r, nå)) + '</span></button>').join('') + '</div>';
  return '<div class="fly-frist">' + felt + svar + '</div>';
}

/** Linja i avgangsdetaljene: «✈ Gå av ved Oslo lufthavn stasjon · ved flyplassen». Samme tekst som på raden (`flyAvTekst`); tom uten opplysning. Ren. */
export function flyAvDetaljHtml(av) {
  const t = flyAvTekst(av);
  return t ? '<div class="jd-fly">✈ Gå ' + esc(t) + '</div>' : '';
}
