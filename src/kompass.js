/**
 * TELEFONENS RETNING (v1.218.834). GPS-kursen finnes først når du går og er rykkete når du står; kompasset sier hvilken vei telefonen peker, også stille. Ren (grader, ingen DOM).
 * Kompasset måler TELEFONEN, ikke deg: det stemmer når telefonen holdes flatt foran deg (slik navigasjonsapper antar). Går du raskt, er GPS-kursen sikrere og vinner.
 */
export const KOMPASS_MAKS_UNØYAKTIGHET = 25;   // grader (iOS: webkitCompassAccuracy; høyere = dårligere)
export const GPS_FORETREKKES_MS = 1;           // m/s: over dette går du, og sporet er sikrere enn hvordan telefonen holdes

const norm = g => ((g % 360) + 360) % 360;

/** Retning (0–360, fra nord) fra en deviceorientation-hendelse, eller null. iOS: webkitCompassHeading; ellers bare absolutt alpha (ikke relativ: den peker mot et vilkårlig start). */
export function retningFra(ev) {
  if (!ev) return null;
  if (Number.isFinite(ev.webkitCompassHeading)) return norm(ev.webkitCompassHeading);
  if (ev.absolute === true && Number.isFinite(ev.alpha)) return norm(360 - ev.alpha);
  return null;
}
/** Nøyaktighet i grader (lavere = bedre), null når enheten ikke oppgir den. iOS sier NEGATIVT når kompasset er ugyldig (ikke kalibrert): da uendelig dårlig, ikke «ukjent» (v1.218.837). */
export function nøyaktighetFra(ev) {
  if (!ev || !Number.isFinite(ev.webkitCompassAccuracy)) return null;
  return ev.webkitCompassAccuracy < 0 ? Infinity : ev.webkitCompassAccuracy;
}
/** Sirkulært lavpass: jevner ut uten hopp over 359→1. `a` er vekten på det nye (0–1). */
export function glatt(forrige, ny, a = 0.25) {
  if (!Number.isFinite(ny)) return Number.isFinite(forrige) ? forrige : null;
  if (!Number.isFinite(forrige)) return norm(ny);
  const d = ((ny - forrige + 540) % 360) - 180;
  return norm(forrige + a * d);
}
/** Hvilken kurs som gjelder: kompass når du står/går sakte og det er godt nok, ellers GPS, ellers ingen. */
export function velgKurs({ kompass, nøyaktighet, gps, fartMS } = {}) {
  const gpsOk = Number.isFinite(gps), fort = Number.isFinite(fartMS) && fartMS > GPS_FORETREKKES_MS;
  const kompassOk = Number.isFinite(kompass) && !(nøyaktighet != null && nøyaktighet > KOMPASS_MAKS_UNØYAKTIGHET);
  if (gpsOk && fort) return { kurs: gps, kilde: 'gps' };
  if (kompassOk) return { kurs: kompass, kilde: 'kompass' };
  if (gpsOk) return { kurs: gps, kilde: 'gps' };
  return { kurs: null, kilde: null };
}
