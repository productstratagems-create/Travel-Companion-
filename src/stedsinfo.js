// KOMMUNE/FYLKE FOR ENDESTOPP OG «HER» — én delt cache for Auto og Reise (trinn 4, v1.218.465). Hentes én gang pr. stopp (api/kommuner.js), husket til siden lastes på nytt; spurt-uten-svar = null
// (ukjent ≠ nært: raden får «ukjent» rekkevidde og ikke noe merke). Forespørselen vokser bare med antall NYE endestopp, aldri med tettheten på nytt.
import { hentStedsinfo, hentHerInfo } from './api/kommuner.js';
import { rekkeviddeFor, stedMerke } from './rekkevidde.js';
import { sikreReserve } from './api/reserveSenter.js';

const _info = new Map();   // stopp-id → { kommune, fylke, kommuneNr, fylkeNr } | null (spurt, uten svar)
let _her = null, _herHenter = null;

/** Endestoppet til en avgang: siste kall på turen. Ren. */
export function endestopp(call) {
  const ec = call && call.serviceJourney && call.serviceJourney.estimatedCalls;
  const q = ec && ec.length && ec[ec.length - 1].quay;
  const sp = q && q.stopPlace;
  return sp ? { id: sp.id, lat: sp.latitude, lon: sp.longitude } : null;
}
/** Sørg for at stedsinfo finnes (eller er på vei) for endestoppene og for der du står. `ved` kalles når noe nytt kom. */
export function sikreStedsinfo(ider, here, ved) {
  const nye = [...new Set(ider)].filter(id => id && !_info.has(id));
  if (nye.length) {
    nye.forEach(id => _info.set(id, null));
    hentStedsinfo(nye).then(({ kommuneAv, fylkeAv, kommuneNrAv, fylkeNrAv }) => { nye.forEach(id => _info.set(id, { kommune: kommuneAv.get(id) || null, fylke: fylkeAv.get(id) || null, kommuneNr: kommuneNrAv.get(id) || null, fylkeNr: fylkeNrAv.get(id) || null })); if (ved) ved(); }).catch(() => {});
  }
  const nøkkel = here && Number.isFinite(here.lat) ? here.lat.toFixed(2) + ',' + here.lon.toFixed(2) : null;
  if (nøkkel && (!_her || _her.n !== nøkkel) && _herHenter !== nøkkel) {
    _herHenter = nøkkel;
    hentHerInfo(here).then(h => { _her = { n: nøkkel, ...h }; sikreReserve(here, h.kommune, ved); if (ved) ved(); }).catch(() => {}).finally(() => { if (_herHenter === nøkkel) _herHenter = null; });
  }
}
export const stedsinfoFor = id => (id ? _info.get(id) || null : null);
export const herMedInfo = here => here && { lat: here.lat, lon: here.lon, kommune: _her && _her.kommune, fylke: _her && _her.fylke, kommuneNr: _her && _her.kommuneNr, fylkeNr: _her && _her.fylkeNr };
/** Rekkevidde og merke for én avgang: { rekkevidde, stedMerke, sted }. Ukjent sted gir { r:'ukjent' } og ingen merke. Ren (bortsett fra å lese cachen). */
export function radRekkevidde(call, here, front) {
  const e = endestopp(call), i = e && stedsinfoFor(e.id), her = herMedInfo(here);
  const rekkevidde = e && her ? rekkeviddeFor(her, { ...e, kommune: i && i.kommune, fylke: i && i.fylke, kommuneNr: i && i.kommuneNr, fylkeNr: i && i.fylkeNr }) : { r: 'ukjent', anslått: false };
  return { rekkevidde, stedMerke: stedMerke(rekkevidde, i, front), sted: i || null };
}
export function _nullstillStedsinfo() { _info.clear(); _her = null; _herHenter = null; }
