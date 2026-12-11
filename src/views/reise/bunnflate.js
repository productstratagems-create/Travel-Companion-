/**
 * REISE: BUNNKORTET (DOM, ingen state/GPS/nett). FØLGER STANDARDEN fra Reisekort/Auto-kort (src/ui/reisekort.js, bestilt v1.218.396: «trekkes opp trinnløst … ikke i steg»):
 * trinnløs høyde som følger fingeren, ett dra-felt (håndtak + toppen), drag først etter RK_DRAG_TERSKEL_PX (så knappene i toppen virker som trykk), klikket etter et drag svelges,
 * tastatur som slider (±RK_TASTESTEG, Home = høyest, End = lavest), laveste høyde = håndtak + toppen (målt), høyeste 90 % av flaten, start 50 %, og høyden huskes i SAMME
 * nøkkel (`t.reisekortH`) som Reisekort — én preferanse, ikke to. Høyden klemmes med samme rene funksjoner (`klemKortHøyde`, `høydeVedDrag`, `erDrag`).
 *
 * `trinn` (peek/halv/full) er bare et UTLED navn på høyden, for CSS (kompakt toppkort når kortet er lavt) og for kallere som vil si «åpne»: `sett('halv')` åpner til startandelen hvis
 * kortet er lavt, ellers røres ikke høyden. Kortet eier ikke innholdet (ingen ombygging av DOM); valgt høyde eies av kortet, ikke av modellen.
 */
import { klemKortHøyde, høydeVedDrag, erDrag, RK_MIN_PX, RK_MAKS_ANDEL, RK_START_ANDEL, RK_TASTESTEG, lesKortHøyde, lagreKortHøyde } from '../../ui/reisekort.js';

export const TRINN = Object.freeze(['peek', 'halv', 'full']);
const NAVN = { peek: 'kompakt', halv: 'halvt åpen', full: 'høyt oppe' };
/** Så nær laveste/høyeste høyde (px) regnes som «peek»/«full». */
export const TRINN_TOLERANSE_PX = 12;

/** Ren: navnet på en høyde. */
export function trinnForHøyde(h, min, maks) { return h <= min + TRINN_TOLERANSE_PX ? 'peek' : h >= maks - TRINN_TOLERANSE_PX ? 'full' : 'halv'; }

/**
 * @param opt { trinn?, onTrinn?(trinn), vindu?() }  `vindu`: høyden kortet kan fylle (standard: flaten kortet ligger i, ellers skjermen minus menylinjen)
 * @returns { rot, topp, innhold, sett(trinn), trinn(), høyde() } — `topp` (alltid synlig) og `innhold` (synlig over laveste høyde) fylles av kalleren.
 */
