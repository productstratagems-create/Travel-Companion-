/**
 * VEDVARENDE FART (v1.218.810). Simulert (Kalman-filteret fra kalman.js, gående 1,3 m/s, 1 fiks/s, normalfordelt GPS-støy, 200 kjøringer per nivå): en GÅENDE fikk
 * «i fart» (≥ 10 km/t) i 90–100 % av 60-sekundersturene, selv med ±5–10 m nøyaktighet: filterets fart er en differanse mellom støyete posisjoner, og ett øyeblikk over
 * terskelen var nok til «Kjører du bil?» og til at gangtid byttet med «i fart — viser ikke hva du rekker». Farten som DØMMER må være noe støyen ikke kan lage.
 *
 * Fart = forflytningen mellom eldste og nyeste fiks i observasjonssporet over tiden (og i hver halvdel av sporet; minste teller), regnet som NEDRE GRENSE: støyen trekkes fra (to standardavvik). En forflytning som ikke er
 * større enn støyen gir 0, ikke en fart. For få fikser, for kort tid, eller ukjent nøyaktighet = null («vet ikke»), og null er IKKE «i fart». Ren; navngitte tersklene er hypoteser
 * fra simuleringen, ikke kalibrert på ekte spor. Kostnaden er målt: kjøring oppdages bare med god GPS (8 m/s innen 15 s ved ±5–10 m; 5 m/s bare ved ±5 m; ikke ved ±20 m eller dårligere). Å la en gående slippe spørsmålet veier tyngre enn å oppdage all kjøring.
 */
import { haver } from './haversine.js';

export const FART_MIN_VINDU_MS = 8_000;   // kortere tid mellom eldste og nyeste fiks sier ikke noe om fart
export const FART_MIN_FIKSER = 4;
export const FART_STØY_SIGMA = 1.5;       // nedre grense: forflytning minus så mange ganger fiksenes nøyaktighet (målt: 0 falske for gående ved ±5–20 m)
export const FART_MAKS_ACC_M = 40;       // dårligere nøyaktighet enn dette (samme som ACC_GATE for prikken) gir «vet ikke», ikke fart
export const FART_FERSK_MS = 15_000;      // nyeste fiks må være så fersk, ellers vet vi ikke hvor du er nå

/**
 * LENGRE MÅLEPERIODE (v1.218.813). Det korte vinduet (≈ 11 s) ser bare god GPS: 5 m/s er 55 m mot en støy på 30–60 m. Forflytningen vokser med tiden, støyen ikke: over 150 s (`sporVindu` i trail.js: tett hale + glissent hode) er 5 m/s
 * 750 m. Simulert (1 Hz, faste frø): 5 m/s oppdages ved ±10 m innen ca. 30 s og ±20 m innen ca. 41 s og blir stående (99–100 % av sekundene), gående/stille/2 m/s gir fortsatt 0 falske ved ±5–20 m; ved ±35 m kom falske (3–7 av 60), derfor
 * strengere nøyaktighetsgrense (25 m) for det lange vinduet. 3 m/s (11 km/t) er fortsatt ikke pålitelig. Prisen: første deteksjon tar 30–45 s, og «i fart» kan henge ca. 30 s etter stopp (vernet under kutter det ved god GPS).
 */
export const FART_LANG_MIN_SPENN_MS = 30_000;
export const FART_LANG_MIN_FIKSER = 4;
export const FART_LANG_MAKS_ACC_M = 25;
export const FART_VERN_GANGFART_MS = 2.0;   // det korte vinduets ØVRE grense under dette = trygt sakte

const _gyldig = f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon) && Number.isFinite(f.at) && Number.isFinite(f.acc) && f.acc > 0;
const _nedre = (p, q) => { const t = (q.at - p.at) / 1000; return t > 0 ? Math.max(0, haver(p.lat, p.lon, q.lat, q.lon) - FART_STØY_SIGMA * Math.hypot(p.acc, q.acc)) / t : 0; };
const _øvre = (p, q) => { const t = (q.at - p.at) / 1000; return t > 0 ? (haver(p.lat, p.lon, q.lat, q.lon) + FART_STØY_SIGMA * Math.hypot(p.acc, q.acc)) / t : Infinity; };

