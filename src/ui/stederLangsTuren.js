/**
 * STEDER LANGS TUREN OG VED ANKOMSTSTEDET (v1.218.736). «Steder» (mat, kultur …) gjelder der du skal — ikke rundt stoppet tavla viser eller GPS-posisjonen din: ved avstigningen til anbefalt tur,
 * og langs turen (stoppene mellom påstigning og avstigning). Ren. Ingen spørring vokser med tettheten: høyst `LANGS_MAKS` punkter underveis, minst `LANGS_MIN_AVSTAND_M` fra hverandre.
 */
import { stoppIndeks } from '../api/paastigning.js';
import { metresBetween } from '../haversine.js';

export const LANGS_MAKS = 3;
export const LANGS_MIN_AVSTAND_M = 300;

const meter = metresBetween;
const kallPunkt = c => {
  const q = c && c.quay, sp = q && q.stopPlace;
  const lat = q && q.latitude != null ? q.latitude : sp && sp.latitude, lon = q && q.longitude != null ? q.longitude : sp && sp.longitude;
  return Number.isFinite(lat) && Number.isFinite(lon) ? { id: (sp && sp.id) || (q && q.id) || null, name: sp && sp.name, lat, lon } : null;
};

/**
 * Punktene langs turen: stoppene STRENGT mellom påstigning og avstigning, jevnt fordelt, høyst `maks`, ikke nærmere enn `LANGS_MIN_AVSTAND_M` til hverandre, påstigningen eller avstigningen.
 * Finnes ikke påstigning/avstigning sikkert på turen (id, eksakt navn): tom liste — aldri gjetting.
 * @param {Array} calls turens estimatedCalls
 * @param {{quayId?:string, stopPlaceId?:string, navn?:string}} påstigning avgangens eget stopp
 * @param {{navn?:string, stoppId?:string, lat:number, lon:number}} avstigning
 */
export function langsTurenPunkter(calls, påstigning, avstigning, maks = LANGS_MAKS) {
  if (!Array.isArray(calls) || !påstigning || !avstigning) return [];
  const fi = stoppIndeks(calls, påstigning);
  if (fi == null) return [];
  const ti = stoppIndeks(calls, { stopPlaceId: avstigning.stoppId, navn: avstigning.navn }, fi + 1);
  if (ti == null || ti - fi < 2) return [];
  const på = kallPunkt(calls[fi]);
  const kand = calls.slice(fi + 1, ti).map(kallPunkt).filter(Boolean);
  const ut = [];
  const fri = p => ![på, avstigning, ...ut].filter(x => x && Number.isFinite(x.lat)).some(x => meter(x, p) < LANGS_MIN_AVSTAND_M);
  const n = kand.length;
  for (let k = 1; k <= maks && n; k++) {
    // jevnt fordelt; om et valg er for nær et annet, prøv nabokandidatene
    const mål = Math.round(k * (n + 1) / (maks + 1)) - 1;
    for (const i of [mål, mål + 1, mål - 1]) { const p = kand[Math.min(n - 1, Math.max(0, i))]; if (p && fri(p)) { ut.push(p); break; } }
  }
  return ut.slice(0, maks);
}

/**
 * Svarene (ved avstigningen først, så langs turen) slått sammen til ETT svar. Ingen dubletter (osmId, ellers navn + posisjon); et sted som finnes både ved avstigningen og underveis står som «ved».
 * Mangler ett svar (henter): null. Alle feilet: feil. Noen feilet: delvis. Hvert sted får `rolle`: 'ved' | 'langs'. Ren.
 */
export function slåSammenSteder(svar) {
  const liste = Array.isArray(svar) ? svar : [];
  if (!liste.length || liste.some(s => !s)) return null;
  const sett = new Set(), steder = [];
  liste.forEach((s, i) => (s.steder || []).forEach(p => {
    const k = p.osmId || ((p.name || '') + '|' + Number(p.lat).toFixed(4) + '|' + Number(p.lon).toFixed(4));
    if (sett.has(k)) return; sett.add(k);
    steder.push({ ...p, rolle: i === 0 ? 'ved' : 'langs' });
  }));
  const feil = liste.filter(s => s.status === 'feil'), delvis = liste.some(s => s.delvis) || (feil.length > 0 && feil.length < liste.length);
  const alleFeil = feil.length === liste.length;
  const grunn = (feil[0] && feil[0].grunn) || (liste.find(s => s.delvis) || {}).grunn || undefined;
  return {
    status: alleFeil ? 'feil' : steder.length ? 'ok' : 'tom', steder, t: Math.min(...liste.map(s => s.t || 0)),
    ...(delvis && !alleFeil ? { delvis: true } : {}), ...(grunn ? { grunn } : {}),
  };
}
