/**
 * MØTEMOTOREN (v1.218.760): rekkefølgen av søk, ikke ruting. Reisesøket (`reiser(fra, til, atMs, n)`) kommer fra kalleren (appen: `fetchTripFra`), som `velgRetur` tar `kollektiv`.
 * Etappevis for å begrense Entur-kall: første pass bare de `FØRSTE_PASS` første møtestedene; hele resten bare hvis ingen av dem er gjennomførbar. Kall = deltakere × møtesteder prøvd.
 */
import { deltakerKomponenter, vurderKandidat, alternativer, STATUS } from './modell.js';

export const MAKS_DELTAKERE = 3, MAKS_KANDIDATER = 5, FØRSTE_PASS = 3, REISER_PER_SØK = 4;

async function prøv(kandidat, deltakere, o) {
  const k = await Promise.all(deltakere.map(async d => {
    let tps = null;
    try { tps = await o.reiser(d.fra, kandidat.pos, o.klarMs, REISER_PER_SØK); } catch { tps = null; }
    return { navn: d.navn, k: deltakerKomponenter(tps, { klarMs: o.klarMs, fristMs: o.fristMs }) };
  }));
  return { id: kandidat.id, navn: kandidat.navn, v: vurderKandidat(k, { fristMs: o.fristMs }) };
}

/**
 * @param o { deltakere:[{navn, fra:{lat,lon}}], kandidater:[{id, navn, pos:{lat,lon}}], klarMs, fristMs?, reiser }
 * @returns { alternativer, vurderte, kall, utvidet, begrenset }  — `begrenset` er sant når grensene kuttet noe (sagt høyt, ikke stille)
 */
export async function planlegg(o) {
  const deltakere = (o.deltakere || []).slice(0, MAKS_DELTAKERE), kandidater = (o.kandidater || []).slice(0, MAKS_KANDIDATER);
  const begrenset = (o.deltakere || []).length > MAKS_DELTAKERE || (o.kandidater || []).length > MAKS_KANDIDATER;
  const vurderte = [];
  for (const kd of kandidater.slice(0, FØRSTE_PASS)) vurderte.push(await prøv(kd, deltakere, o));
  let utvidet = false;
  if (!vurderte.some(v => v.v.status === STATUS.OK) && kandidater.length > FØRSTE_PASS) {
    utvidet = true;
    for (const kd of kandidater.slice(FØRSTE_PASS)) vurderte.push(await prøv(kd, deltakere, o));
  }
  return { alternativer: alternativer(vurderte), vurderte, kall: vurderte.length * deltakere.length, utvidet, begrenset };
}
