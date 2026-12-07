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

/** Ren: høyden klemt mellom laveste og høyeste. `vindu` er høyden kortet kan fylle (skjermen minus menylinjen). */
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

let _akt = null;   // { v, ark, innhold, orig, kartFra, høyde }

function _vindu() {
  const nav = typeof document !== 'undefined' && document.getElementById('app-nav');
  const h = (typeof window !== 'undefined' ? window.innerHeight : 800) - (nav && nav.offsetHeight ? nav.offsetHeight : 56);
  return Math.max(RK_MIN_PX, h);
}
function _lagre(h) { try { storage.set(RK_HØYDE_KEY, String(Math.round(h))); } catch { /* */ } }
function _lest() { try { const v = Number(storage.get(RK_HØYDE_KEY)); return Number.isFinite(v) && v > 0 ? v : null; } catch { return null; } }

export function reisekortAktivt() { return !!_akt; }
/** Kortets høyde i px (for innramming av kartet over det), eller 0 når modusen er av. */
export function reisekortBunn() { return _akt ? Math.round(_akt.høyde) : 0; }

/** Laveste høyde: håndtak + topplinja (beste stopp, gangtid) skal alltid synes. Målt; RK_MIN_PX som gulv. */
function _min() {
  if (!_akt) return RK_MIN_PX;
  const m = (_akt.håndtak.offsetHeight || 0) + (_akt.topp.offsetHeight || 0);
  return Math.min(Math.max(RK_MIN_PX, Math.ceil(m)), Math.round(_vindu() * RK_MAKS_ANDEL));
}
function _sett(h, { lagre = false } = {}) {
  if (!_akt) return;
  _akt.høyde = klemKortHøyde(h, _vindu(), _min());
  _akt.ark.style.setProperty('--rk-h', _akt.høyde + 'px');
  // Kartets kontroller (◎, lag) står like over kortet og følger det: høyden er også på #v-auto, og søylen skjules når kartstripa blir for lav (v1.218.400).
  _akt.v.style.setProperty('--rk-h', _akt.høyde + 'px'); _akt.v.classList.toggle('rk-trangt', kartTrangt(_vindu(), _akt.høyde));
  _akt.håndtak.setAttribute('aria-valuenow', String(Math.round(_akt.høyde)));
  if (lagre) { _lagre(_akt.høyde); if (typeof window !== 'undefined' && window._invalidateAutoMap) window._invalidateAutoMap(); }
}

/** Slå Reisekort-formen på eller av. Trygt å kalle gjentatt. */
export function aktiverReisekort(på, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return false;
  if (!!på === !!_akt) return !!_akt;
  const v = doc.getElementById('v-auto');
  if (!v) return false;
  if (på) {
    const kart = doc.getElementById('auto-map-wrap');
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
    orig.forEach(n => { if (n !== kart) (n.id === 'auto-topp' ? topp : innhold).appendChild(n); });
    v.appendChild(ark);
    v.classList.add('reisekort');
    _akt = { v, ark, innhold, håndtak, topp, orig, kartFra, høyde: 0 };
    // DRA-FELTET = håndtaket + topplinja (v1.218.397): hele båndet under kanten er lett å treffe med tommelen. Trykk på knapper i topplinja virker
    // som før: berøringen blir først et drag når fingeren har flyttet seg RK_DRAG_TERSKEL_PX, og klikket etter et drag svelges.
    let drag = null;
    const flytt = e => { if (!drag) return; if (!drag.drar && erDrag(drag.y, e.clientY)) { drag.drar = true; ark.classList.add('rk-drar'); } if (drag.drar) _sett(høydeVedDrag(drag.h, drag.y, e.clientY, _vindu(), _min())); };
    const slipp = () => {
      if (!drag) return; const drog = drag.drar; drag = null; window.removeEventListener('pointermove', flytt); window.removeEventListener('pointerup', slipp); window.removeEventListener('pointercancel', slipp);
      ark.classList.remove('rk-drar');
      if (drog) { _sett(_akt.høyde, { lagre: true }); const svelg = ev => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', svelg, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', svelg, true), 0); }
    };
    const start = e => {
      if (e.button != null && e.button > 0) return;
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
    if (typeof window !== 'undefined' && window._invalidateAutoMap) setTimeout(() => window._invalidateAutoMap(), 0);
    return true;
  }
  // Av: hvert element tilbake der det var.
  const { ark, innhold, orig, kartFra, ro } = _akt;
  if (ro) ro.disconnect();
  const kart = doc.getElementById('auto-map-wrap');
  if (kart && kartFra.forelder) kartFra.forelder.insertBefore(kart, kartFra.neste && kartFra.neste.parentNode === kartFra.forelder ? kartFra.neste : null);
  orig.forEach(n => { if (n !== kart) v.appendChild(n); });
  if (ark.parentNode) ark.parentNode.removeChild(ark);
  v.classList.remove('reisekort', 'rk-trangt'); v.style.removeProperty('--rk-h');
  if (typeof window !== 'undefined') window.removeEventListener('resize', _omDimensjon);
  _akt = null;
  if (typeof window !== 'undefined' && window._invalidateAutoMap) setTimeout(() => window._invalidateAutoMap(), 0);
  return false;
}
function _omDimensjon() { if (_akt) _sett(_akt.høyde); }
