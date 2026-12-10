/**
 * Abonnement på «hvor du er» (v1.218.434, steg 6). Skjermene har spurt `hvorErDu()` hver tikk og selv avgjort om noe har endret seg. Her sier ÉN
 * plass fra når det som betyr noe for en leser har endret seg — ikke per fiks. Signaturen er det en leser faktisk skiller på: kilde, ro-punktet
 * (rundet til ca. 10 m), om posisjonen er grå, om valgt-sted-spørsmålet står, og nærmeste stopp. Ren bortsett fra abonnentlista; modulen importerer ingenting.
 * Drives av scheduler (render-tikket); kall `sjekk(hvorErDu())`.
 */
const abonnenter = new Set();
let sist = null;

/** Det en leser skiller på. Ren. */
export function signatur(h) {
  if (!h) return '';
  const r = n => (Number.isFinite(n) ? Math.round(n * 1e4) / 1e4 : '');   // ca. 10 m
  return [h.kilde, h.ll && r(h.ll.lat), h.ll && r(h.ll.lon), h.grå ? 'grå' : '', h.valgtAvvik && h.valgtAvvik.spør ? 'spør' : '', h.stopp && h.stopp.navn].join('|');
}
/** Registrer. Svarer med en funksjon som avregistrerer. fn får (h). */
export function abonner(fn) { abonnenter.add(fn); return () => abonnenter.delete(fn); }
/** Varsle abonnentene bare når signaturen er en annen enn sist. Returnerer om det ble varslet. */
export function sjekk(h) {
  const s = signatur(h);
  if (s === sist) return false;
  sist = s;
  abonnenter.forEach(fn => { try { fn(h); } catch { /* én leser skal ikke stoppe de andre */ } });
  return true;
}
export function _tilbakestill() { abonnenter.clear(); sist = null; }
