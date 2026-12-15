/**
 * «TILBUDET RUNDT DEG» (Reise-kartet, oversikt): ett symbol pr. transportmiddel = det NÆRMESTE stoppet som har det, ikke alle stoppene. Ren (ingen state, ingen api).
 * Samme data som avgangslista (`discoverFakta`: stopp med gangMin og rader), samme modusregel (`rad.linje.modus`) og samme `rekker`-definisjon som markørene og kortene.
 * Tak: ett pr. modus (høyst `maks`), uavhengig av hvor tett stedet er; en bygd med buss og tog gir to symboler, en storby opptil seks.
 */
import { rekker } from './situasjon.js';

const modusAv = r => (r && r.linje && r.linje.modus) || 'bus';
const tall = x => (Number.isFinite(x) ? x : Infinity);

/**
 * @param {Array} stopp  discover.stopp: {id, navn, lat, lon, gangMin, gangM, rader:[{id, linje, nesteMs}]}
 * @returns {Array<{modus, stoppId, navn, lat, lon, gangMin, gangM, linje, min, radId, rekker, gåOm}>} nærmest først
 */
export function tilbudPerModus(stopp, { posisjon, nå, maks = 6 } = {}) {
  const best = new Map();
  for (const s of stopp || []) {
    for (const r of s.rader || []) {
      if (!Number.isFinite(r.nesteMs)) continue;
      const m = modusAv(r), g = tall(s.gangMin), d = tall(s.gangM), cur = best.get(m);
      const bedre = !cur || g < cur.g || (g === cur.g && (d < cur.d || (d === cur.d && r.nesteMs < cur.r.nesteMs)));
      if (bedre && !(cur && cur.s === s && r.nesteMs >= cur.r.nesteMs)) best.set(m, { s, r, g, d });
    }
  }
  return [...best.entries()].map(([modus, { s, r }]) => ({
    modus, stoppId: s.id, navn: s.navn, lat: s.lat, lon: s.lon, gangMin: Number.isFinite(s.gangMin) ? s.gangMin : null, gangM: Number.isFinite(s.gangM) ? s.gangM : null,
    linje: (r.linje && r.linje.code) || '', min: Math.floor((r.nesteMs - nå) / 60000), ms: r.nesteMs, radId: r.id,
    rekker: rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon, nå }),
    gåOm: Number.isFinite(s.gangMin) ? Math.floor((r.nesteMs - s.gangMin * 60000 - nå) / 60000) : null,
  })).sort((a, b) => tall(a.gangMin) - tall(b.gangMin) || tall(a.gangM) - tall(b.gangM)).slice(0, maks);
}
