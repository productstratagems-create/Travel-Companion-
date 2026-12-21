/**
 * OBSERVASJONSFLATE (v1.218.617, AP3). Én smal, skrivebeskyttet flate som
 * lar en test- eller simuleringsharness lese det appen *allerede har regnet
 * ut* — bearbeidede tavlerader, siste anbefaling med grunnlag, ombord-dom —
 * i stedet for å gjette det ut av DOM-en. Den regner ingenting selv, endrer
 * ingenting og påvirker ikke skjermen.
 *
 * Kilder registrerer en funksjon som gir et lite, ferdig utvalg (aldri hele
 * interne objekter). `observasjon()` kaller dem alle, isolerer feil per
 * kilde og gir en ren JSON-kopi, slik at leseren ikke kan endre noe tilbake.
 * Den er bare koblet til `window.__obs` når `window.__probe` er satt FØR
 * appen starter (se main.js) — vanlige brukere får den ikke.
 */
const kilder = new Map();

/** Registrer (eller bytt ut) en kilde. `fn(nå)` gir et JSON-serialiserbart utvalg. */
export function registrerObservator(navn, fn) {
  if (typeof navn === 'string' && navn) { if (typeof fn === 'function') kilder.set(navn, fn); else kilder.delete(navn); }
}

/** Alle kilder nå. Feil i én kilde gir `{ feil }` for den, og stopper ikke de andre. */
export function observasjon(nå = Date.now()) {
  const ut = { nå };
  for (const [navn, fn] of kilder) {
    try { ut[navn] = fn(nå); } catch (e) { ut[navn] = { feil: String((e && e.message) || e) }; }
  }
  try { return JSON.parse(JSON.stringify(ut)); } catch (e) { return { nå, feil: 'ikke serialiserbar: ' + String((e && e.message) || e) }; }
}

export function _nullstillObservatorer() { kilder.clear(); }
