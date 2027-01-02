/**
 * REISEKORT (v1.218.396). Bestilt: «en versjon av Auto-tavla sitt innhold og Reise sin bruk av kart i bakgrunnen med bunnkort over som kan
 * trekkes opp trinnløst som i Auto-tavla, ikke i steg slik som i Reise.» Valgt: Auto-tavlas eget kart fullskjerm bak, og kortet hviler hvor som helst.
 *
 * Reisekort er en MODUS av Auto-tavle (som «ett bytte unna»), ikke en kopi: stoppvalg, rader, gangtid og henting har ett hjem (auto.js).
 * Denne modulen eier bare formen: kartet flyttes ut av toppen og legges fullskjerm bak, og alt annet i #v-auto legges i et bunnkort med et
 * håndtak som følger fingeren (ingen trinn). Slås modusen av, legges hvert element tilbake dit det var. Elementene beholder id og lyttere
 * (de flyttes, bygges ikke på nytt), så auto.js leser dem som før.
 */
import { storage } from '../storage.js';

export const RK_HØYDE_KEY = 't.reisekortH';
/** Kortets laveste høyde (håndtak + stoppnavn og retningsvalg) og andel av skjermen det kan trekkes opp til. */
export const RK_MIN_PX = 168;
export const RK_MAKS_ANDEL = 0.9;
export const RK_START_ANDEL = 0.5;
export const RK_TASTESTEG = 48;
/** Kortet regnes som «lavt» under denne andelen av flaten (fast terskel, ikke målt): visningen får klassen `rk-lav`, som Reise bruker til et kompakt toppkort. */
export const RK_LAV_ANDEL = 0.45;
/** …men aldri lavere enn dette (px), så det kompakte oppsettets laveste høyde alltid ligger under terskelen også på lave skjermer. */
export const RK_LAV_MIN_PX = 340;

/** Ren: høyden klemt mellom laveste og høyeste. `vindu` er høyden kortet kan fylle (skjermen minus menylinjen). */
/** Rullbare paneler i toppen skal rulle, ikke dra arket. Ren. */
export function draIgnorert(t) { return !!(t && t.closest && t.closest('.rk-panel, .rk-chiprad')); }

export function klemKortHøyde(h, vindu, min = RK_MIN_PX, maksAndel = RK_MAKS_ANDEL) {
  min = Math.max(RK_MIN_PX, Number.isFinite(min) ? min : RK_MIN_PX);
  const maks = Math.max(min, Math.round(vindu * maksAndel));
  if (!Number.isFinite(h)) return Math.min(maks, Math.max(min, Math.round(vindu * RK_START_ANDEL)));
  return Math.round(Math.min(maks, Math.max(min, h)));
}
/** Ren: høyden mens fingeren dras. dy < 0 er oppover og gjør kortet høyere. Trinnløs: ingen avrunding til trinn. */
export function høydeVedDrag(startHøyde, startY, y, vindu, min = RK_MIN_PX) {
  return klemKortHøyde(startHøyde + (startY - y), vindu, min);
}
/** Kartstripa over kortet må være minst så høy for at verktøysøylen (◎, lag) får plass uten å legge seg over kompasset eller kanten; ellers skjules søylen (v1.218.400). */
export const RK_SØYLE_PX = 200;
/** Ren: er kartet over kortet for lavt til søylen? `vindu` er høyden kortet og kartet deler. */
export function kartTrangt(vindu, høyde, min = RK_SØYLE_PX) { return Number.isFinite(vindu) && Number.isFinite(høyde) && vindu - høyde < min; }
/** Så mye fingeren må flytte seg før en berøring på topplinja er et drag og ikke et trykk (ren). */
export const RK_DRAG_TERSKEL_PX = 6;
export function erDrag(startY, y, terskel = RK_DRAG_TERSKEL_PX) { return Number.isFinite(startY) && Number.isFinite(y) && Math.abs(y - startY) >= terskel; }

/**
 * KORTFORMEN FOR FLERE SKJERMER (v1.218.404). Auto-tavle/Auto-reise (#v-auto) bruker Reisekort/Auto-kort; Rute (#v-board) bruker Auto-rute. Samme form, to oppsett:
 * hvilken visning, hvilket element som er KARTET (flyttes ut og legges fullskjerm bak), og hvilket som er TOPPLINJA (står fast under håndtaket og er med i dra-feltet).
 */