/** Fart over det lange vinduet (nedre grense, minste av hele og halvdelene — midtpunktet velges etter TID, siden halen er tett og hodet glissent) eller null. Ren. */
export function langFart(spor) {
  if (!Array.isArray(spor) || spor.length < FART_LANG_MIN_FIKSER) return null;
  const a = spor[0], b = spor[spor.length - 1];
  if (!_gyldig(a) || !_gyldig(b) || b.at - a.at < FART_LANG_MIN_SPENN_MS) return null;
  const mt = (a.at + b.at) / 2;
  const m = spor.reduce((x, y) => (_gyldig(y) && (!_gyldig(x) || Math.abs(y.at - mt) < Math.abs(x.at - mt)) ? y : x));
  if (![a, b, m].every(f => _gyldig(f) && f.acc <= FART_LANG_MAKS_ACC_M)) return null;
  return Math.min(_nedre(a, b), _nedre(a, m), _nedre(m, b));
}
/** Er det KORTE vinduet trygt sakte (god GPS, øvre grense under gangfart)? Da er du stoppet eller går, og det lange vinduet skal ikke holde «i fart» oppe. */
function _trygtSakte(spor) {
  if (!Array.isArray(spor) || spor.length < FART_MIN_FIKSER) return false;
  const a = spor[0], b = spor[spor.length - 1];
  if (!_gyldig(a) || !_gyldig(b) || a.acc > FART_MAKS_ACC_M || b.acc > FART_MAKS_ACC_M || b.at - a.at < FART_MIN_VINDU_MS) return false;
  return _øvre(a, b) < FART_VERN_GANGFART_MS;
}

/** Fart i m/s (nedre grense) eller null. `spor`: `[{lat, lon, at, acc}]` eldst først; `nå` i ms. Ren. */
function _kortFart(spor, nå) {
  if (!Array.isArray(spor) || spor.length < FART_MIN_FIKSER || !Number.isFinite(nå)) return null;
  const a = spor[0], b = spor[spor.length - 1];
  if (![a, b].every(f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon) && Number.isFinite(f.at) && Number.isFinite(f.acc) && f.acc > 0)) return null;
  if (a.acc > FART_MAKS_ACC_M || b.acc > FART_MAKS_ACC_M) return null;
  const dt = (b.at - a.at) / 1000;
  if (dt * 1000 < FART_MIN_VINDU_MS || nå - b.at > FART_FERSK_MS) return null;
  // Hele sporet OG hver halvdel må vise farten (minste teller): ett støyspiss i én fiks gir fart i én halvdel, aldri i begge.
  const nedre = (p, q) => { const t = (q.at - p.at) / 1000; return t > 0 ? Math.max(0, haver(p.lat, p.lon, q.lat, q.lon) - FART_STØY_SIGMA * Math.hypot(p.acc, q.acc)) / t : 0; };
  const m = spor[Math.floor(spor.length / 2)];
  if (!Number.isFinite(m.lat) || !Number.isFinite(m.lon) || !Number.isFinite(m.at) || !Number.isFinite(m.acc) || m.acc <= 0 || m.acc > FART_MAKS_ACC_M) return null;
  return Math.min(nedre(a, b), nedre(a, m), nedre(m, b));
}

/** Vedvarende fart: det største av det korte og det lange vinduet (lang er valgfri; uten den som før). Trygt sakte i det korte vinduet (god GPS) slår det lange ikke til. Null = vet ikke. */
export function vedvarendeFart(spor, nå, lang = undefined) {
  const kort = _kortFart(spor, nå);
  const l = lang !== undefined && !_trygtSakte(spor) ? langFart(lang) : null;
  return kort == null && l == null ? null : Math.max(kort ?? 0, l ?? 0);
}
