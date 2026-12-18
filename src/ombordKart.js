/**
 * KARTET NÅR DU ER OMBORD (v1.218.594). Brukerens (eller appens sikre) svar «jeg sitter på denne turen» styrer kartet: turens trasé fra deg og fram til avstigningen, neste stopp og
 * avstigning som markører — ikke gangsti og nabostopp (de svarer på «hvor skal jeg gå?», ikke «hvor er jeg?»). Ren; ingen kart, ingen state. Linja er stopp-for-stopp (rette streker)
 * til turen har detaljert geometri. Ukjent ≠ gjettet: uten stopp med koordinater gis ingenting (kartet beholder det vanlige bildet).
 */
import { stopperFram } from './api/ombord.js';
import { underveisStatus } from './ombordStatus.js';
import { stopKey } from './stopId.js';

/**
 * @returns {{stopp:Array<{id,name,lat,lon}>, neste:object, avstigning:object|null, farge:string|null, nøkkel:string}|null}
 */
export function ombordKart({ k, nå, pos = null, ofte = [] } = {}) {
  if (!k) return null;
  const igjen = stopperFram(k, nå).filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (!igjen.length) return null;
  const st = underveisStatus({ k, nå, ofte });
  const avNavn = st && st.av ? stopKey(st.av.name) : null;
  const i = avNavn ? igjen.findIndex(s => stopKey(s.name) === avNavn) : -1;
  const avstigning = igjen[i >= 0 ? i : igjen.length - 1];
  const stopp = igjen.slice(0, igjen.indexOf(avstigning) + 1);
  const linje = k.call && k.call.serviceJourney && k.call.serviceJourney.line;
  const farge = (linje && linje.presentation && linje.presentation.colour) || k.farge || null;
  return { stopp: pos && Number.isFinite(pos.lat) ? [{ id: null, name: '', lat: pos.lat, lon: pos.lon }, ...stopp] : stopp,
    neste: igjen[0], avstigning, farge: farge ? '#' + String(farge).replace('#', '') : null, nøkkel: k.nøkkel + ':' + igjen[0].id + ':' + avstigning.id };
}
