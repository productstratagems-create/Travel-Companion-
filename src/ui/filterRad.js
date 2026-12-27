/**
 * FILTERRADEN V2 (v1.218.585) — velprøvd mønster i stedet for stablede folder/piller:
 *  - ÉN rad med chips (aldri flere rader; rulles ved behov), chip med ▾ = åpner et panel, aktivt valg står i selve chipen (Material/Baymard/eBay).
 *  - Valgene åpnes i ETT felles panel som flyter over lista (skyver ikke innholdet), med «Ferdig» på tommelsiden. Bare ett panel åpent om gangen.
 *  - «N ikke rekker» er ingen filterchip, men en seksjonsrad i lista: full bredde, uten pille, tittel og pil på tommelsiden.
 *  - Høyre- eller venstrehendt (`t.hånd`, src/haand.js) styrer hvilken side titler, pil, chip-rad og «Ferdig» står på: `data-hand`.
 * Ren: tar ferdig innholds-HTML og tilstand; ingen state, ingen DOM.
 */
import { esc } from './fmt.js';
import { ikonHtml } from '../views/utflukt/ikoner.js';

export const FILTER_PANELER = Object.freeze(['retning', 'transport', 'steder']);
/** Alt som hører til filteret: chip-raden, ikonene ved stoppnavnet (v1.218.669) og panelet de åpner. Et trykk her lukker ikke panelet; ett utenfor gjør. Én definisjon. */
/** ENKELTVALG LUKKER PANELET, FLERVALG GJØR IKKE (v1.218.676). Retning er ett valg og panelet dekker lista du vil se; transport og steder er flervalg. Ren. */
export const FILTER_LUKK_MS = 220;   // den valgte pillen rekker å lyse før panelet går
export const FILTER_PULS_MS = 600;   // rolig kantpuls på ikonet etterpå
export function lukkerEtterValg(panelId) { return panelId === 'retning'; }
export const FILTER_INNE = '.rk-filterrad, .fi-rad, .rk-panel';
export function innenforFilter(t) { return !!(t && t.closest && t.closest(FILTER_INNE)); }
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

/* RULLEPOSISJONEN STÅR STILLE (v1.218.660). Meldt: chips som er bredere enn skjermen «snapper tilbake» når du ruller. Årsak: raden tegnes på nytt (innerHTML) hvert sekund når lista under endres, og en ny rad starter på scrollLeft 0 — og mens fingeren er nede ødelegger omtegningen selve berøringen. Nå: ingen omtegning mens du ruller eller rører raden, og omtegning ellers tar med seg rulleposisjonen. */
export const RULL_RO_MS = 600;   // så lenge etter siste rulling/berøring står raden urørt
/** Binder berørings- og rullingsvakt én gang. */
export const HOPP_PX = 60;   // et enkelt hopp fra mer enn dette til 0, uten finger på raden, er en tilbakestilling utenfra — ikke en rulling
export function bindRullVakt(el, logg = null) {
  if (!el || el._rullVakt) return;
  el._rullVakt = true; el._logg = logg; el._husk = 0;
  const m = () => { el._rullTid = Date.now(); };
  el.addEventListener('scroll', e => {
    m();
    const r = e.target, x = r && r.scrollLeft, forrige = el._husk || 0;
    if (!r || !r.classList || !r.classList.contains('rk-chiprad')) return;
    if (x === 0 && forrige > HOPP_PX && !el._rører) {   // v1.218.663: noe utenfra satte raden til start midt i rullingen → tilbake dit du var
      r.scrollLeft = forrige;
      if (el._logg) el._logg('chip-rad hoppet til start fra ' + Math.round(forrige) + ' px (tilbakestilt)');
      return;
    }
    el._husk = x;
  }, true);
  // Et rent trykk er et valg, ikke en rulling (v1.218.666): rulletid settes bare av ekte scroll-hendelser (også ved slipp, hvis det rullet mens fingeren var nede).
  el.addEventListener('touchstart', () => { el._rører = true; el._rulletSiden = false; el._valgt = false; }, { passive: true, capture: true });
  el.addEventListener('scroll', () => { if (el._rører) el._rulletSiden = true; }, true);
  for (const t of ['touchend', 'touchcancel']) el.addEventListener(t, () => { el._rører = false; if (el._rulletSiden) m(); el._rulletSiden = false; }, { passive: true, capture: true });
  el.addEventListener('click', () => { el._valgt = true; }, true);   // uttrykkelig valg: tegnes straks, uansett rulletid
}
/** Hver tegning: står raden på start, men du hadde rullet (ny rad uten posisjon, eller flyttet av andre) → sett den tilbake. */
export function gjenopprettRull(el) {
  const r = el && el.querySelector && el.querySelector('.rk-chiprad');
  if (!r || !(el._husk > 0) || el._rører || r.scrollLeft !== 0) return false;
  r.scrollLeft = Math.min(el._husk, Math.max(0, r.scrollWidth - r.clientWidth));
  if (el._logg) el._logg('chip-rad stod på start; satt tilbake til ' + Math.round(r.scrollLeft) + ' px');
  return r.scrollLeft > 0;
}
/** Står fingeren på raden, eller ruller den nå? */
export const rullerNå = (el, nå = Date.now()) => !!el && !el._valgt && (!!el._rører || nå - (el._rullTid || 0) < RULL_RO_MS);
/** Skriver filterdelen på nytt og tar med rulleposisjonen (begrenset til den nye radens ende). */
export function skrivFilterdel(el, html, logg = null) {
  const gammel = el.querySelector('.rk-chiprad'), x = gammel ? gammel.scrollLeft : 0;
  if (x > 0 && logg) logg('chip-rad tegnet på nytt ved scroll ' + Math.round(x) + ' px');   // diagnostikk: viser i loggen om omtegning er årsaken til at raden hopper
  el.innerHTML = html; el._sistHtml = html; el._sistNode = filterNode(el); el._valgt = false;
  const ny = el.querySelector('.rk-chiprad');
  if (ny && x) ny.scrollLeft = Math.max(0, Math.min(x, ny.scrollWidth - ny.clientWidth));
}

