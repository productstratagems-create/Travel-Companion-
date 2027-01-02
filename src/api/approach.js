/**
 * The walk from where you stand to the stop you leave from — fetched once,
 * held in one place, read by every screen that needs it.
 *
 * This lived inside board.js as module state (`_approachKey`, `_approachPts`).
 * That was fine while the departure board was the only screen that drew it.
 * It is not fine now that auto-reise draws it too: a second copy of the cache
 * and the key guard is two things that must agree, written down twice — the
 * failure shape this codebase has found around a dozen times, most recently
 * as two category whitelists that quietly lost every kerbside bus stop.
 *
 * So the cache lives here and board.js imports it. One key, one set of points,
 * one in-flight request no matter how many maps are looking at it.
 *
 * FETCHED ONCE PER PAIR OF POINTS, NOT ONCE PER RENDER. Every screen that
 * reads this redraws every second (renderTickMs), and without the key guard
 * this would be a routing request a second against a public demo server.
 *
 * The key is `walkKey` — the same four decimals (~11 m) walkDist stores
 * under — rather than a rounding of its own. Two roundings for one idea is
 * how they drift apart, and here the drift would be a fetch that never hits
 * the cache it just filled.
 */
import config from '../config.js';
import { haver, AT_STOP_M } from '../geo.js';
export { AT_STOP_M };
import { walkKey } from './walkDist.js';
import { approachRoute } from './walkApproach.js';
import { hentStigning } from './hoyde.js';
import { fetchFootRouteEntur } from './route.js';
import { enturFetch } from './http.js';
import { logMsg } from '../ui/log.js';
import { driftHendelse } from './driftmaling.js';
import { walkKeyÅrsak } from './walkKeyÅrsak.js';

/**
 * Close enough that you are already there (`RUTE_MIN_M` below; AT_STOP_M is the separate «ved stoppet» verdict).
 *
 * Standing on the platform, a route to your own feet is noise on the map and
 * a request for nothing. Above this the walk is a real part of catching the
 * departure, which is exactly when the countdown starts mattering.
 *
 * ONE DEFINITION OF "AT THE STOP". auto-reise reads the same number to decide
 * whether it may skip its own orientation screen: if the walk is worth
 * drawing, the walk is worth reading, and the app should not jump past it.
 * Two numbers for that one idea would drift, and the drift would show as a
 * screen that draws a route to a stop it has already decided you are standing
 * at.
 */
// AT_STOP_M bor i geo.js (v1.218.87) og re-eksporteres over. Den er «ved stoppet»-DOMMEN (fase, gangbuffer, «du er ved»), ikke grensen for å tegne en rute.
/**
 * HVOR LANGT UNNA ER EN RUTE VERDT Å TEGNE (v1.218.814). Rapportert med skjermbilde: «hvorfor ingen anbefalt gangvei her?» — stoppet var 2 min unna (ca. 90–150 m luftlinje) og ruta ble ikke hentet fordi den
 * bare ble hentet over AT_STOP_M (120 m). To ulike fakta hadde delt ett tall: «du er ved stoppet» (120 m, gjelder fortsatt) og «en rute er støy» (her). Under RUTE_MIN_M står du ved stoppet; over den er gangen
 * en del av å rekke avgangen, og veien dit skal synes.
 */
export const RUTE_MIN_M = 40;

/**
 * STRUPET OMRUTING I GANGRUTA (v1.218.836). `walkKey` endres for omtrent hver 11. meter du går, og hver endring var en ny rutespørring mot en offentlig demoserver, med ruta tømt mens den kom. I en navigasjon du har startet (🚶 Gangruta) holdes ruta i stedet stille mens du går på den; ny rute hentes bare når avviket er bekreftet, høyst hvert OMRUTE_PAUSE_MS og høyst OMRUTE_MAKS ganger per gangrute. Gammel rute står til den nye er klar.
 */
export const OMRUTE_PAUSE_MS = 20_000, OMRUTE_MAKS = 5;
/** Ren: kan ny rute hentes nå? */
export function omrutingTillatt({ bekreftetAvvik, sist, antall, nå }) {
  if (!bekreftetAvvik) return false;
  if ((antall || 0) >= OMRUTE_MAKS) return false;
  return sist == null || nå - sist >= OMRUTE_PAUSE_MS;
}
let _omrute = { sist: null, antall: 0 };
/** Ny gangrute: telleren starter på nytt. */
export function nullstillOmruting() { _omrute = { sist: null, antall: 0 }; }
/** Har omrutingen nådd taket (stripa sier da «fant ikke ny vei»)? */
export function omrutingGrense() { return _omrute.antall >= OMRUTE_MAKS; }

