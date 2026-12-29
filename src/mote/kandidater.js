/**
 * MØTESTEDENE (v1.218.760): små, avgrensede kandidater uten ekstra nettkall. Sentrene fra `SENTRA` (som «mot sentrum» bruker) som ligger innen rekkevidde av ALLE deltakerne,
 * sortert på lengste avstand; pluss steder arrangøren selv legger til. Det geografiske midtpunktet er ikke en kandidat (kravet: ikke anta at det er best) — bare et sammenligningstall i fiksturene.
 * Uten sentre i nærheten (bygd) er listen tom, og appen sier at den ikke vet — arrangøren velger selv.
 */
import { SENTRA } from '../api/centre.js';
import { haver } from '../haversine.js';

export const REKKEVIDDE_KM = 80;
const km = (a, b) => haver(a.lat, a.lon, b.lat, b.lon) / 1000;

export function sentreForDeltakere(deltakere, { maks = 5, sentra = SENTRA, rekkeviddeKm = REKKEVIDDE_KM } = {}) {
  const ut = [];
  for (const s of sentra) {
    const punkter = Array.isArray(s.punkter) && s.punkter.length ? s.punkter : [{ lat: s.lat, lon: s.lon }];
    punkter.forEach((p, i) => {
      const lengst = Math.max(...deltakere.map(d => km(d.fra, p)));
      if (lengst <= rekkeviddeKm) ut.push({ id: 'sentrum:' + s.by + ':' + i, navn: s.by + (punkter.length > 1 ? ' (punkt ' + (i + 1) + ')' : ''), pos: { lat: p.lat, lon: p.lon }, lengstKm: lengst });
    });
  }
  return ut.sort((a, b) => a.lengstKm - b.lengstKm).slice(0, maks);
}

/** Bare til sammenligning i fiksturer/dokumentasjon — aldri anbefalt. */
export function geografiskMidtpunkt(deltakere) {
  const n = deltakere.length;
  return { lat: deltakere.reduce((s, d) => s + d.fra.lat, 0) / n, lon: deltakere.reduce((s, d) => s + d.fra.lon, 0) / n };
}