/** Noden vi har skrevet (eller 'tom' når intet står der). Brukes til å se om noen andre har byttet innholdet. */
export const filterNode = el => el.firstChild || (el.innerHTML === '' ? 'tom' : null);

/**
 * Hva gjør omtegningen med filterdelen? 'urørt' = HTML-en er lik OG det som står der er det vi skrev (noder og handlere står, også under rulling),
 * 'utsett' = endret mens du ruller, 'skriv' = endret, eller byttet av andre, og rolig. Én definisjon (v1.218.661; nodesjekken v1.218.662 — uten den ble
 * en tømt rad aldri tegnet igjen).
 */
export const filterdelPlan = ({ sist, ny, ruller, sistNode, node }) =>
  (sist === ny && sistNode != null && sistNode === node ? 'urørt' : ruller && sist !== ny ? 'utsett' : 'skriv');

/**
 * Skal filterdelen (#auto-fast) tømmes i starten av hver tegning? Bare når tavla IKKE tegner den på nytt i samme runde (stopplista, ingen stopp, ingen tavle).
 * Tidligere ble den tømt hvert sekund og skrevet igjen — og en rad som tømmes mister rulleposisjonen sin, uansett hva vi gjenoppretter etterpå. Det var årsaken til at
 * chip-raden «hakket og hoppet» (loggen 11:48: «stod på start; satt tilbake» hvert sekund). Én definisjon (v1.218.664).
 */
export const tømFilterdel = ({ åpenListe, stopp, tavle }) => !(!åpenListe && !!stopp && !!tavle);

/** Skulle chip-raden stå i DOM, men gjør den ikke? (v1.218.668: skiller «data/DOM mangler» fra «raden er der, men ikke malt».) Ren. */
export const chipsManglerIDom = (el, html) => !!el && typeof html === 'string' && html.includes('rk-fchip') && !el.querySelector('.rk-fchip');

/**
 * RETNING OG TRANSPORT SOM TO SMÅ IKONER VED STOPPNAVNET (v1.218.669). Bestilt etter at chip-raden var foldet bort i Fokus og anbefalingen sto uten å si hvilken retning den gjelder.
 * Retning: ikon + valgt retning i ord (pille); transport: rent ikon. Trykk åpner panelet (som flyter under toppen, også i Fokus). Ren.
 * @param retning   { kort, full?, aktiv } eller null (tegnes ikke)
 * @param transport { full?, aktiv } eller null
 */
export function filterIkonerHtml({ retning = null, transport = null, steder = null, åpen = null, visAlle = false } = {}) {
  const knapp = (id, klasse, aktiv, full, innhold) => {
    const er = åpen === id;
    return '<button type="button" class="fi-knapp ' + klasse + (aktiv ? ' aktiv' : '') + (er ? ' åpen' : '') + '" data-filterpanel="' + id + '" aria-expanded="' + er + '" aria-controls="rk-panel"'
      + ' title="' + esc(full || '') + '" aria-label="' + esc(full || '') + '">' + innhold + '</button>';
  };
  const ut = [];
  if (retning) ut.push(knapp('retning', 'fi-retning', retning.aktiv, retning.full || retning.kort, '<span class="fi-ikon" aria-hidden="true">⇄</span><span class="fi-tekst">' + esc(retning.kort || '') + '</span>'));
  // HVORDAN og HVORFOR (v1.218.702): to knapper i stedet for ett tannhjul. Hvordan = transportmidler og linjer (buss), hvorfor = steder ved stoppet (kaffekopp). Tegnede SVG-ikoner (samme som kategoriikonene), ingen tekst.
  if (transport) ut.push(knapp('transport', 'fi-transport', transport.aktiv, transport.full, '<span class="fi-ikon" aria-hidden="true">' + ikonHtml('buss', 18) + '</span>'));
  if (steder) ut.push(knapp('steder', 'fi-steder', steder.aktiv, steder.full, '<span class="fi-ikon" aria-hidden="true">' + ikonHtml('kopp', 18) + '</span>'));
  // «VIS ALLE» I REISEN-RADEN (v1.218.737): erstatter «Viser bare: …»-linja nede i lista; nullstiller retning/«hvor langt» (samme handling, `data-nullstill-valg`).
  const alle = visAlle && ut.length ? '<button type="button" class="fi-vis-alle" data-nullstill-valg="1">Vis alle</button>' : '';
  return ut.length ? '<div class="fi-rad" role="toolbar" aria-label="Retning og transport">' + ut.join('') + '</div>' + alle : '';
}
