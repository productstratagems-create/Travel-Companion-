/**
 * MØTEMOTOREN (v1.218.760): rekkefølgen av søk, ikke ruting. Reisesøket (`reiser(fra, til, atMs, n)`) kommer fra kalleren (appen: `fetchTripFra`), som `velgRetur` tar `kollektiv`.
 * Alle (≤ MAKS_KANDIDATER) møtesteder prøves, i prioritetsrekkefølge (etappevis utvidelse fjernet i v1.218.766). Kall = deltakere × møtesteder prøvd (med frist opptil to søk hver).
 */
import { reiseRader } from '../reiseTil.js';
import { legStart } from '../etappetid.js';
import { haver } from '../haversine.js';
import { deltakerKomponenter, vurderKandidat, alternativer, STATUS } from './modell.js';

export const MAKS_DELTAKERE = 3, MAKS_KANDIDATER = 6, REISER_PER_SØK = 4;

export const FRIST_BUFFER_MIN = 10, FRIST_REISETID_TILLEGG_MIN = 5;

/**
 * Ett søk per person og møtested — ÉN definisjon (også brukt av valideringsverktøyet). Uten frist: ett søk fra «klar». Med frist: Entur søker bare FRAMOVER, så et søk ved «klar» gir
 * de første avgangene, ikke de seneste. Derfor et andre søk ved `frist − reisetid − buffer`, der reisetid = korteste reise i første svar + tillegg. Svarene slås sammen.
 * @returns { tps, fristSøk? } — `tps` null når første søk feilet; `fristSøk:'bare første'` når bare det andre søket feilet (sies i visningen).
 */
export async function søkDeltaker(reiser, fra, til, o) {
  const r = await søkTps(reiser, fra, til, o);
  return { ...r, avstandM: haver(fra.lat, fra.lon, til.lat, til.lon) };   // meter; til gangeanslaget når Entur ikke svarer med rene gangreiser
}
async function søkTps(reiser, fra, til, { klarMs, fristMs = null }) {
  let første;
  try { første = await reiser(fra, til, klarMs, REISER_PER_SØK); } catch { return { tps: null }; }
  if (!Number.isFinite(fristMs) || !Array.isArray(første)) return { tps: første };
  const kol = reiseRader(første, klarMs, null).filter(r => r.type === 'kollektiv' && r.tp);
  if (!kol.length) return { tps: første };
  const reiseMs = Math.min(...kol.map(r => r.ank - legStart(r.tp.legs[0])));
  const andreMs = fristMs - reiseMs - (FRIST_REISETID_TILLEGG_MIN + FRIST_BUFFER_MIN) * 60000;
  if (!(andreMs > klarMs)) return { tps: første };
  try { return { tps: [...første, ...(await reiser(fra, til, andreMs, REISER_PER_SØK) || [])] }; } catch { return { tps: første, fristSøk: 'bare første' }; }
}

async function prøv(kandidat, deltakere, o) {
  const k = await Promise.all(deltakere.map(async d => {
    const { tps, fristSøk, avstandM } = await søkDeltaker(o.reiser, d.fra, kandidat.pos, { klarMs: o.klarMs, fristMs: o.fristMs });
    return { navn: d.navn, k: deltakerKomponenter(tps, { klarMs: o.klarMs, fristMs: o.fristMs, fristSøk, avstandM, gangMpm: o.gangMpm }) };
  }));
  return { id: kandidat.id, navn: kandidat.navn, gruppe: kandidat.gruppe || null, hvem: kandidat.hvem || null, v: vurderKandidat(k, { fristMs: o.fristMs }) };
}

/**
 * @param o { deltakere:[{navn, fra:{lat,lon}}], kandidater:[{id, navn, pos:{lat,lon}}], klarMs, fristMs?, reiser }
 * @returns { alternativer, vurderte, kall, utvidet, begrenset }  — `begrenset` er sant når grensene kuttet noe (sagt høyt, ikke stille)
 */
export async function planlegg(o) {
  const deltakere = (o.deltakere || []).slice(0, MAKS_DELTAKERE), kandidater = (o.kandidater || []).slice(0, MAKS_KANDIDATER);
  const begrenset = (o.deltakere || []).length > MAKS_DELTAKERE || (o.kandidater || []).length > MAKS_KANDIDATER;
  const vurderte = [];
  // v1.218.766: ALLE (≤ MAKS_KANDIDATER) prøves, i prioritetsrekkefølge. Den etappevise utvidelsen (v760) lot aldri sentrum bli prøvd når første runde var gjennomførbar.
  for (const [i, kd] of kandidater.entries()) { vurderte.push(await prøv(kd, deltakere, o)); if (typeof o.fremdrift === 'function') { try { o.fremdrift(i + 1, kandidater.length); } catch { /* visning skal ikke stoppe søket */ } } }
  return { alternativer: alternativer(vurderte, 3, { frist: Number.isFinite(o.fristMs) }), vurderte, kall: vurderte.length * deltakere.length, utvidet: false, begrenset };
}
