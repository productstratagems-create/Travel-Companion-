/**
 * FILTERRADEN V2 (v1.218.585) — velprøvd mønster i stedet for stablede folder/piller:
 *  - ÉN rad med chips (aldri flere rader; rulles ved behov), chip med ▾ = åpner et panel, aktivt valg står i selve chipen (Material/Baymard/eBay).
 *  - Valgene åpnes i ETT felles panel som flyter over lista (skyver ikke innholdet), med «Ferdig» på tommelsiden. Bare ett panel åpent om gangen.
 *  - «N ikke rekker» er ingen filterchip, men en seksjonsrad i lista: full bredde, uten pille, tittel og pil på tommelsiden.
 *  - Høyre- eller venstrehendt (`t.hånd`, src/haand.js) styrer hvilken side titler, pil, chip-rad og «Ferdig» står på: `data-hand`.
 * Ren: tar ferdig innholds-HTML og tilstand; ingen state, ingen DOM.
 */
import { esc } from './fmt.js';

export const FILTER_PANELER = Object.freeze(['retning', 'transport', 'steder']);
/** Trykk på en chip: åpner den, eller lukker den hvis den alt er åpen; ukjent id lukker. Ren. */
export const veksleFilterPanel = (åpen, id) => (FILTER_PANELER.includes(id) && åpen !== id ? id : null);
const hand = h => (h === 'venstre' ? 'venstre' : 'høyre');

/**
 * @param chips [{ id, ikon, kort, full?, aktiv?, antall? }] — tomme/utelatte (id uten innhold) tegnes ikke
 * @param åpen id til det åpne panelet eller null
 */
export function filterRadHtml({ chips = [], åpen = null, hånd = 'høyre' } = {}) {
  const liste = chips.filter(c => c && FILTER_PANELER.includes(c.id));
  if (!liste.length) return '';
  return '<div class="rk-chiprad" role="toolbar" aria-label="Filter">' + liste.map(c => {
    const er = åpen === c.id;
    return '<button type="button" class="rk-fchip' + (c.aktiv ? ' aktiv' : '') + (er ? ' åpen' : '') + '" data-filterpanel="' + c.id + '" aria-expanded="' + er + '" aria-controls="rk-panel"'
      + ' title="' + esc(c.full || c.kort || '') + '" aria-label="' + esc(c.full || c.kort || '') + '">'
      + (c.ikon ? '<span class="rk-fchip-ikon" aria-hidden="true">' + c.ikon + '</span>' : '')
      + '<span class="rk-fchip-tekst">' + esc(c.kort || '') + '</span>'
      + (Number.isFinite(c.antall) && c.antall > 1 ? '<span class="rk-fchip-antall">' + c.antall + '</span>' : '')
      + '<span class="rk-fchip-pil" aria-hidden="true">' + (er ? '▴' : '▾') + '</span></button>';
  }).join('') + '</div>';
}
/** Panelet: overskrift på ene siden, «Ferdig» på tommelsiden. Tomt innhold gir ''. */
export function filterPanelHtml({ id, tittel = '', innhold = '', hånd = 'høyre' } = {}) {
  if (!id || !innhold) return '';
  return '<section class="rk-panel" id="rk-panel" role="group" aria-label="' + esc(tittel) + '" data-panel="' + id + '" data-hand="' + hand(hånd) + '">'
    + '<div class="rk-panel-topp"><strong class="rk-panel-tittel">' + esc(tittel) + '</strong><button type="button" class="rk-panel-lukk" data-filterpanel-lukk="1" aria-label="Lukk" title="Lukk">✕</button></div>'
    + '<div class="rk-panel-innhold">' + innhold + '</div></section>';
}
/** «N ikke rekker» som seksjonsrad i lista: tittel og pil på tommelsiden, åpen = radene innrykket under (ingen ramme, én pil). */
export function ikkeRadHtml({ kort = '', full = '', åpen = false, innhold = '', hånd = 'høyre' } = {}) {
  if (!kort) return '';
  return '<div class="rk-ikke' + (åpen ? ' åpen' : '') + '" data-hand="' + hand(hånd) + '">'
    + '<button type="button" class="rk-ikke-tittel" data-ikke-veksle="1" aria-expanded="' + !!åpen + '" title="' + esc(full || kort) + '">'
    + '<span class="rk-ikke-tekst">' + esc(kort) + '</span><span class="rk-ikke-pil" aria-hidden="true">' + (åpen ? '▾' : '▸') + '</span></button>'
    + (åpen ? '<div class="rk-ikke-liste">' + innhold + '</div>' : '') + '</div>';
}
/** Hele filterdelen av den faste toppen i kortformen: chip-rad (+ panelet som flyter over) + «ikke rekker»-raden. */
export function filterDelKortHtml({ chips, åpen, panel, ikke, hånd = 'høyre' } = {}) {
  const rad = filterRadHtml({ chips, åpen, hånd });
  const p = åpen && panel ? filterPanelHtml({ ...panel, hånd }) : '';
  return '<div class="rk-filterdel" data-hand="' + hand(hånd) + '">' + (rad ? '<div class="rk-filterrad">' + rad + p + '</div>' : '') + (ikke || '') + '</div>';
}
