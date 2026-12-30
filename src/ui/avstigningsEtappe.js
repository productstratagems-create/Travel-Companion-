/**
 * HVILKEN ETAPPE GÅR DU AV PÅ? (v1.218.779, bestilt). «Går du av et annet sted?» gjelder reisens SISTE etappe: for en reise med flere etapper er det
 * der du faktisk velger fritt hvor du går av, ikke et stopp på bussen halvveis. Én definisjon, ren (ingen DOM/state), brukt av valglista,
 * klikkhåndteringen, «opplevelser ved målet» og ankomsttiden.
 *
 * @param c   avgangen/reisen (`_isTransfer`, `_legs`)
 * @param dir tavleretningen ({from, stopId, _fromLat, _fromLon})
 * @returns {{ call, fromName, fraId, fraLL, etappe:'siste'|'første' }}  samme argumenter som `stopsAhead(call, fromName, now, fraId, fraLL)`
 */
export function avstigningsKilde(c, dir) {
  const legs = c && c._isTransfer && Array.isArray(c._legs) ? c._legs.filter(l => l && l.serviceJourney) : [];
  const siste = legs.length > 1 ? legs[legs.length - 1] : null;
  const fp = siste && siste.fromPlace;
  if (siste && fp && fp.name) {
    const sp = fp.quay && fp.quay.stopPlace;
    return {
      etappe: 'siste',
      call: { serviceJourney: siste.serviceJourney, quay: fp.quay || null, aimedDepartureTime: siste.aimedStartTime || null, expectedDepartureTime: siste.expectedStartTime || siste.aimedStartTime || null },
      fromName: fp.name,
      fraId: (sp && sp.id) || null,
      fraLL: Number.isFinite(fp.latitude) && Number.isFinite(fp.longitude) ? { lat: fp.latitude, lon: fp.longitude } : null,
    };
  }
  return {
    etappe: 'første', call: c, fromName: dir && dir.from, fraId: (dir && dir.stopId) || null,
    fraLL: dir && Number.isFinite(dir._fromLat) && Number.isFinite(dir._fromLon) ? { lat: dir._fromLat, lon: dir._fromLon } : null,
  };
}
