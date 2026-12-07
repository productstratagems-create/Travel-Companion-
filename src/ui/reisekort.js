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
  const maks = Math.max(min, Math.round(vindu * maksAndel));
  if (!Number.isFinite(h)) return Math.min(maks, Math.max(min, Math.round(vindu * RK_START_ANDEL)));
  return Math.round(Math.min(maks, Math.max(min, h)));
}
/** Ren: høyden mens fingeren dras. dy < 0 er oppover og gjør kortet høyere. Trinnløs: ingen avrunding til trinn. */
export function høydeVedDrag(startHøyde, startY, y, vindu) {
  return klemKortHøyde(startHøyde + (startY - y), vindu);
}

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

function _sett(h, { lagre = false } = {}) {
  if (!_akt) return;
  _akt.høyde = klemKortHøyde(h, _vindu());
  _akt.ark.style.setProperty('--rk-h', _akt.høyde + 'px');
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
    const ark = doc.createElement('section'), håndtak = doc.createElement('button'), strek = doc.createElement('span'), innhold = doc.createElement('div');
    ark.className = 'rk-ark'; ark.id = 'rk-ark'; ark.setAttribute('aria-label', 'Reisekort');
    håndtak.type = 'button'; håndtak.className = 'rk-handle'; håndtak.id = 'rk-handle';
    håndtak.setAttribute('role', 'slider'); håndtak.setAttribute('aria-orientation', 'vertical'); håndtak.setAttribute('aria-label', 'Høyden på reisekortet. Dra, eller bruk piltastene.');
    håndtak.setAttribute('aria-valuemin', String(RK_MIN_PX));
    strek.className = 'rk-strek'; strek.setAttribute('aria-hidden', 'true'); håndtak.append(strek);
    innhold.className = 'rk-innhold'; innhold.id = 'rk-innhold';
    ark.append(håndtak, innhold);
    // Kartet ut av toppen og først i #v-auto; resten (i opprinnelig rekkefølge) inn i kortet.
    v.insertBefore(kart, v.firstChild);
    orig.forEach(n => { if (n !== kart) innhold.appendChild(n); });
    v.appendChild(ark);
    v.classList.add('reisekort');
    _akt = { v, ark, innhold, håndtak, orig, kartFra, høyde: 0 };
    let drag = null;
    håndtak.addEventListener('pointerdown', e => {
      drag = { y: e.clientY, h: _akt.høyde };
      try { if (e.pointerId != null && håndtak.setPointerCapture) håndtak.setPointerCapture(e.pointerId); } catch { /* */ }
      ark.classList.add('rk-drar');
    });
    håndtak.addEventListener('pointermove', e => { if (drag) _sett(høydeVedDrag(drag.h, drag.y, e.clientY, _vindu())); });
    const slipp = () => { if (!drag) return; drag = null; ark.classList.remove('rk-drar'); _sett(_akt.høyde, { lagre: true }); };
    håndtak.addEventListener('pointerup', slipp); håndtak.addEventListener('pointercancel', slipp);
    håndtak.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp') { e.preventDefault(); _sett(_akt.høyde + RK_TASTESTEG, { lagre: true }); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); _sett(_akt.høyde - RK_TASTESTEG, { lagre: true }); }
      else if (e.key === 'Home') { e.preventDefault(); _sett(_vindu(), { lagre: true }); }
      else if (e.key === 'End') { e.preventDefault(); _sett(RK_MIN_PX, { lagre: true }); }
    });
    if (typeof window !== 'undefined') window.addEventListener('resize', _omDimensjon);
    _sett(_lest() != null ? _lest() : _vindu() * RK_START_ANDEL);
    håndtak.setAttribute('aria-valuemax', String(Math.round(_vindu() * RK_MAKS_ANDEL)));
    if (typeof window !== 'undefined' && window._invalidateAutoMap) setTimeout(() => window._invalidateAutoMap(), 0);
    return true;
  }
  // Av: hvert element tilbake der det var.
  const { ark, innhold, orig, kartFra } = _akt;
  const kart = doc.getElementById('auto-map-wrap');
  if (kart && kartFra.forelder) kartFra.forelder.insertBefore(kart, kartFra.neste && kartFra.neste.parentNode === kartFra.forelder ? kartFra.neste : null);
  orig.forEach(n => { if (n !== kart) v.appendChild(n); });
  if (ark.parentNode) ark.parentNode.removeChild(ark);
  v.classList.remove('reisekort');
  if (typeof window !== 'undefined') window.removeEventListener('resize', _omDimensjon);
  _akt = null;
  if (typeof window !== 'undefined' && window._invalidateAutoMap) setTimeout(() => window._invalidateAutoMap(), 0);
  return false;
}
function _omDimensjon() { if (_akt) _sett(_akt.høyde); }
