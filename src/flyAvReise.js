/**
 * STOPPET NÆRMEST FLYPLASSEN FOR EN HEL REISE (v1.218.566). Raden bruker stoppene videre på turen (`stopsAhead`); en reise med bytte (kombiKall: `_allLegs`) har flere etapper, og stoppet nærmest flyplassen kan ligge på en av dem.
 * Her: det av ALLE kollektivetappenes endepunkter (fromPlace/toPlace) som ligger nærmest flyplassen. Gange teller ikke. Ren.
 */
import { stoppNærmestFlyplass } from './api/flyplasser.js';

export function flyAvFraBein(legs, fly) {
  if (!fly || !Array.isArray(legs)) return null;
  const stopper = [];
  for (const l of legs) {
    if (!l || !l.mode || l.mode === 'foot') continue;
    for (const p of [l.fromPlace, l.toPlace]) {
      if (p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)) stopper.push({ name: p.name || '', id: (p.quay && p.quay.stopPlace && p.quay.stopPlace.id) || (p.stopPlace && p.stopPlace.id) || null, lat: p.latitude, lon: p.longitude });
    }
  }
  return stoppNærmestFlyplass(stopper, fly);
}
