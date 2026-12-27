/**
 * HVILKET KALL PÅ TUREN ER STOPPET DU GÅR PÅ / AV VED? (v1.218.733)
 *
 * Rapportert med skjermbilde (linje 74): kortet sa «Avgår Mortensrud · plattform E», kartet sa «PÅ · Mortensrudkrysset» og gangruta endte der. Stoppet ble funnet ved navnematch med delstreng
 * («Mortensrud» ⊂ «Mortensrudkrysset») og SISTE treff vant. Her: id først, så eksakt navn, første treff — ellers null. Aldri delstreng, aldri «siste treff». Null betyr «vet ikke»; kallerne
 * tegner da ikke en gangrute til et gjettet stopp. Ren.
 */
import { stopKey } from '../stopId.js';

const sp = c => (c && c.quay && c.quay.stopPlace) || null;
const nøkkel = n => (n ? stopKey(n) : '');

/**
 * @param {Array} calls turens estimatedCalls i kjørerekkefølge
 * @param {{quayId?:string, stopPlaceId?:string, navn?:string, tid?:string}} hva  avgangens eget stopp. `tid` = planlagt avgang (skiller passeringer på en sløyfe).
 * @param {number} fra første indeks som kan telle (avstigning: etter påstigningen)
 * @returns {number|null}
 */
export function stoppIndeks(calls, hva = {}, fra = 0) {
  if (!Array.isArray(calls) || !calls.length) return null;
  const idx = [];
  const samle = pred => { idx.length = 0; calls.forEach((c, i) => { if (i >= fra && pred(c)) idx.push(i); }); return idx.length > 0; };
  const velg = () => {
    if (idx.length === 1 || !hva.tid) return idx[0];
    const lik = idx.find(i => { const c = calls[i]; return c.aimedDepartureTime === hva.tid || c.aimedArrivalTime === hva.tid; });
    return lik != null ? lik : idx[0];
  };
  if (hva.quayId && samle(c => c.quay && c.quay.id === hva.quayId)) return velg();
  if (hva.stopPlaceId && samle(c => sp(c) && sp(c).id === hva.stopPlaceId)) return velg();
  const n = nøkkel(hva.navn);
  if (n && samle(c => sp(c) && nøkkel(sp(c).name) === n)) return velg();
  return null;
}
