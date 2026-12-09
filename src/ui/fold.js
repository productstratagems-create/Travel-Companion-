/**
 * FOLDER SOM HUSKES (v1.218.413). Bestilt: «Skjul det meste, la bruker åpne elementene — og husk hva bruker har åpnet.»
 *
 * Før: 11 <details>, og åpen/lukket sto i modulvariabler (`_sideFoldÅpen`, `_atIkkeÅpen` …) — borte ved omlasting.
 * Nå: én definisjon. En fold har et navn (`data-fold="navn"`), standarden er LUKKET, og det brukeren åpner (eller lukker)
 * huskes i `t.folder` (profilnøkkel, i ALL_KEYS) og tømmes av «slett alt appen husker».
 *
 * Det som svarer på fasens kjernespørsmål foldes ikke (når/hvor går jeg av, neste stopp, ankomst): det står alltid åpent.
 */
import { storage } from '../storage.js';

export const FOLD_KEY = 't.folder';

function _les() {
  try { const v = JSON.parse(storage.get(FOLD_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}

/** Er folden åpen? Brukerens eget valg vinner over standarden. */
export function foldÅpen(navn, standard = false) {
  const v = _les()[navn];
  return typeof v === 'boolean' ? v : !!standard;
}

/** Husk at brukeren åpnet eller lukket folden. */
export function settFold(navn, åpen) {
  if (!navn) return;
  try { const o = _les(); o[navn] = !!åpen; storage.set(FOLD_KEY, JSON.stringify(o)); } catch { /* */ }
}

/** «Slett alt appen husker»: glem hva som er åpnet. */
export function glemFolder() { try { storage.remove(FOLD_KEY); } catch { /* */ } }

/** Attributtene for en <details> i en HTML-streng: `<details${foldAttr('navn')}>`. */
export function foldAttr(navn, standard = false) {
  return ' data-fold="' + navn + '"' + (foldÅpen(navn, standard) ? ' open' : '');
}

/** Sett `open` på alle folder under `rot` (statisk DOM som ikke tegnes på nytt). */
export function anvendFold(rot = typeof document !== 'undefined' ? document : null) {
  if (!rot || !rot.querySelectorAll) return;
  rot.querySelectorAll('details[data-fold]').forEach(d => { d.open = foldÅpen(d.dataset.fold, d.hasAttribute('data-fold-standard')); });
}

let _bundet = false;
/** `toggle` bobler ikke: én capture-lytter husker hver fold som får et navn. */
export function bindFold(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || _bundet) return;
  _bundet = true;
  doc.addEventListener('toggle', e => {
    const d = e.target;
    if (d && d.tagName === 'DETAILS' && d.dataset && d.dataset.fold) settFold(d.dataset.fold, d.open);
  }, true);
}
