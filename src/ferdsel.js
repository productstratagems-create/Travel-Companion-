/**
 * GÅR ELLER KJØRER? (#809 steg 4). Ren inferens over samme tidsstemplede GPS-spor som `bevegelse.js`: `walking` | `vehicle` | `unknown`. Gjelder BARE når bevegelse er bekreftet (`moving`);
 * stillstand eller ukjent bevegelse gir `unknown` her. `unknown` er et fullgodt svar: jogging, sykkel i lav fart, buss i kø og alt vi ikke kan skille fra gange blir bevisst `unknown`
 * (aldri en gjetning). Ingen enkeltmåling avgjør noe; ingen konsument leser denne ennå (skyggeverdi i userContext), ingen state, DOM, nett eller lagring.
 *
 * METODE: samme målSpor som bevegelse.js (netto forflytning D, Δt, σD). Fart med usikkerhetsbånd: vNed = max(0, D − Z·σD)/Δt, vOpp = (D + Z·σD)/Δt. Dessuten fartens øvre hale v90: fart mellom
 * fikser ≥ PAR_MIN_S sekunder fra hverandre (lang nok avstand til at støyen ikke dominerer), 90-persentilen.
 *   walking: vNed ≥ GANGE_NED, vOpp ≤ GANGE_OPP og v90 ≤ GANGE_V90.   vehicle: vNed ≥ KJØRETØY_NED.   ellers unknown (dødsone: en BEKREFTET forrige tilstand videreføres høyst HOLD_MS).
 *
 * EKTE GPS ER IKKE VALIDERT. Tersklene er HYPOTESER kalibrert mot seedet simulering (tests/ferdsel.test.js: konfusjonsmatrise) med konstruert støy, ikke mot opptak fra telefoner. Stillestående buss, buss i kø og
 * tunneler ser ut som gange/stillstand og kan ikke skilles med fart alene; det sikreste signalet er brukerens eget «ombord»-svar eller kjøretøyets posisjon (egen leveranse).
 *
 * `confidence` er IKKE en sannsynlighet: min(dataFaktor, margin), avrundet til 0,05; `unknown` ⇒ 0.
 */
import { renset, inferBevegelse, målSpor, HOLD_MS } from './bevegelse.js';
import { metresBetween } from './haversine.js';

export const FERDSEL_TILSTANDER = Object.freeze(['walking', 'vehicle', 'unknown']);
/* HYPOTESER — kalibrert mot simulering, ikke målt på ekte turer. */
export const Z_BÅND = 2;               // bredde på fartsbåndet (antall σD)
export const GANGE_NED = 0.6;          // m/s: nedre grense for sikker gange (under er det ro/sakte)
export const GANGE_OPP = 2.6;          // m/s: øvre grense for gange (jogging 2,5–3,5 m/s er bevisst ikke «gange»)
export const GANGE_V90 = 3.2;          // m/s: også fartens øvre hale må ligge under dette
export const KJØRETØY_NED = 4.5;       // m/s (≈ 16 km/h): sikkert over løping; sykkel og buss i fart
export const PAR_MIN_S = 10;           // fikser minst så langt fra hverandre brukes til fartshalen
export const MIN_FIKSER_FERDSEL = 8;
export const MIN_SPENN_FERDSEL_MS = 20_000;
export const FULL_FIKSER = 12;
export const FULL_SPENN_S = 30;

const rund05 = x => Math.round(x * 20) / 20;
const unknown = (reason, ekstra = {}) => ({ mode: 'unknown', confidence: 0, reason, bekreftetVed: null, speedLowMps: null, speedHighMps: null, ...ekstra });

/** Fartens 90-persentil fra fikserpar ≥ PAR_MIN_S fra hverandre. Ren. null uten par. */
function v90(l) {
  const v = [];
  for (let i = 0, j = 0; i < l.length; i++) {
    while (j < l.length && l[j].at - l[i].at < PAR_MIN_S * 1000) j++;
    if (j >= l.length) break;
    v.push(metresBetween(l[i], l[j]) / ((l[j].at - l[i].at) / 1000));
  }
  if (!v.length) return null;
  v.sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.ceil(v.length * 0.9) - 1)];
}

/**
 * @param {{spor:Array<{lat,lon,at,acc}>, nå?:number, fartMS?:number|null, bevegelse?:{state:string}|null, forrige?:{mode:string, bekreftetVed?:number|null}|null}} o
 *   `bevegelse`: ferdig resultat fra inferBevegelse (ellers beregnes det her).
 * @returns {{mode:'walking'|'vehicle'|'unknown', confidence:number, reason:string, speedLowMps:number|null, speedHighMps:number|null, bekreftetVed:number|null}}
 */
export function inferFerdsel(o) {
  const c = o || {};
  const nå = Number.isFinite(c.nå) ? c.nå : Date.now();
  const b = c.bevegelse || inferBevegelse({ spor: c.spor, fartMS: c.fartMS, nå });
  if (b.state === 'stationary') return unknown('ro');
  if (b.state !== 'moving') return unknown('ikke-bevegelse');
  const l = renset(c.spor, nå), n = l.length;
  if (n < MIN_FIKSER_FERDSEL || l[n - 1].at - l[0].at < MIN_SPENN_FERDSEL_MS) return unknown('for-lite-grunnlag');
  const m = målSpor(l);
  if (!m) return unknown('for-lite-grunnlag');
  const vNed = Math.max(0, m.D - Z_BÅND * m.sigmaD) / m.dt, vOpp = (m.D + Z_BÅND * m.sigmaD) / m.dt, hale = v90(l);
  const bånd = { speedLowMps: Math.round(vNed * 10) / 10, speedHighMps: Math.round(vOpp * 10) / 10 };
  const data = Math.min(1, n / FULL_FIKSER) * Math.min(1, (l[n - 1].at - l[0].at) / 1000 / FULL_SPENN_S);
  const ut = (mode, margin, reason, bekreftetVed = nå) => ({ mode, confidence: rund05(Math.max(0, Math.min(data, margin))), reason, bekreftetVed, ...bånd });
  if (vNed >= KJØRETØY_NED) return ut('vehicle', Math.min(1, (vNed - KJØRETØY_NED) / KJØRETØY_NED + 0.25), 'fart');
  if (vNed >= GANGE_NED && vOpp <= GANGE_OPP && hale != null && hale <= GANGE_V90) return ut('walking', Math.min((vNed - GANGE_NED) / GANGE_NED, (GANGE_OPP - vOpp) / GANGE_OPP, (GANGE_V90 - hale) / GANGE_V90) + 0.25, 'fart');
  const bv = c.forrige && c.forrige.bekreftetVed, fm = c.forrige && c.forrige.mode;
  if ((fm === 'walking' || fm === 'vehicle') && Number.isFinite(bv) && nå - bv <= HOLD_MS) return { ...ut(fm, 0.25, 'dødsone', bv), };
  return unknown('mellom', bånd);
}
