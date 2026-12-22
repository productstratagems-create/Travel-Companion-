/**
 * BIL-MODUS, ETAPPE 1 (v1.218.652): «Kjører du bil?». Appen kan IKKE skille bil fra buss/tog på fart alene (fartsgrensen ≈ 10 km/t er en hypotese, src/ferdselVurdering.js) — derfor tilbyr den, og brukeren bekrefter.
 * Bekreftet bil → tavla holdes tilbake (gangtid, «rekker du den» og kortene vises ikke; ingenting slettes, de tegnes igjen når modusen slutter). Aldri bil automatisk; aldri bil mens en kollektivtur er låst. Ren.
 */

import { storage } from './storage.js';

export const BIL_KEY_TVING = 't.bilTving';     // innstilling: «Alltid på» (v1.218.657)
export const BIL_KEY_JA = 't.bilJa';           // lokal teller: hvor mange ganger «Ja» er trykket (pull-signalet, ingenting sendes)
export const BIL_TTL_MS = 3 * 3600_000;        // bekreftet bil gjelder så lenge, om du ikke stopper
export const BIL_STILLE_MS = 5 * 60_000;       // stått stille så lenge: kjøreturen er over
export const NEI_TTL_MS = 30 * 60_000;         // «nei» gjelder så lenge før appen spør igjen

/**
 * @param {{iFart:boolean, kollektiv:boolean, svar:{mode:'bil'|'nei', tid:number}|null, sistFart:number|null, nå:number}} o
 * @returns {'bil'|'tilbud'|'ingen'}
 */
export function bilTilstand({ iFart, kollektiv, svar, sistFart, nå, tving = false }) {
  if (kollektiv) return 'ingen';   // bekreftet kollektivtur vinner også over tvang
  if (tving) return 'bil';         // innstillingen «Alltid på»: ingen fart, ingen svar, ingen stille-utløp
  if (svar && svar.mode === 'bil' && nå - svar.tid < BIL_TTL_MS) {
    const stille = !iFart && Number.isFinite(sistFart) && nå - sistFart >= BIL_STILLE_MS;
    return stille ? 'ingen' : 'bil';
  }
  if (svar && svar.mode === 'nei' && nå - svar.tid < NEI_TTL_MS) return 'ingen';
  if (!iFart) return 'ingen';
  return 'tilbud';   // står til det er besvart
}

export function bilTilbudHtml() {
  return '<section class="bil-kort bil-tilbud" aria-label="Kjører du bil?"><div class="bil-spm">Kjører du bil?</div>'
    + '<div class="bil-valg"><button type="button" class="bil-knapp bil-ja" data-bil="ja">Ja, jeg kjører</button>'
    + '<button type="button" class="bil-knapp" data-bil="nei">Nei, jeg sitter på kollektivt</button></div></section>';
}
/** Kompakt (v1.218.655): én linje, så resten av skjermen går til det du trenger. Gangtid og stoppoverskrift skjules av CSS mens `bil-modus` står på visningen. */
export function bilKortHtml() {
  return '<section class="bil-kort bil-kompakt" aria-label="Du kjører"><span class="bil-spm">Du kjører</span>'
    + '<button type="button" class="bil-slutt" data-bil="nei">Jeg kjører ikke likevel</button></section>';
}

/** Innstillingen «bil-modus: Alltid på» (v1.218.657). Huskes mellom økter. */
export const bilTving = () => { try { return storage.get(BIL_KEY_TVING) === '1'; } catch { return false; } };
export function settBilTving(på, doc = typeof document !== 'undefined' ? document : null) {
  try { på ? storage.set(BIL_KEY_TVING, '1') : storage.remove(BIL_KEY_TVING); } catch { /* */ }
  if (doc && doc.querySelectorAll) doc.querySelectorAll('#pref-bil .pref-btn').forEach(b => b.classList.toggle('active', b.dataset.val === (på ? 'på' : 'auto')));
  if (typeof window !== 'undefined' && window._bilTvingEndret) window._bilTvingEndret();
}
export function initBilTving(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return;
  settBilTving(bilTving(), doc);
  doc.querySelectorAll('#pref-bil .pref-btn').forEach(b => { if (!b._bundet) { b._bundet = true; b.addEventListener('click', () => settBilTving(b.dataset.val === 'på', doc)); } });
}