export const KORT_VISNINGER = Object.freeze({
  auto: { viewId: 'v-auto', kart: v => v.querySelector('#auto-map-wrap'), topp: n => n.id === 'auto-topp' || n.id === 'auto-her' || n.id === 'auto-ikoner' || n.id === 'auto-fast', tittel: null },
  rute: { viewId: 'v-board', kart: v => v.querySelector(':scope > .map-wrap'), topp: n => n.classList && n.classList.contains('board-header-slim'), tittel: 'auto-rute' },
  // HELE REISEN (v1.218.412): valgt avgang og underveis bor i kortet når du kom fra Reisekort. Kartet bak er avgangens/turens eget, topplinja er skjermhodet (← tilbake, tittel, ⋮).
  valgt: { viewId: 'v-selected', kart: v => v.querySelector(':scope > #sel-map-wrap'), topp: n => n.classList && n.classList.contains('screen-header'), tittel: null },
  // REISE (v1.218.471, bestilt: samme tilnærming som Reisekort): ett bunnkort, ikke en egen variant. `blir` = elementer som står igjen over kartet (hodebrikken, valgt-sted-spørsmålet), ikke i kortet.
  reise: { viewId: 'v-reise', kart: v => v.querySelector(':scope > #rs-kart'), topp: n => n.id === 'rs-topp', blir: n => n.id === 'rs-hode' || n.id === 'rs-valgtsted', tittel: null },
  under: { viewId: 'v-track', kart: v => v.querySelector(':scope > #t-map-wrap'), topp: n => n.classList && n.classList.contains('screen-header'), tittel: null },
});

let _akt = null;   // { v, ark, innhold, orig, kartFra, høyde, visning }

function _vindu() {
  const nav = typeof document !== 'undefined' && document.getElementById('app-nav');
  const h = (typeof window !== 'undefined' ? window.innerHeight : 800) - (nav && nav.offsetHeight ? nav.offsetHeight : 56);
  return Math.max(RK_MIN_PX, h);
}
function _lagre(h) { try { storage.set(RK_HØYDE_KEY, String(Math.round(h))); } catch { /* */ } }
function _lest() { try { const v = Number(storage.get(RK_HØYDE_KEY)); return Number.isFinite(v) && v > 0 ? v : null; } catch { return null; } }

export function reisekortAktivt() { return !!_akt; }
/** Drar brukeren i kortet akkurat nå? Tavla tegnes ikke på nytt under fingeren (v1.218.647); den tegnes én gang ved slipp (`rk-sluppet`). */
export function reisekortDrar() { return typeof document !== 'undefined' && !!document.querySelector('.rk-ark.rk-drar'); }
const _varsle = n => { try { if (typeof window !== 'undefined') window.dispatchEvent(new Event(n)); } catch { /* */ } };
/** Kortets høyde i px (for innramming av kartet over det), eller 0 når modusen er av. */
export function reisekortBunn() { return _akt ? Math.round(_akt.rad ? _akt.ark.offsetHeight : _akt.høyde) : 0; }
/**
 * BARE KNAPPERADEN (v1.218.847): i Gangruta er kartet det viktige. Kortet viser bare REIS og nabo-avgangene (CSS `.rk-rad`); håndtak og overskrift er skjult.
 * Høyden brukeren har valgt, røres ikke og er tilbake etterpå. Trygt å kalle gjentatt: raden kan bytte høyde.
 */
export function settKnapperad(på) {
  if (!_akt || (!på && !_akt.rad)) return;
  _akt.rad = !!på; _akt.v.classList.toggle('rk-rad', !!på);
  _sett(_akt.høyde);
}

