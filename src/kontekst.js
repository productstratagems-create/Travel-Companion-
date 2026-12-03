/**
 * KONTEKSTFORVALTEREN: én felles, operativ brukerkontekst for Auto-tavle, Auto-reise og Rute.
 *
 * Beskriver situasjonen (posisjon, bevegelse, ferdsel, ombord, stopprelasjon); den bestemmer ALDRI hva brukeren skal gjøre.
 * Ingen egen GPS: geo.js `_handleFix` mater `mat(fiks)`. Inferensen og hysteresen eies av userContext/bevegelse/ferdsel/
 * ferdselVurdering; her holdes bare forrige resultat, det tidsavgrensede observasjonsspor (trail.pushObs) og abonnentene.
 * Ren: importerer ikke state/geo (geo importerer denne). Posisjonskvalitet leses av `posTilstand`-leverandøren (settLeser).
 *
 * UTLØP: `hent(nå)` bygger alltid på nytt mot `nå`; er siste fiks eldre enn KONTEKST_UTLØP_MS blir den tom (alt unknown).
 * Konsumenter faller da tilbake til dagens logikk. Å miste GPS fjerner ingen valgt reise: kontekst er ikke tilstand.
 * VARSLING: abonnenter kalles bare når en dimensjon skifter verdi (`signatur`), ikke ved hver fiks. Beregning ≤ 1 gang per BEREGN_MS.
 */
import { byggUserContext, userContextGyldig, stoppRelasjon } from './userContext.js';
import { pushObs } from './trail.js';
import { sporEpisode } from './ferdselVurdering.js';

export const BEREGN_MS = 1000;
let spor = [], forrigeBev = null, forrigeFer = null, ep = { episode: 0, mode: null, kandidat: null }, sist = null, sistBeregnet = -Infinity;
let sig = null, ctx = null;
const abonnenter = new Set();
const side = { ombord: null, stopp: null, ferdselBruker: null };
let leser = () => ({ posTilstand: null, fartMS: null });

/** Kalleren (geo.js) gir posisjonsdommen og farten fra SAMME kilder som resten av appen. */
export function settLeser(fn) { leser = typeof fn === 'function' ? fn : leser; }
/** Sideinndata: ombord()-svaret, stoppet relasjonen gjelder, brukerens ferdselssvar. Null = ingen. */
export function meld(o) { Object.assign(side, o || {}); }

/** Dimensjonene konsumentene reagerer på. Posisjonens alder/koordinater er med IKKE. */
export const signatur = c => [c.position.available ? c.position.kind : 'utilgj:' + c.position.kind, c.movement.state, c.movement.mode, c.transit.state, c.stopRelation.state, c.stopRelation.stopId].join('|');

let beregninger = 0;
export const _beregninger = () => beregninger;
function beregn(nå) {
  beregninger++;
  const l = leser(nå) || {};
  const p = sist;
  const c = byggUserContext({
    pos: p, posTilstand: l.posTilstand, fartMS: l.fartMS, spor, nå,
    forrigeBevegelse: forrigeBev, forrigeFerdsel: forrigeFer, ferdselEpisode: ep.episode,
    ferdselBruker: side.ferdselBruker, ombord: side.ombord, stopp: side.stopp,
  });
  forrigeBev = { state: c.movement.state, bekreftetVed: c.movement.bekreftetVed ?? null };
  forrigeFer = { mode: c.movement.mode === 'unknown' ? 'unknown' : c.movement.mode, bekreftetVed: c.movement.ferdselBekreftetVed ?? null };
  ep = sporEpisode(ep, { mode: c.movement.mode, confidence: c.movement.modeConfidence }, nå);
  sistBeregnet = nå;
  return c;
}

function varsle(c) {
  const s = signatur(c);
  if (s === sig) return;
  sig = s;
  for (const fn of [...abonnenter]) { try { fn(c); } catch { /* én abonnents feil stopper ikke de andre */ } }
}

/** Mottar hver GPS-fiks. Sporet tar alle (også støyende); selve konteksten regnes høyst hvert BEREGN_MS. */
export function mat(fiks) {
  if (!fiks || !Number.isFinite(fiks.at)) return;
  spor = pushObs(spor, fiks);
  sist = { lat: fiks.lat, lon: fiks.lon, at: fiks.at, acc: fiks.acc };
  if (fiks.at - sistBeregnet < BEREGN_MS) return;
  ctx = beregn(fiks.at);
  varsle(ctx);
}

/** Gjeldende kontekst, regnet mot `nå` (utløp virker her). Aldri null. */
export function hent(nå = Date.now()) {
  if (ctx && nå - sistBeregnet < BEREGN_MS && userContextGyldig(ctx, nå)) return ctx;
  const c = beregn(nå); ctx = c; varsle(c);
  return c;
}
export const gyldig = (nå = Date.now()) => userContextGyldig(hent(nå), nå);

/**
 * Retningen mot ETT stopp i approach()s ord ('mot'|'fra'|'staar'|'vet-ikke'), eller null = konteksten har ingenting å si
 * (ukjent/utløpt) og konsumenten beholder sin egen logikk. Ombord: 'vet-ikke' (ikke en gående på jakt etter nærmeste stopp).
 * Stillestående/ved stoppet: 'staar' (ingen retningsstøy). Bruker det lange observasjonssporet, ikke de 12 siste fiksene.
 */
export function retningTil(stopp, nå = Date.now()) {
  const c = hent(nå);
  if (c.transit.state === 'onboard') return 'vet-ikke';
  const r = stoppRelasjon({ stopp, pos: c.position, spor, movement: c.movement }).state;
  if (r === 'ved' || c.movement.state === 'stationary') return 'staar';
  return r === 'nærmer' ? 'mot' : r === 'forlater' ? 'fra' : null;
}
/** Sitter brukeren på noe (ombord, eller sensoren sier kjøretøy)? Falsk når konteksten er ukjent/utløpt. */
export function iKjøretøy(nå = Date.now()) {
  const c = hent(nå);
  return userContextGyldig(c, nå) && (c.transit.state === 'onboard' || c.movement.mode === 'vehicle');
}
/** Gyldig kontekstposisjon eller null. */
export function posisjon(nå = Date.now()) {
  const c = hent(nå);
  return userContextGyldig(c, nå) ? { lat: c.position.lat, lon: c.position.lon } : null;
}

export function abonner(fn) { abonnenter.add(fn); return () => abonnenter.delete(fn); }

/** Ved bekreftet hopp / testposisjon: gammel historie er verdiløs der du er nå. */
export function nullstill() { spor = []; forrigeBev = null; forrigeFer = null; ep = { episode: 0, mode: null, kandidat: null }; sist = null; sistBeregnet = -Infinity; sig = null; ctx = null; }
/** Bare for tester: full tilbakestilling inkl. sideinndata og abonnenter. */
export function _tilbakestill() { beregninger = 0; nullstill(); abonnenter.clear(); side.ombord = side.stopp = side.ferdselBruker = null; leser = () => ({ posTilstand: null, fartMS: null }); }
export const _spor = () => spor;
