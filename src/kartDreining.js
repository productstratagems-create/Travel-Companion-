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
export function dinPlass({ bredde, høyde, topp = 0, bunn = 0 }) {
  return { x: Math.round(bredde / 2), y: Math.round(topp + Math.max(0, høyde - topp - bunn) * DIN_HØYDE) };
}

/**
 * ZOOMEN I GANGRUTA (v1.218.847): så nær som mulig med neste sving i bildet. Rapportert: «trenger at zoomen er sentrert rundt brukers pos og neste sving».
 * Er svingen langt unna, stopper den på `GANG_ZOOM.min`: nærområdet ditt er viktigere enn en sving du ikke skal ta ennå.
 */
export const GANG_ZOOM = Object.freeze({ min: 17, maks: 18.5 });   // min er ZOOM.GANG (bundet av test). Nærmere enn 18,5 er det bare husnumre igjen, ingen gatenavn (sett i skjermbilde).
/** Svingen skal stå et stykke under stripa, ikke i kanten. */
const SVING_ANDEL = 0.75;
/** MapLibres kamera: avstanden til kartets midtpunkt i antall karthøyder (synsfelt 36,87°). */
const KAMERA = 1.5;
/**
 * @param m       meter til neste sving (eller stoppet)
 * @param fri     px fra plassen din og opp til stripa
 * @param høyde   kartets høyde i px, `skrå` vinkelen i grader: på skrå får mer av veien plass på de samme pikslene
 * @param forrige zoomen som står: den beholdes til svingen er halvparten så langt unna, eller ikke lenger får plass
 */
export function gangZoom({ m, fri, lat, høyde = 0, skrå = 0, forrige = null, trinn = 0.5 }) {
  if (!Number.isFinite(m) || !(fri > 0) || !Number.isFinite(lat)) return forrige != null ? forrige : GANG_ZOOM.min + 1;
  const y = fri * SVING_ANDEL, v = skrå * Math.PI / 180, f = KAMERA * høyde, nevner = f * Math.cos(v) - y * Math.sin(v);
  const px = skrå && f > 0 ? (nevner > 0 ? y * f / nevner : Infinity) : y;
  const klem = z => Math.max(GANG_ZOOM.min, Math.min(GANG_ZOOM.maks, z));
  const rå = Math.log2(156543.034 * Math.cos(lat * Math.PI / 180) * px / Math.max(1, m));
  if (forrige != null && forrige <= rå + 0.25 && forrige > rå - 1) return forrige;
  return klem(Math.floor(rå / trinn + 1e-9) * trinn);
}
