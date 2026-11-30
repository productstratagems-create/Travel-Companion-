/** Entur-mønstre (rene): tidene i ett tripPattern. Ingen nettverk. */
const _t = s => (s ? Date.parse(s) : NaN);
const _start = l => _t(l.expectedStartTime || l.aimedStartTime);
const _slutt = l => _t(l.expectedEndTime || l.aimedEndTime);

/** Når du går fra stedet, første kollektivavgang, ankomst, linjer, bytter og om tidene er sanntid (ellers rutetid). */
export function mønsterTider(tp) {
  const legs = (tp && tp.legs) || [], kol = legs.filter(l => l && l.mode && l.mode !== 'foot');
  if (!legs.length) return null;
  const k0 = kol[0], avg = k0 ? _t((k0.fromEstimatedCall && (k0.fromEstimatedCall.expectedDepartureTime || k0.fromEstimatedCall.aimedDepartureTime)) || k0.expectedStartTime || k0.aimedStartTime) : NaN;
  const linjer = kol.map(l => { const ln = l.serviceJourney && l.serviceJourney.line; return { kode: ln && ln.publicCode, modus: l.mode, farge: ln && ln.presentation && ln.presentation.colour, fra: l.fromPlace && l.fromPlace.name, til: l.toPlace && l.toPlace.name }; });
  return { start: _start(legs[0]), slutt: _slutt(legs[legs.length - 1]), avgang: avg, kollektiv: kol.length > 0, linjer, bytter: Math.max(0, kol.length - 1),
    sanntid: kol.length ? kol.every(l => !!(l.fromEstimatedCall && l.fromEstimatedCall.realtime)) : null };
}
/** Stabil nøkkel for et mønster (samme avgang, ankomst og linjer = samme alternativ på tvers av søk). */
export const mønsterNøkkel = t => `${t.avgang}|${t.slutt}|${t.linjer.map(l => l.kode).join('>')}`;
