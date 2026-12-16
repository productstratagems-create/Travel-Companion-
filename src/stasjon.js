/**
 * INNE PÅ STASJONEN (v1.218.560, Reisekort iterasjon 17). «Ved stoppet» var en fast radius (120 m) rundt stoppestedets midtpunkt, og gangen regnet til midtpunktet.
 * På en stor stasjon (Oslo S) kan perrongene ligge 200 m fra midtpunktet: du står på stasjonen, men regnes som «gå 3 min» til et punkt du ikke skal til.
 * Her: stasjonens størrelse (lengste avstand til en perrong + margin) og gangen til RADENS EGEN perrong. Ren: perrongene kommer fra src/api/quays.js, posisjonen sendes inn.
 */
import { haver, AT_STOP_M } from './geo.js';
import { plattformMedKode } from './api/quays.js';

/** Margin utenfor den ytterste perrongen som fortsatt regnes som stasjonen. */
export const STASJON_MARGIN_M = 30;
/** Tak: ingen stasjon regnes større enn dette (en feil perrongkoordinat skal ikke gjøre en hel bydel til «stasjon»). */
export const STASJON_MAKS_M = 400;

/** Radius rundt stoppestedet der du regnes som inne på stasjonen: minst AT_STOP_M, ellers lengste avstand til en perrong + margin, høyst STASJON_MAKS_M. Ren. */
export function stasjonsRadius(stopp, plattformer) {
  if (!stopp || !Array.isArray(plattformer) || !plattformer.length) return AT_STOP_M;
  const lengst = Math.max(...plattformer.map(p => haver(stopp.lat, stopp.lon, p.lat, p.lon)));
  return Math.min(STASJON_MAKS_M, Math.max(AT_STOP_M, Math.round(lengst + STASJON_MARGIN_M)));
}

/**
 * Gangen til perrongen med koden `kode`, når du er inne på stasjonen: `{ mins, dist, perrong }`; ellers null (da gjelder stoppestedet som før).
 * Som ved stoppet: avrundet (ikke opp), uten buffer og uten minstetid. `spd` = meter per minutt.
 */
export function gangTilPerrong({ pos, stopp, plattformer, kode, spd }) {
  if (!pos || !stopp || !Array.isArray(plattformer) || !Number.isFinite(spd) || spd <= 0) return null;
  const p = plattformMedKode(plattformer, kode);
  if (!p) return null;
  if (haver(pos.lat, pos.lon, stopp.lat, stopp.lon) > stasjonsRadius(stopp, plattformer)) return null;
  const d = haver(pos.lat, pos.lon, p.lat, p.lon);
  return { mins: Math.round(d / spd), dist: Math.round(d), perrong: p.kode };
}
