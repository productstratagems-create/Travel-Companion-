/**
 * ANBEFALT AVSTIGNING PER TUR (v1.218.644, docs/beslutningsmotor.md §5): når appen viser «Gå av ved X» (hjem/jobb med foretrukket avstigning, og mot sentrum), husker den PER KOLLEKTIVETAPPE hvilket stopp
 * mønsteret sa — så avstigningsregnskapet (src/avstigningsregnskap.js) kan svare «fulgte du den?» uten å gjette. Ingen anbefaling vist for turen = ingen oppføring = «ingen anbefaling» i posten.
 * Utvalget er det samme som linja viser (`besteMønster`, src/avstigningsvalg.js), ikke en kopi. Lagrer bare turId og stoppnavn/id og når; aldri koordinater eller spor. Ren: registeret sendes inn og ut.
 */
import { legLinjeKode } from './legKode.js';
import { besteMønster } from './avstigningsvalg.js';

export { besteMønster };
export const AA_MAKS = 40;
export const AA_TIMER = 48;

/** Ett oppslag pr. kollektivetappe i det tidligst-framme mønsteret: turen og stoppet etappen går av ved. Etapper uten turId eller stoppnavn hoppes over. Ren. */
export function avstigningPerTur(mønstre) {
  const tp = besteMønster(mønstre);
  if (!tp) return [];
  const legs = tp.legs || [];
  return legs.flatMap((l, i) => {
    const turId = l && l.mode && l.mode !== 'foot' && l.serviceJourney && l.serviceJourney.id;
    const navn = l && l.toPlace && l.toPlace.name;
    if (!turId || !navn) return [];
    const id = (l.toPlace.quay && l.toPlace.quay.stopPlace && l.toPlace.quay.stopPlace.id) || null;
    return [{ turId, stopp: { id, name: navn }, så: derEtter(legs, i) }];
  });
}

/**
 * HVA SKJER ETTER AVSTIGNINGEN (v1.218.646): etappen etter `i` i samme mønster. Gange → `gangMin`; neste kollektivetappe → `bytte` (linje, retning); ingen flere etapper → `slutt`.
 * Bare det mønsteret selv sier; ingen oppdiktede verdier. Ren.
 * @returns {{gangMin:number|null, bytte:{kode:string, front:string, ms:number|null, spor:string|null}|null, slutt:boolean, mål:string|null}}  `ms` = når neste kollektivetappe går, `spor` = fra hvilket spor, `mål` = hvor siste gange ender
 */
export function derEtter(legs, i) {
  const rest = (legs || []).slice(i + 1);
  const første = rest[0];
  const ms = første && første.mode === 'foot' ? Date.parse(første.expectedEndTime || første.aimedEndTime) - Date.parse(første.expectedStartTime || første.aimedStartTime) : NaN;
  const gangMin = Number.isFinite(ms) && ms > 0 ? Math.max(1, Math.round(ms / 60_000)) : null;
  const nes = rest.find(x => x && x.mode && x.mode !== 'foot');
  const ec = nes && nes.fromEstimatedCall;
  const start = nes ? Date.parse(nes.expectedStartTime || nes.aimedStartTime) : NaN;
  const bytte = nes ? { kode: legLinjeKode(nes), front: (ec && ec.destinationDisplay && ec.destinationDisplay.frontText) || '',
    ms: Number.isFinite(start) ? start : null, spor: (ec && ec.quay && ec.quay.publicCode) || null, pos: _ll(nes.fromPlace) } : null;
  const sist = rest[rest.length - 1];
  return { gangMin, bytte, slutt: !nes, mål: !nes && sist && sist.toPlace && sist.toPlace.name ? sist.toPlace.name : null,
    målPos: !nes && sist ? _ll(sist.toPlace) : null };
}
/** Koordinat fra et Entur-sted, eller null (v1.218.649). */
function _ll(p) { return p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) ? { lat: p.latitude, lon: p.longitude } : null; }

/**
 * Hva linja «Gå av ved X» faktisk anbefalte (hjem/jobb): bare status `avvik` (annet sted anbefalt) og `foretrukket` (din foretrukne) er en anbefaling; «fant ingen reise», «ingen preferanse» og «ingen data» er det ikke.
 * Stoppene tas fra mønstrene til det ANBEFALTE målet (ikke det foretrukne når de er ulike). `harTekst` = linja hadde noe å si. Ren.
 * @param {{status:string, anbefalt:{id,name}|null}|null} v  resultatet av `rangerAvstigning`   @param {Array<{mål:{id},mønstre:Array}>} perMål
 */
export function anbefaltPerTur(v, perMål, harTekst) {
  if (!v || !v.anbefalt || !harTekst || (v.status !== 'avvik' && v.status !== 'foretrukket')) return [];
  const m = (perMål || []).find(x => x && x.mål && x.mål.id === v.anbefalt.id);
  return avstigningPerTur(m ? m.mønstre : []);
}

const lik = (a, b) => !!a && !!b && a.id === b.id && a.name === b.name;
const levende = (p, nå) => p && Number.isFinite(p.tid) && nå - p.tid < AA_TIMER * 3_600_000;

/** Legger anbefalingene til (samme turId oppdateres; uendret gir SAMME liste, så ingenting skrives), fjerner utløpte og beholder de AA_MAKS nyeste. Ren. */
export function noterAnbefalt(reg, poster, nå) {
  const r = Array.isArray(reg) ? reg : [];
  let ut = r, endret = false;
  for (const p of poster || []) {
    if (!p || !p.turId || !p.stopp || !(p.stopp.id || p.stopp.name)) continue;
    const stopp = { id: p.stopp.id || null, name: p.stopp.name || null };
    const i = ut.findIndex(x => x.turId === p.turId);
    if (i >= 0 && lik(ut[i].stopp, stopp) && JSON.stringify(ut[i].så || null) === JSON.stringify(p.så || null)) continue;
    const post = { turId: p.turId, stopp, tid: nå, ...(p.så ? { så: p.så } : {}) };
    ut = i >= 0 ? ut.map((x, j) => (j === i ? post : x)) : [...ut, post];
    endret = true;
  }
  const rydd = ut.filter(p => levende(p, nå));
  const kappet = rydd.slice().sort((a, b) => a.tid - b.tid).slice(-AA_MAKS);
  return endret || rydd.length !== ut.length || kappet.length !== rydd.length ? kappet : r;
}

/** Stoppet som ble anbefalt for denne turen, eller null (ingen anbefaling vist, eller den har utløpt). Ren. */
export function slåOpp(reg, turId, nå) {
  const p = Array.isArray(reg) && turId ? reg.find(x => x && x.turId === turId) : null;
  return levende(p, nå) ? { id: p.stopp.id || null, name: p.stopp.name || null } : null;
}

/** Hva som skjer ETTER avstigningen for denne turen (`derEtter`), eller null. Ren. */
export function slåOppEtter(reg, turId, nå) {
  const p = Array.isArray(reg) && turId ? reg.find(x => x && x.turId === turId) : null;
  return levende(p, nå) && p.så ? { stopp: { id: p.stopp.id || null, name: p.stopp.name || null }, ...p.så } : null;
}

/** Fjerner utløpte oppføringer. Ren. */
export function ryddAnbefalt(reg, nå) {
  const r = Array.isArray(reg) ? reg : [];
  const ut = r.filter(p => levende(p, nå));
  return ut.length === r.length ? r : ut;
}
