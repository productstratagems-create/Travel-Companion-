/**
 * HYSTERESE I KARTNØKLER (v1.218.395). Rapportert (skjermopptak): elementene på kartene blinker. Reprodusert i nettleser med ekte data og
 * GPS-jitter: posisjonen i nøkkelen ble avrundet til tre desimaler (~100 m); står du nær en avrundingskant, flipper nøkkelen mellom to
 * verdier for hver GPS-fiks, og hele kartet (lapper, streker, markører) tegnes på nytt hvert sekund. En rutenettskant er ikke en terskel.
 * Nøkkelen bytter bare når du har flyttet deg minst POS_HYST_M fra der den sist ble satt. Ren. Delt av Auto-tavle og Rute.
 */
import { metresBetween } from '../haversine.js';

export const POS_HYST_M = 60;
export function snapPos(p, forrige, m = POS_HYST_M) {
  if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return null;
  if (forrige && metresBetween(p, forrige) < m) return forrige;
  return { lat: p.lat, lon: p.lon };
}
/** Samme tall til du har flyttet deg (ny `pos`-referanse): ±1 minutt på en avrundingskant er ikke en endring. Ren. */
export function snapMin(forrige, ny, posEndret) {
  if (!Number.isFinite(ny)) return ny;
  return !posEndret && Number.isFinite(forrige) && Math.abs(ny - forrige) <= 1 ? forrige : ny;
}
