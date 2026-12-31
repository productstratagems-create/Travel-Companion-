/**
 * AVGANGSSTEDET ER ENDRET (v1.218.491, alle skjermer): «rekker du den ikke fra ditt stopp — rekk den lenger ned» (`rekk`, src/rekkLengerNed.js).
 * ÉN framstilling for Reisekort/Auto-tavle, Reise, Rute, avgangsdetaljer og Auto-reise: ⚠ FØR det nye avgangsstedet (ikke-fylt blå sirkel som vanlig),
 * tidene på raden for det NYE stedet, forklaringen foldet under trekanten (trykk åpner den, uten å åpne raden). Ren (unntatt klikk-håndtereren).
 */
import { esc, clk, fmtMins } from './fmt.js';
import { rekkLinje } from '../rekkLengerNed.js';
import { stoppTypeHtml } from '../stoppType.js';

/** Fra-stoppet som merke: «⬤ Mortensrud · 12 min å gå». Én definisjon for tavlerad, kombinasjonsrad og endret sted. Ren. */
/** «ved Bøler»: du står ved stoppet — ingen gange å oppgi (Reisekort iterasjon 9). */
export function vedMerke(navn) {
  return '<span class="at-fra at-fra-stopp"><span class="fra-ikon" aria-hidden="true"></span>ved <b>' + esc(navn) + '</b></span>';
}
export function fraMerke(navn, gangMin, ca = false, gåKl = '', type = null) {
  // «fra X» og «· N min å gå» er hver sin udelelige gruppe (v1.218.596): flex-wrap kan bare bryte MELLOM gruppene, aldri mellom «fra» og navnet.
  return '<span class="at-fra at-fra-stopp"><span class="fra-ikon" aria-hidden="true"></span><span class="fra-navn">fra <b>' + esc(navn) + '</b></span>'
    + (stoppTypeHtml(type, navn) ? ' ' + stoppTypeHtml(type, navn) : '')   // v1.218.802: «fra Oslo S jernbanestasjon», egen gruppe
    + (gangMin > 0 ? ' <span class="fra-gang">· ' + (ca ? 'ca. ' : '') + fmtMins(Math.round(gangMin)) + ' å gå</span>' : '') + (gåKl ? ' <span class="at-gaa-kl">· ' + esc(gåKl) + '</span>' : '') + '</span>';
}
/**
 * @param rekk `{ stopp:{navn}, ms, gangMin, målt, fra }` fra `rekkLengerNed`
 * @returns {{navn, fra, gangMin, målt, går, gåOm}|null} gåOm regnet for gangen til det NYE stedet
 */
export function endretFraRekk(rekk, nå, fraNavn = null) {
  if (!rekk || !rekk.stopp || !rekk.stopp.navn || !Number.isFinite(rekk.ms)) return null;
  const g = Number.isFinite(rekk.gangMin) ? rekk.gangMin : null;
  return { navn: rekk.stopp.navn, fra: rekk.fra || fraNavn || null, gangMin: g, målt: rekk.målt !== false, går: rekk.ms, gåOm: g == null ? null : Math.floor((rekk.ms - g * 60_000 - nå) / 60_000) };
}
/** Hvilke forklaringer brukeren har åpnet — overlever omtegningen (listene tegnes på nytt hvert sekund). */
const åpne = new Set();
/** ⚠ + fra-merke for det nye stedet + foldet forklaring (`rekkLinje`, én tekst for alle skjermer). `nøkkel` identifiserer raden. Ren. */
export function endretMerkeHtml(e, rekk, nøkkel, klokke = clk) {
  const åpen = åpne.has(nøkkel);
  return '<span class="at-endret"><span class="at-endret-knapp" role="button" tabindex="0" data-endret="' + esc(nøkkel) + '" aria-expanded="' + åpen + '" aria-label="Avgangsstedet er endret fra '
    + esc(e.fra || 'ditt stopp') + ' — vis forklaring" title="Avgangsstedet er endret">⚠</span>' + fraMerke(e.navn, e.gangMin, !e.målt) + '</span>'
    + '<span class="at-endret-tekst"' + (åpen ? '' : ' hidden') + '>' + esc(rekkLinje(rekk, klokke, e.fra) + '. Tidene på raden gjelder ' + e.navn + '.') + '</span>';
}
if (typeof document !== 'undefined') {
  const veksle = k => {
    const nøkkel = k.dataset.endret, ny = !åpne.has(nøkkel);
    if (ny) åpne.add(nøkkel); else åpne.delete(nøkkel);
    k.setAttribute('aria-expanded', String(ny));
    const rot = k.closest('.at-endret'), t = rot && rot.nextElementSibling && rot.nextElementSibling.classList.contains('at-endret-tekst') ? rot.nextElementSibling : null;
    if (t) t.hidden = !ny;
  };
  // Fanges før radens egen klikk-håndterer: trykk på ⚠ åpner forklaringen, ikke raden.
  document.addEventListener('click', ev => { const k = ev.target && ev.target.closest && ev.target.closest('[data-endret]'); if (!k) return; ev.preventDefault(); ev.stopPropagation(); veksle(k); }, true);
  document.addEventListener('keydown', ev => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const k = ev.target && ev.target.closest && ev.target.closest('[data-endret]'); if (!k) return; ev.preventDefault(); ev.stopPropagation(); veksle(k); }, true);
}
