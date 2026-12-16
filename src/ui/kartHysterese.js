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

/** Så lenge en verdi som forsvinner (blir null) regnes som støy før kartet får vite det (GPS-/gangtid-flimmer). */
export const KART_RO_NULL_MS = 10_000;
/** Så lenge en ny anbefaling må holde før kartet bytter (ikke et sekunds blafring mellom to stopp). */
export const KART_RO_BYTT_MS = 3_000;
/**
 * RO FOR INNGANGER SOM FLIMRER (v1.218.558, «Kartet er urolig»). Reprodusert i ekte app med GPS-støy: gangtiden og kortets anbefaling svingte mellom verdi og null
 * (og mellom to stopp) fra sekund til sekund, og hver svingning endret kartnøkkelen → symbolene byttet, rute og innramming hoppet. En verdi gjelder først når den har holdt
 * i `byttMs` (to ulike verdier) eller `nullMs` (borte); til da står forrige. Første verdi gjelder med en gang. `t` er tilstanden (et tomt objekt som huskes), `nøkkel` gjør en verdi
 * sammenlignbar. Den siste verdien som svarer til gjeldende nøkkel er den som returneres (aldri et gammelt objekt). Ren bortsett fra `t`.
 */
export function roligVerdi(t, ny, nøkkel, nå, { nullMs = 0, byttMs = 0 } = {}) {
  const nk = ny == null ? null : nøkkel(ny);
  if (!('verdi' in t)) { t.verdi = ny; t.nk = nk; t.kand = undefined; return ny; }
  if (nk === t.nk) { if (ny != null) t.verdi = ny; t.kand = undefined; return t.verdi; }
  const vent = ny == null ? nullMs : byttMs, k = nk === null ? '∅' : 'k:' + nk;
  if (vent <= 0) { t.verdi = ny; t.nk = nk; t.kand = undefined; return ny; }
  if (!t.kand || t.kand.k !== k) t.kand = { k, siden: nå };
  if (nå - t.kand.siden >= vent) { t.verdi = ny; t.nk = nk; t.kand = undefined; }
  return t.verdi;
}