export function byggBunnflate(doc, { trinn, onTrinn, vindu } = {}) {
  const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const rot = doc.createElement('section'), handle = doc.createElement('button'), topp = doc.createElement('div'), innhold = doc.createElement('div');
  rot.className = 'rs-ark'; rot.id = 'rs-ark'; rot.setAttribute('aria-label', 'Reiseinformasjon');
  handle.type = 'button'; handle.className = 'rs-ark-handle'; handle.id = 'rs-ark-handle'; handle.setAttribute('aria-controls', 'rs-ark-innhold');
  handle.setAttribute('role', 'slider'); handle.setAttribute('aria-orientation', 'vertical'); handle.setAttribute('aria-label', 'Høyden på reisekortet. Dra, eller bruk piltastene.');
  const strek = doc.createElement('span'); strek.className = 'rs-ark-strek'; strek.setAttribute('aria-hidden', 'true'); handle.append(strek);
  topp.className = 'rs-ark-topp'; topp.id = 'rs-ark-topp';
  innhold.className = 'rs-ark-innhold'; innhold.id = 'rs-ark-innhold';
  rot.append(handle, topp, innhold);

  const _vindu = () => { if (vindu) return Math.max(RK_MIN_PX, vindu()); const fl = rot.offsetParent && rot.offsetParent.clientHeight; if (fl) return fl; const nav = doc.getElementById('app-nav'); return Math.max(RK_MIN_PX, (win ? win.innerHeight : 800) - (nav && nav.offsetHeight ? nav.offsetHeight : 56)); };
  const _min = () => Math.min(Math.max(RK_MIN_PX, Math.ceil((handle.offsetHeight || 0) + (topp.offsetHeight || 0))), Math.round(_vindu() * RK_MAKS_ANDEL));
  const _maks = () => Math.max(_min(), Math.round(_vindu() * RK_MAKS_ANDEL));
  let høyde = 0, navn = 'peek';
  const _sett = (h, { lagre = false, varsle = true } = {}) => {
    høyde = klemKortHøyde(h, _vindu(), _min());
    rot.style.setProperty('--rs-h', høyde + 'px');
    const t = trinnForHøyde(høyde, _min(), _maks());
    rot.dataset.trinn = t; innhold.hidden = t === 'peek';
    handle.setAttribute('aria-valuemin', String(_min())); handle.setAttribute('aria-valuemax', String(_maks())); handle.setAttribute('aria-valuenow', String(høyde));
    handle.setAttribute('aria-valuetext', NAVN[t]);
    if (lagre) lagreKortHøyde(høyde);
    if (t !== navn) { navn = t; if (varsle && onTrinn) onTrinn(t); }
  };

  // Dra-feltet = håndtaket + toppen. Trykk på knapper i toppen virker som før: berøringen blir først et drag etter terskelen, og klikket etter et drag svelges.
  let drag = null;
  const flytt = e => { if (!drag) return; if (!drag.drar && erDrag(drag.y, e.clientY)) { drag.drar = true; rot.classList.add('rs-drar'); } if (drag.drar) _sett(høydeVedDrag(drag.h, drag.y, e.clientY, _vindu(), _min())); };
  const slipp = () => {
    if (!drag) return; const drog = drag.drar; drag = null;
    win.removeEventListener('pointermove', flytt); win.removeEventListener('pointerup', slipp); win.removeEventListener('pointercancel', slipp); rot.classList.remove('rs-drar');
    if (drog) { _sett(høyde, { lagre: true }); const svelg = ev => { ev.stopPropagation(); ev.preventDefault(); }; win.addEventListener('click', svelg, { capture: true, once: true }); setTimeout(() => win.removeEventListener('click', svelg, { capture: true }), 0); }
  };
  const start = e => { if (e.button != null && e.button > 0) return; drag = { y: e.clientY, h: høyde, drar: false }; win.addEventListener('pointermove', flytt); win.addEventListener('pointerup', slipp); win.addEventListener('pointercancel', slipp); };
  handle.addEventListener('pointerdown', start); topp.addEventListener('pointerdown', start);
  handle.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); _sett(høyde + RK_TASTESTEG, { lagre: true }); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); _sett(høyde - RK_TASTESTEG, { lagre: true }); }
    else if (e.key === 'Home') { e.preventDefault(); _sett(_maks(), { lagre: true }); }
    else if (e.key === 'End') { e.preventDefault(); _sett(_min(), { lagre: true }); }
  });
  // Et enkelt trykk på håndtaket (uten drag) veksler mellom laveste høyde og startandelen — for dem som ikke drar.
  handle.addEventListener('click', () => { const t = trinnForHøyde(høyde, _min(), _maks()); _sett(t === 'peek' ? _vindu() * RK_START_ANDEL : _min(), { lagre: true }); });
  if (win) win.addEventListener('resize', () => _sett(høyde));
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => _sett(høyde)).observe(topp);   // toppen kan vokse (flere knapper): laveste høyde følger

  const startH = { peek: () => _min(), halv: () => _vindu() * RK_START_ANDEL, full: () => _maks() }[trinn];
  _sett(startH ? startH() : (lesKortHøyde() != null ? lesKortHøyde() : _vindu() * RK_START_ANDEL), { varsle: false });
  return {
    rot, topp, innhold, høyde: () => høyde, trinn: () => navn,
    /** Åpne/lukk utenfra: 'peek' → laveste, 'halv' → startandel hvis kortet er lavt (ellers uendret), 'full' → høyeste. Ugyldig ignoreres. `varsle:false` melder ikke til kalleren. */
    sett(t, { varsle = true } = {}) { if (!TRINN.includes(t)) return; if (t === 'peek') _sett(_min(), { lagre: true, varsle }); else if (t === 'full') _sett(_maks(), { lagre: true, varsle }); else if (navn === 'peek') _sett(_vindu() * RK_START_ANDEL, { lagre: true, varsle }); },
  };
}
