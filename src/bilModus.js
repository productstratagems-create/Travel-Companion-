/**
 * BIL-MODUS, ETAPPE 1 (v1.218.652): «Kjører du bil?». Appen kan IKKE skille bil fra buss/tog på fart alene (fartsgrensen ≈ 10 km/t er en hypotese, src/ferdselVurdering.js) — derfor tilbyr den, og brukeren bekrefter.
 * Bekreftet bil → tavla holdes tilbake (gangtid, «rekker du den» og kortene vises ikke; ingenting slettes, de tegnes igjen når modusen slutter). Aldri bil automatisk; aldri bil mens en kollektivtur er låst. Ren.
 */

import { storage } from './storage.js';

export const BIL_KEY_TVING = 't.bilTving';     // innstilling: «Alltid på» (v1.218.657)
export const BIL_KEY_JA = 't.bilJa';           // lokal teller: hvor mange ganger «Ja» er trykket (pull-signalet, ingenting sendes)
export const BIL_TTL_MS = 3 * 3600_000;        // bekreftet bil gjelder så lenge etter siste fart (v1.218.787: fornyes av bevegelse, ikke bare fra svaret)
export const NEI_TTL_MS = 30 * 60_000;         // «nei» gjelder så lenge før appen spør igjen
export const BIL_KEY_SVAR = 't.bilSvar';       // svaret huskes (v1.218.787): omstart og bakgrunn glemmer det ikke
// Når slutter bil av seg selv? Ikke av å stå stille (bensinstasjon, lading, kafé er nettopp bruken), men av at bilen har stått parkert og du så GÅR. Tersklene er hypoteser, ikke målt på ekte turer.
export const BIL_PARKERT_MS = 3 * 60_000;      // stått stille så lenge = parkert
export const BIL_GANG_MS = 3 * 60_000;         // og så gått så lenge = kjøreturen er over
export const STILLE_MS_FART = 0.5, GANG_MIN_MS_FART = 0.7, GANG_MAKS_MS_FART = 2.5;   // m/s

/** Husket svar (lokalt, følger profilen). Ugyldig lagring gir null. */
export function lesBilSvar() {
  try { const v = JSON.parse(storage.get(BIL_KEY_SVAR) || 'null'); return v && (v.mode === 'bil' || v.mode === 'nei') && Number.isFinite(v.tid) ? v : null; } catch { return null; }
}
export function lagreBilSvar(svar) { try { svar ? storage.set(BIL_KEY_SVAR, JSON.stringify(svar)) : storage.remove(BIL_KEY_SVAR); } catch { /* */ } }

/**
 * Gangtilstand etter stillstand (ren). `st` = {stilleSiden, parkert, gangFra}; ukjent fart endrer ingenting. Fart over gangfart (bilen kjører) nullstiller alt.
 * Gange teller bare etter parkering: å krabbe i kø (gangfart uten forutgående stillstand) er ikke at du har gått fra bilen.
 */
export function bilGangTikk(st, { fartMS, nå }) {
  const s = st || { stilleSiden: null, parkert: false, gangFra: null };
  if (!Number.isFinite(fartMS)) return s;
  if (fartMS > GANG_MAKS_MS_FART) return { stilleSiden: null, parkert: false, gangFra: null };
  if (fartMS < STILLE_MS_FART) {
    const stilleSiden = s.stilleSiden ?? nå;
    return { stilleSiden, parkert: s.parkert || nå - stilleSiden >= BIL_PARKERT_MS, gangFra: s.gangFra };
  }
  if (fartMS >= GANG_MIN_MS_FART) {
    if (!s.parkert) return { stilleSiden: null, parkert: false, gangFra: null };
    return { ...s, gangFra: s.gangFra ?? nå };
  }
  return s;
}
export const gangSidenAv = st => (st && st.parkert && Number.isFinite(st.gangFra) ? st.gangFra : null);

/**
 * SISTE BRUKERUTSAGN GJELDER (v1.218.788): har du sagt at du kjører, er en låst tur eller en «om bord»-tolkning bare appens antakelse (bil langs en busslinje ligner på buss) og slår aldri det du sa.
 * Din egen startede reise (`jny`, «Reis») er en nyere beskjed og vinner. Ren; eneste sted som avgjør dette.
 */
export const kollektivGjelder = ({ bilFast, lås, ombord, jny }) => !!jny || (!bilFast && !!(lås || ombord));

/**
 * @param {{iFart:boolean, kollektiv:boolean, svar:{mode:'bil'|'nei', tid:number, sist?:number}|null, sistFart:number|null, gangSiden?:number|null, nå:number}} o
 * @returns {'bil'|'tilbud'|'ingen'}
 */
export function bilTilstand({ iFart, kollektiv, svar, sistFart, nå, tving = false, gangSiden = null }) {
  if (kollektiv) return 'ingen';   // bekreftet kollektivtur vinner også over tvang
  if (tving) return 'bil';         // innstillingen «Alltid på»: ingen fart, ingen svar, ingen stille-utløp
  if (svar && svar.mode === 'bil') {
    const sist = Math.max(svar.tid, Number.isFinite(svar.sist) ? svar.sist : 0, Number.isFinite(sistFart) ? sistFart : 0);
    if (nå - sist < BIL_TTL_MS) return Number.isFinite(gangSiden) && nå - gangSiden >= BIL_GANG_MS ? 'ingen' : 'bil';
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
