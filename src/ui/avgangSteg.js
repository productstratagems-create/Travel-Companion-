/**
 * FORRIGE/NESTE AVGANG I LISTA DU TRYKTE FRA (v1.218.821). Pilene under REIS leste bare Rute-tavlas liste, så de sto tomme når avgangen kom fra Auto-tavle eller Reisekort. Én definisjon av «naboen i en liste med rader», ren (ingen DOM/state), brukt av Avgangsdetaljer for lista raden ble trykket i.
 *
 * @param {Array<{ms:number, call:object}>} liste  radene slik brukeren så dem (skjermrekkefølge)
 * @param {number} i    indeksen til raden som er åpen
 * @param {number} dir  -1 forrige, +1 neste
 * @returns {{j:number, rad:object}|null}  innstilte avganger og rader uten tid hoppes over
 */
import { erInnstilt } from '../innstilt.js';

export function stegMål(liste, i, dir) {
  const l = Array.isArray(liste) ? liste : [];
  if (!Number.isInteger(i) || i < 0 || i >= l.length) return null;
  const s = dir < 0 ? -1 : 1;
  for (let j = i + s; j >= 0 && j < l.length; j += s) {
    const r = l[j];
    if (r && Number.isFinite(r.ms) && !(r.call && erInnstilt(r.call))) return { j, rad: r };
  }
  return null;
}