/** Laveste høyde: håndtak + topplinja (beste stopp, gangtid) skal alltid synes. Målt; RK_MIN_PX som gulv. */
function _min() {
  if (!_akt) return RK_MIN_PX;
  const m = (_akt.håndtak.offsetHeight || 0) + (_akt.topp.offsetHeight || 0);
  return Math.min(Math.max(RK_MIN_PX, Math.ceil(m)), Math.round(_vindu() * RK_MAKS_ANDEL));
}
/** Kartet i visningen måles og rammes på nytt (kortet endret flaten). Hver visning har sin egen krok. */
function _ugyldiggjør(visning) {
  if (typeof window === 'undefined') return;
  const f = visning === 'reise' ? window._invalidateReiseMap : visning === 'rute' ? window._invalidateBoardMap : visning === 'valgt' ? window._invalidateSelMap : visning === 'under' ? window._invalidateTrackMap : window._invalidateAutoMap;
  if (typeof f === 'function') f();
}
function _sett(h, { lagre = false } = {}) {
  if (!_akt) return;
  if (_akt.rad) { _akt.v.style.setProperty('--rk-h', _akt.ark.offsetHeight + 'px'); _akt.v.classList.remove('rk-trangt'); return; }   // innholdet bestemmer høyden
  // LAVT KORT: avgjøres av den ØNSKEDE høyden mot en fast andel — før laveste høyde måles, så målingen skjer i riktig oppsett og aldri påvirker avgjørelsen (ingen tilbakekobling).
  _akt.v.classList.toggle('rk-lav', Number.isFinite(h) ? h < Math.max(_vindu() * RK_LAV_ANDEL, RK_LAV_MIN_PX) : false);
  _akt.høyde = klemKortHøyde(h, _vindu(), _min());
  _akt.ark.style.setProperty('--rk-h', _akt.høyde + 'px');
  // Kartets kontroller (◎, lag) står like over kortet og følger det: høyden er også på #v-auto, og søylen skjules når kartstripa blir for lav (v1.218.400).
  _akt.v.style.setProperty('--rk-h', _akt.høyde + 'px'); _akt.v.classList.toggle('rk-trangt', kartTrangt(_vindu(), _akt.høyde));
  _akt.håndtak.setAttribute('aria-valuenow', String(Math.round(_akt.høyde)));
  if (lagre) { _lagre(_akt.høyde); _ugyldiggjør(_akt.visning); }
}

/** «Åpne kortet» utenfra (f.eks. trykk på «Mot sentrum»): er kortet lavt, åpnes det til startandelen; ellers røres ikke høyden. Gjør ingenting når kortet er av. */
export function åpneKort() { if (_akt && _akt.høyde <= _min() + 12) _sett(_vindu() * RK_START_ANDEL, { lagre: true }); }

