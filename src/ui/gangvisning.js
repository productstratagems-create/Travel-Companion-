/**
 * GANGVISNINGEN (v1.218.824). Bestilt med skjermbilde (74 fra Munkerudkleiva): en tydelig knapp på kartet som legger til rette for å se gangruta i detalj og gå rett til stoppet. Ren (ingen DOM/state): når knappen vises, og hva stripa over kartet sier, av tallene skjermen alt har.
 */
import { OPP_VIS_M } from '../gangStigning.js';

/** Knappen vises bare når gangen er det du skal gjøre nå (samme `gangGjelder` som PÅ-lappen og gangruta) og det finnes en påstigning å gå til. */
export function gangvisningVis({ gangGjelder, avgått, harPåstigning }) {
  return !!gangGjelder && !avgått && !!harPåstigning;
}

/** «Munkerudkleiva · 240 m · 8 min · gå senest 18:32». Bare ledd som er kjent; tall som ikke er tall utelates, aldri «NaN». */
export function gangStripe({ navn, distM, mins, oppM, senestTekst, fmtVarighet, avgått = false }) {
  const ledd = [];
  if (navn) ledd.push(navn);
  if (Number.isFinite(distM) && distM > 0) ledd.push(distM < 1000 ? Math.round(distM) + ' m' : (distM / 1000).toFixed(1) + ' km');
  if (Number.isFinite(mins) && mins >= 1) ledd.push(fmtVarighet(mins));
  if (Number.isFinite(oppM) && oppM >= OPP_VIS_M) ledd.push(Math.round(oppM) + ' m opp');   // hvorfor det tar lengre tid (v1.218.846)
  if (avgått) ledd.push('avgangen er gått');
  else if (senestTekst) ledd.push('gå senest ' + senestTekst);
  return ledd.join(' · ');
}

/**
 * STRIPAS TOPP (v1.218.828). Rapportert med skjermbilde: stripa øverst i det utvidede kartet var klippet av statuslinja, som appen tegner OPPÅ siden. Stripa står `margin` px under det som er synlig: under statuslinja når kartets topp er bak den, ellers under kartets egen topp. Ren (px).
 * @param kartTopp    kartets topp i viewporten (getBoundingClientRect().top)
 * @param statusBunn  bunnen av det faste statuslaget (høyden på body::before)
 */
export function stripeTopp(kartTopp, statusBunn, margin = 10) {
  const k = Number.isFinite(kartTopp) ? kartTopp : 0, s = Number.isFinite(statusBunn) ? statusBunn : 0;
  return Math.max(margin, Math.round(s - k + margin));
}
