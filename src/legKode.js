/** Linjekoden på en etappe i et reisesøk (v1.218.651). Entur har den under `serviceJourney.line.publicCode` (src/api/queries.js), ikke på etappen selv; `leg.line` er reserve. Én definisjon. Ren. */
export function legLinjeKode(leg) {
  const sj = leg && leg.serviceJourney && leg.serviceJourney.line && leg.serviceJourney.line.publicCode;
  return String(sj || (leg && leg.line && leg.line.publicCode) || '');
}