/** Slå Reisekort-formen på eller av. Trygt å kalle gjentatt. */
export function aktiverReisekort(på, doc = typeof document !== 'undefined' ? document : null, visning = 'auto') {
  if (!doc) return false;
  const kfg = KORT_VISNINGER[visning] || KORT_VISNINGER.auto;
  // Ett kort om gangen: skifter visning, slås det forrige av først. Av-kall for en annen visning enn den som er på, rører ingenting.
  if (_akt && _akt.visning !== visning) { if (!på) return !!_akt; aktiverReisekort(false, doc, _akt.visning); }
  if (!!på === !!_akt) return !!_akt;
  const v = doc.getElementById(kfg.viewId);
  if (!v) return false;
  if (på) {
    const kart = kfg.kart(v);
    if (!kart) return false;
    const orig = [...v.children], kartFra = { forelder: kart.parentNode, neste: kart.nextSibling };
    const ark = doc.createElement('section'), håndtak = doc.createElement('button'), strek = doc.createElement('span'), topp = doc.createElement('div'), innhold = doc.createElement('div');
    ark.className = 'rk-ark'; ark.id = 'rk-ark'; ark.setAttribute('aria-label', 'Reisekort');
    håndtak.type = 'button'; håndtak.className = 'rk-handle'; håndtak.id = 'rk-handle';
    håndtak.setAttribute('role', 'slider'); håndtak.setAttribute('aria-orientation', 'vertical'); håndtak.setAttribute('aria-label', 'Høyden på reisekortet. Dra, eller bruk piltastene.');
    håndtak.setAttribute('aria-valuemin', String(RK_MIN_PX));
    strek.className = 'rk-strek'; strek.setAttribute('aria-hidden', 'true'); håndtak.append(strek);
    innhold.className = 'rk-innhold'; innhold.id = 'rk-innhold';
    topp.className = 'rk-topp'; topp.id = 'rk-topp';
    ark.append(håndtak, topp, innhold);
    // Kartet ut av toppen og først i #v-auto; resten (i opprinnelig rekkefølge) inn i kortet.
    v.insertBefore(kart, v.firstChild);
    // Beste stopp-linja (#auto-topp) står fast rett under håndtaket og er en del av dra-feltet; resten ruller i kortet.
    orig.forEach(n => { if (n === kart || (kfg.blir && kfg.blir(n))) return; (kfg.topp(n) ? topp : innhold).appendChild(n); });
    if (kfg.tittel) { const t = doc.createElement('div'); t.className = 'auto-tittel'; t.innerHTML = '<span class="screen-label" role="heading" aria-level="2"></span>'; t.firstChild.textContent = kfg.tittel; topp.insertBefore(t, topp.firstChild); }   // skjermer uten egen tittel i topplinja
    v.appendChild(ark);
    v.classList.add('reisekort');
    _akt = { v, ark, innhold, håndtak, topp, orig, kartFra, høyde: 0, visning };
    // DRA-FELTET = håndtaket + topplinja (v1.218.397): hele båndet under kanten er lett å treffe med tommelen. Trykk på knapper i topplinja virker
    // som før: berøringen blir først et drag når fingeren har flyttet seg RK_DRAG_TERSKEL_PX, og klikket etter et drag svelges.
    let drag = null;
    const flytt = e => { if (!drag) return; if (!drag.drar && erDrag(drag.y, e.clientY)) { drag.drar = true; ark.classList.add('rk-drar'); } if (drag.drar) _sett(høydeVedDrag(drag.h, drag.y, e.clientY, _vindu(), _min())); };
    const slipp = () => {
      if (!drag) return; const drog = drag.drar; drag = null; window.removeEventListener('pointermove', flytt); window.removeEventListener('pointerup', slipp); window.removeEventListener('pointercancel', slipp);
      ark.classList.remove('rk-drar');
      _varsle('rk-sluppet');
      if (drog) { _sett(_akt.høyde, { lagre: true }); const svelg = ev => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', svelg, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', svelg, true), 0); }
    };
    const start = e => {
      if (e.button != null && e.button > 0) return;
      if (draIgnorert(e.target)) return;
      drag = { y: e.clientY, h: _akt.høyde, drar: false };
      window.addEventListener('pointermove', flytt); window.addEventListener('pointerup', slipp); window.addEventListener('pointercancel', slipp);
    };
    håndtak.addEventListener('pointerdown', start); topp.addEventListener('pointerdown', start);
    håndtak.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp') { e.preventDefault(); _sett(_akt.høyde + RK_TASTESTEG, { lagre: true }); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); _sett(_akt.høyde - RK_TASTESTEG, { lagre: true }); }
      else if (e.key === 'Home') { e.preventDefault(); _sett(_vindu(), { lagre: true }); }
      else if (e.key === 'End') { e.preventDefault(); _sett(RK_MIN_PX, { lagre: true }); }
    });
    if (typeof window !== 'undefined') window.addEventListener('resize', _omDimensjon);
    if (typeof ResizeObserver !== 'undefined') { _akt.ro = new ResizeObserver(() => _omDimensjon()); _akt.ro.observe(topp); }   // topplinja kan vokse (flere retninger): laveste høyde følger
    _sett(_lest() != null ? _lest() : _vindu() * RK_START_ANDEL);
    håndtak.setAttribute('aria-valuemax', String(Math.round(_vindu() * RK_MAKS_ANDEL)));
    setTimeout(() => { if (_akt) _ugyldiggjør(_akt.visning); }, 0);
    _varsle('rk-endret');
    return true;
  }
  // Av: hvert element tilbake der det var.
  const { ark, innhold, orig, kartFra, ro, visning: avVisning } = _akt;
  if (ro) ro.disconnect();
  const kart = kfg.kart(v);
  if (kartFra.forelder === v) orig.forEach(n => v.appendChild(n));   // kartet var et direkte barn (Rute): alt tilbake i opprinnelig rekkefølge
  else {
    if (kart && kartFra.forelder) kartFra.forelder.insertBefore(kart, kartFra.neste && kartFra.neste.parentNode === kartFra.forelder ? kartFra.neste : null);
    orig.forEach(n => { if (n !== kart) v.appendChild(n); });
  }
  if (ark.parentNode) ark.parentNode.removeChild(ark);
  v.classList.remove('reisekort', 'rk-trangt', 'rk-lav', 'rk-rad'); v.style.removeProperty('--rk-h');
  if (typeof window !== 'undefined') window.removeEventListener('resize', _omDimensjon);
  _akt = null;
  _varsle('rk-endret');
  setTimeout(() => _ugyldiggjør(avVisning), 0);
  return false;
}
function _omDimensjon() { if (_akt) _sett(_akt.høyde); }