let _key = null;
let _pts = null;
// Diagnostikk (drift): forrige nøkkelbytte, i minnet, for å klassifisere ÅRSAKEN til neste. Aldri lagret, aldri eksportert; bare kategorien telles.
let _sist = null, _forrigeNøkkel = null, _forrigeTid = 0;
const TILBAKE_MS = 120_000;
// RO (v1.218.631): nøkkelen veksler A→B→A når to kallere (eller et skiftende mål) deler ÉN tilstand, og hver veksling tømte `_pts` — gangruta forsvant og kom tilbake flere ganger i minuttet mens du sto stille. Ferdige ruter huskes per nøkkel i TILBAKE_MS og vises straks når nøkkelen kommer tilbake; ingen ny forespørsel.
const _ferdige = new Map();   // key → { pts, at }
const FERDIGE_MAKS = 8;

/** Test seam: the guard is module state, and a test must be able to clear it. */
export function resetApproach() { nullstillOmruting(); _key = null; _pts = null; _sist = null; _forrigeNøkkel = null; _forrigeTid = 0; _ferdige.clear(); }
export function approachPoints() { return _pts; }
/** Valhallas manøvrer (gatenavn, sving) for gangruta, eller null (Entur/korde har ingen). v1.218.826 */
export function approachManøvrer() { return (_pts && _pts.manøvrer) || null; }
export function approachKey() { return _key; }

export function ensureApproach(fromLL, stopLL, kilde = 'ukjent', { strupet = null } = {}) {
  if (!fromLL || !stopLL) { _key = null; _pts = null; _sist = null; return; }
  const crow = haver(fromLL.lat, fromLL.lon, stopLL.lat, stopLL.lon);
  // Gangruta (strupet) beholder ruta helt fram: uten den forsvant både siste sving og «framme» under 40 m (v1.218.837).
  const sammeStopp = !!(_pts && _sist && haver(_sist.stopp.lat, _sist.stopp.lon, stopLL.lat, stopLL.lon) < 5);
  if (crow < RUTE_MIN_M && strupet && sammeStopp) return;
  if (crow < RUTE_MIN_M) { _key = null; _pts = null; _sist = null; return; }

  const key = walkKey(fromLL, stopLL);
  if (_key === key) return;
  // Strupet (Gangruta): samme stopp og en rute vi har → behold den med mindre omruting er tillatt.
  let behold = false;
  if (strupet && sammeStopp) {
    const nå = Date.now();
    if (!omrutingTillatt({ bekreftetAvvik: !!strupet.bekreftetAvvik, sist: _omrute.sist, antall: _omrute.antall, nå })) return;
    _omrute = { sist: nå, antall: _omrute.antall + 1 };
    behold = true;   // gammel rute står til den nye er klar
  }
  try {
    const nå = Date.now(), ny = { fra: { lat: fromLL.lat, lon: fromLL.lon }, stopp: { lat: stopLL.lat, lon: stopLL.lon } };
    driftHendelse('walkKey', nå, walkKeyÅrsak({ forrige: _sist, ny, tilbake: !!_sist && _forrigeNøkkel === key && nå - _forrigeTid <= TILBAKE_MS }), kilde);
    _forrigeNøkkel = _key; _forrigeTid = nå; _sist = ny;
  } catch { /* diagnostikk (drift, #809) */ }
  _key = key;
  const fer = _ferdige.get(key);
  if (fer && Date.now() - fer.at <= TILBAKE_MS) { _pts = fer.pts; return; }
  if (!behold) _pts = null;

  approachRoute(fromLL, stopLL, crow, {
    entur: (a, b) => fetchFootRouteEntur(enturFetch, config.api.journeyPlanner, a, b),
  }).then(({ latlngs, src, metres }) => {
    if (metres != null) hentStigning(stopLL, latlngs);   // bakkene, også om du har flyttet deg mens vi ventet: veien er den samme
    // The reader may have moved, or the route changed, while we waited.
    if (_key !== key) return;
    _pts = latlngs;
    _ferdige.set(key, { pts: latlngs, at: Date.now() });
    if (_ferdige.size > FERDIGE_MAKS) _ferdige.delete(_ferdige.keys().next().value);
    logMsg('gangrute: ' + src + (metres != null ? ' · ' + metres + ' m' : ' · ikke målt'),
      metres != null ? 'ok' : null);
  });
}
