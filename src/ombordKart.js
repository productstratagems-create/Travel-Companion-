/**
 * KARTET NÅR DU ER OMBORD (v1.218.594). Brukerens (eller appens sikre) svar «jeg sitter på denne turen» styrer kartet: turens trasé fra deg og fram til avstigningen, neste stopp og
 * avstigning som markører — ikke gangsti og nabostopp (de svarer på «hvor skal jeg gå?», ikke «hvor er jeg?»). Ren; ingen kart, ingen state. Linja er stopp-for-stopp (rette streker)
 * til turen har detaljert geometri. Ukjent ≠ gjettet: uten stopp med koordinater gis ingenting (kartet beholder det vanlige bildet).
 */
import { stopperFram } from './api/ombord.js';
import { underveisStatus } from './ombordStatus.js';
import { stopKey } from './stopId.js';
import { projectOnPath } from './ui/path.js';
import { stegNøkkel, stegRamme } from './kartSteg.js';
import { ZOOM } from './ui/kartRamme.js';

/** Lenger fra sporet enn dette tvinges ikke prikken på linja (tunnel, dårlig fiks): da ligger sporet foran fra neste stopp. */
export const SPOR_AVVIK_M = 300;

/**
 * SPORET DELT VED DEG (v1.218.628). Skjermbilde fra turen 3 mot Mortensrud: streken startet ved neste stopp, ikke ved deg, og prikken sto 1,5 km utenfor den.
 * Her deles det ekte sporet (Enturs geometri) ved nærmeste punkt til deg: `bak` (dempes), `foran` (linjefarge) til avstigningen. Prikken selv står der GPS sier; bare strekene deles.
 * @param {Array<[number,number]>} spor hele turens spor
 * @returns {{bak:Array, foran:Array, på:[number,number]|null}|null} null uten brukbart spor, eller når avstigningen ligger før deg (motstridende data: ingen snudd strek)
 */
export function delSpor(spor, pos, avstigning, neste = null) {
  if (!Array.isArray(spor) || spor.length < 2 || !avstigning) return null;
  const nær = pos && Number.isFinite(pos.lat) ? projectOnPath(pos, spor) : null;
  const p = nær && nær.dist <= SPOR_AVVIK_M ? nær : null;
  const start = p || (neste && Number.isFinite(neste.lat) ? projectOnPath(neste, spor) : null) || { lat: spor[0][0], lon: spor[0][1], segIdx: 0, along: 0 };
  const av = projectOnPath(avstigning, spor, start.segIdx);
  if (!av || av.dist > SPOR_AVVIK_M || av.along < start.along) return null;
  const sPkt = [start.lat, start.lon], aPkt = [av.lat, av.lon];
  return { bak: p ? [...spor.slice(0, p.segIdx + 1), sPkt] : [], foran: [sPkt, ...spor.slice(start.segIdx + 1, av.segIdx + 1), aPkt], på: p ? sPkt : null };
}


/**
 * @returns {{stopp:Array<{id,name,lat,lon}>, neste:object, avstigning:object|null, farge:string|null, nøkkel:string}|null}
 */
export function ombordKart({ k, nå, pos = null, ofte = [], spor = null, fokus = 'steg' } = {}) {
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
  const harPos = pos && Number.isFinite(pos.lat);
  const du = harPos ? { lat: pos.lat, lon: pos.lon } : null;
  // STEGET (v1.218.628): samme definisjon som Underveis (`kartSteg.js`): «ombord» = deg + neste stopp; «nær-av» (≤ 2 stopp eller ≤ 90 s) = deg + avstigningen.
  const sek = Number.isFinite(avstigning.at) ? (avstigning.at - nå) / 1000 : null;
  const steg = stegNøkkel('riding', { stopp: stopp.length, sek });
  const kartSpor = delSpor(spor, du, avstigning, igjen[0]);
  return { stopp: harPos ? [{ id: null, name: '', lat: pos.lat, lon: pos.lon }, ...stopp] : stopp,
    neste: igjen[0], avstigning, farge: farge ? '#' + String(farge).replace('#', '') : null, spor: kartSpor, steg,
    // Fokus «oversikt» (v1.218.630): hele resten av turen til avstigningen, deg med.
    ramme: fokus === 'oversikt' ? { pts: [...(du ? [[du.lat, du.lon]] : []), ...stopp.map(x => [x.lat, x.lon])], maks: ZOOM.REISE } : stegRamme(steg, { du, neste: igjen[0], av: avstigning }),
    nøkkel: k.nøkkel + ':' + igjen[0].id + ':' + avstigning.id + ':' + steg + (kartSpor ? ':spor' : '') + (fokus === 'oversikt' ? ':ov' : '') };
}
