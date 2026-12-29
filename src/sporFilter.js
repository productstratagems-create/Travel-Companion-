/**
 * SPOR SOM FILTER (v1.218.756). Ren. Spor tilhører stoppet; valget gjelder bare der. Avganger UTEN kjent spor skjules aldri: appen kan ikke si at de ikke passer,
 * og stillhet leses som «alt er i orden» — de beholdes og telles i filterlinja. `sporAv(rad)` leveres av kalleren (samme definisjon som tavleRad: publicCode ellers kaiKode).
 */
const _tall = (a, b) => (Number.isFinite(+a) && Number.isFinite(+b) ? +a - +b : String(a).localeCompare(String(b), 'nb'));

/** Distinkte spor blant radene, i tallrekkefølge; `null` når det er færre enn to ulike (da er det ikke noe å velge). */
export function sporValg(rader, sporAv) {
  const s = [...new Set((rader || []).map(sporAv).filter(x => x != null && x !== ''))].sort(_tall);
  return s.length >= 2 ? s : null;
}
/** Kjent annet spor skjules; ukjent beholdes og telles. Tomt valg: alt. */
export function filtrerSpor(rader, valgte, sporAv) {
  if (!valgte || !valgte.length) return { synlige: rader, ukjent: 0 };
  let ukjent = 0;
  const synlige = rader.filter(x => { const s = sporAv(x); if (s == null || s === '') { ukjent++; return true; } return valgte.includes(String(s)); });
  return { synlige, ukjent };
}
export function sporTekst(valgte, ukjent = 0) {
  if (!valgte || !valgte.length) return '';
  return 'bare spor ' + valgte.join(', ') + (ukjent > 0 ? ' · ' + ukjent + ' uten kjent spor' : '');
}
export function veksleSpor(valgte, spor) {
  return valgte.includes(spor) ? valgte.filter(x => x !== spor) : [...valgte, spor];
}
