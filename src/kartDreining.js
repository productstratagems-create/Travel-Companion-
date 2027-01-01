/**
 * KARTET FØLGER RETNINGEN DIN (v1.218.838). Ren: hvor mye kartet skal dreies, og hvor på skjermen du skal stå. Tegningen er i `views/selected.js`.
 *
 * Fortegnet: kartets dreining (leaflet-rotate) er med klokka. Det som ligger `g` grader fra nord, havner `g + dreining` på skjermen. Kursen opp = dreining −kurs.
 */
const norm = g => ((g % 360) + 360) % 360;
/** Retning fra nord → retning på skjermen (0 = opp). Én definisjon, brukt av kjeglen, nordnåla og dreiingen. */
export const retningPåSkjerm = (grader, dreining) => norm(grader + (dreining || 0));

/** Mindre enn dette er håndbevegelser: kartet står stille. */
export const DØDSONE_GRADER = 8;
/** Nærmere enn dette er vi framme med dreiingen. */
const FRAMME_GRADER = 1;
/** Andel av resten per skjermbilde: mykt inn mot målet. */
const ANDEL = 0.2;

/** Neste skjermbilde. Uten kurs, eller innenfor dødsonen når kartet står: ingen endring. Korteste vei rundt. */
export function nesteDreining({ dreining, kurs, beveger = false }) {
  const nå = norm(dreining || 0);
  if (!Number.isFinite(kurs)) return { dreining: nå, beveger: false };
  const igjen = norm(-kurs - nå + 180) - 180;
  if (!beveger && Math.abs(igjen) < DØDSONE_GRADER) return { dreining: nå, beveger: false };
  if (Math.abs(igjen) < FRAMME_GRADER) return { dreining: norm(-kurs), beveger: false };
  return { dreining: norm(nå + igjen * ANDEL), beveger: true };
}

/** Så langt ned i den synlige delen står du: mest av kartet er veien foran deg. */
export const DIN_HØYDE = 0.72;
/** Der prikken din skal stå (px i kartet), under stripa som dekker `topp`. */
export function dinPlass({ bredde, høyde, topp = 0 }) {
  return { x: Math.round(bredde / 2), y: Math.round(topp + (høyde - topp) * DIN_HØYDE) };
}
