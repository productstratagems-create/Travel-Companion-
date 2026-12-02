/**
 * SCORE FOR STEDER (ren): +1 for hvert sted i en tur HVER GANG turen lagres. Scoren følger selve opplevelsen (ikke tur-id, som bare er retning + stopp), så et sted teller likt på tvers av turer og datoer.
 * Telleren ligger lokalt på enheten (`t.utfluktScore`, følger profilen); startscore fra koden ligger i stedScoreFrø.js. «Anbefalt» bruker summen (turmodell.js `sorter`).
 */
export const SCORE_TAK = 300;   // høyst så mange steder huskes (de sist lagrede); telleren vokser ikke ubegrenset

/** Stabil nøkkel for et sted: Wikidata-id om vi har den, ellers navn (små bokstaver) + posisjon med 4 desimaler (≈10 m). null uten nok til en stabil nøkkel. */
export function stedNøkkel(o) {
  if (!o) return null;
  if (typeof o.qid === 'string' && o.qid.trim()) return 'q:' + o.qid.trim();
  const k = o.koordinat || o, navn = typeof o.navn === 'string' ? o.navn.trim().toLowerCase() : '';
  return navn && Number.isFinite(k.lat) && Number.isFinite(k.lon) ? `${navn}|${k.lat.toFixed(4)},${k.lon.toFixed(4)}` : null;
}

/** +1 pr. gyldig nøkkel. `lager` = { les(), skriv(obj) }. Sist lagrede står sist (eldste faller først ved taket). Ødelagt lagret verdi starter på nytt. */
export function lagreScore(lager, nøkler) {
  const les = lager.les(), g = les && typeof les === 'object' && !Array.isArray(les) ? les : {}, ut = {};
  for (const [k, v] of Object.entries(g)) if (Number.isInteger(v) && v > 0) ut[k] = v;
  for (const k of nøkler || []) { if (typeof k !== 'string' || !k) continue; const n = (ut[k] || 0) + 1; delete ut[k]; ut[k] = n; }
  const nøkkelListe = Object.keys(ut); for (const k of nøkkelListe.slice(0, Math.max(0, nøkkelListe.length - SCORE_TAK))) delete ut[k];
  lager.skriv(ut); return ut;
}

/** Turens score: summen over turens steder av enhetens teller og scoren fra koden. Ugyldige verdier teller som 0. */
export function turScore(nøkler, lokal, frø) {
  let s = 0; for (const k of nøkler || []) { const l = lokal && lokal[k], f = frø && frø[k] && frø[k].score; s += (Number.isInteger(l) && l > 0 ? l : 0) + (Number.isInteger(f) && f > 0 ? f : 0); } return s;
}
