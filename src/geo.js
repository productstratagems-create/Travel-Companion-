import { findStop, stopKey } from './stopId.js';
import { CENTRE } from './api/centre.js';
import { state } from './state.js';
import { nyttFilter, oppdater, framskriv, fartVed, anslag, FRAMSKRIV_MAKS_MS } from './kalman.js';
import { ACC_GATE, POS_STALE_MS, gpsErrorKind, fixJump, posState, posGrå } from './position.js';
import { pushFix, pushLang, sporVindu } from './trail.js';
import * as kontekst from './kontekst.js';
import config from './config.js';
import { TRANSIT_CATS, modesOf } from './api/stopCats.js';
import { enturFetch } from './api/http.js';
import { logMsg } from './ui/log.js';
import { storage } from './storage.js';
import { getWalkDist, getStigning } from './api/walkDist.js';

const WALK_SPEED_KEY  = 't.walkSpeed';
const WALK_BUF_KEY    = 't.walkBuf';
const WALK_FROM_KEY   = 't.walkFrom';
const HOME_LL_KEY     = 't.homeLL';
import { hentTestPos, settTestPos, slettTestPos } from './api/testPos.js';
import { registrerFiks } from './api/fikstakt.js';
import { driftRå, driftAkseptert, driftHendelse } from './api/driftmaling.js';
// Ganghastigheten bor i sin egen bladmodul (se walkSpeed.js) og
// re-eksporteres her under navnet kallestedene alt kjenner.
export { SPEED_MPN, SPEED_DEFAULT } from './walkSpeed.js';
import { SPEED_MPN } from './walkSpeed.js';


// The stop-identity rule lives in its own leaf module (see stopId.js) and is
// re-exported here under the name nine call sites already know.
export { stopKey, sameStop, findStop } from './stopId.js';
export { ACC_GATE, POS_STALE_MS, POS_DEAD_MS, posState } from './position.js';
export { stopKey as normStopName } from './stopId.js';

export function loadWalkSpeed() {
  return storage.get(WALK_SPEED_KEY) || 'middels';
}
export function saveWalkSpeed(v) {
  storage.set(WALK_SPEED_KEY, v);
}
export function loadWalkBuffer() {
  return parseInt(storage.get(WALK_BUF_KEY) || '2', 10);
}
export function saveWalkBuffer(v) {
  storage.set(WALK_BUF_KEY, String(v));
}

export function loadWalkFrom() {
  try { const v = storage.get(WALK_FROM_KEY); return v ? JSON.parse(v) : null; } catch { return null; }
}
export function saveWalkFrom(v) {
  if (v) storage.set(WALK_FROM_KEY, JSON.stringify(v)); else storage.remove(WALK_FROM_KEY);
}
/** Der stoppene søkes rundt: stedet du har valgt, ellers GPS-punktet. Én definisjon. */
export function søkePunkt(gps) { return state.walkFromLL || gps; }
export function clearWalkFrom() {
  state.walkFromLL = null; _settAnker(null, 0);
  storage.remove(WALK_FROM_KEY);
}

/**
 * Auto-reise: position first.
 *
 * Beside the weekend mode on purpose — these are the two flags that decide
 * which screen the app opens on, and one place to look for them is worth more
 * than a tidy file boundary.
 */
const AUTO_MODE_KEY = 't.autoMode';
export function loadAutoMode() {
  return storage.get(AUTO_MODE_KEY) === '1';
}

/**
 * THREE states, not two: on, off, and never asked.
 *
 * Off used to be stored by deleting the key, which made "I turned this off"
 * and "I have never seen this" the same value. That was harmless while the
 * default was off — and became the one thing standing between the app and a
 * default that is ON for a reader with no history (v1.61.0). Reading absence
 * as "on" would have turned the mode back on for someone who had just turned
 * it off: a screen that comes back after you dismissed it.
 *
 * @returns {'on'|'off'|null} null when the reader has never chosen.
 */
export function autoModePref() {
  const v = storage.get(AUTO_MODE_KEY);
  return v === '1' ? 'on' : v === '0' ? 'off' : null;
}

export function saveAutoMode(v) {
  storage.set(AUTO_MODE_KEY, v ? '1' : '0');
}

/**
 * How the auto-reise list is ordered: by type, or by time alone.
 *
 * Default is BY TYPE, which is why absence is not read as "off" here the way
 * t.autoMode has to be. There is no harm in a reader who has never chosen
 * getting the type order — it is the order that was asked for, and one tap
 * on the switch gives back the old one.
 */
const AUTO_SORT_KEY = 't.autoSort';

/**
 * Which way the auto-reise list runs.
 *
 * ONLY a direction now. There used to be a second sort mode, time alone,
 * beside the type sort; it was removed because sorting by the clock across
 * every type is not an order anyone wanted. The stored strings from that
 * build — 'type', 'type-desc', 'tid', 'tid-desc' — still parse, and the only
 * thing that survives from them is the direction. Someone who left it on
 * 'tid' gets the type order ascending, which is the order that remains.
 *
 * @returns {{desc: boolean}}
 */
export function loadAutoSort() {
  return { desc: _lesSort().desc };
}

export function saveAutoSort(desc) {
  _skrivSort(!!desc, _lesSort().pref);   // retningsbryteren sletter ikke det foretrukne transportmiddelet
}

/**
 * FORETRUKKET TRANSPORTMIDDEL (Reise): lagres i SAMME nøkkel som retningen, som `type[-desc][|pref=<modus>]`.
 * Gamle verdier ('type', 'type-desc', 'tid' …) parses som før og gir pref = null. Ukjent modus leses som ingen.
 * Auto-tavle løfter modusen først i LISTA; «du er ved»-kortet følger den ikke (bevisst, se auto.js).
 */
export const FORETRUKNE_MODI = Object.freeze(['metro', 'tram', 'bus', 'rail', 'water']);
function _lesSort() {
  const [base, ...rest] = String(storage.get(AUTO_SORT_KEY) || '').split('|');
  const m = rest.map(x => /^pref=(\w+)$/.exec(x)).find(Boolean);
  return { desc: base.endsWith('-desc'), pref: m && FORETRUKNE_MODI.includes(m[1]) ? m[1] : null };
}
function _skrivSort(desc, pref) { storage.set(AUTO_SORT_KEY, (desc ? 'type-desc' : 'type') + (pref ? '|pref=' + pref : '')); }
/** @returns {string|null} 'metro'|'tram'|'bus'|'rail'|'water' eller null (ingen foretrukket). */
export function loadForetrukketModus() { return _lesSort().pref; }
/** Setter (eller fjerner med null/ugyldig) foretrukket modus; retningen bevares. */
export function saveForetrukketModus(modus) { _skrivSort(_lesSort().desc, FORETRUKNE_MODI.includes(modus) ? modus : null); }

const WEEKEND_MODE_KEY = 't.weekendMode';
export function loadWeekendMode() {
  return storage.get(WEEKEND_MODE_KEY) === '1';
}
export function saveWeekendMode(v) {
  if (v) storage.set(WEEKEND_MODE_KEY, '1'); else storage.remove(WEEKEND_MODE_KEY);
}

/**
 * WHICH SCREEN THE APP OPENS ON — one choice, spanning two flags.
 *
 * It was never a setting anyone could see. Both flags were written as a side
 * effect of navigating: «utforsk» in the ⋯ menu turned weekend mode on in
 * order to show that screen, and the ⚡ on the auto-reise header turned
 * auto-reise off in order to reach the board. Reported, exactly right: "at
 * auto-reise slås av går unevnt for bruker".
 *
 * The two flags must AGREE, and that is the whole reason this is a function
 * rather than two calls at each site. landingChoice (firstRun.js) reads auto
 * BEFORE weekend, so choosing "utforsk" while auto is still on picks a screen
 * that can never appear — a setting that silently does nothing.
 *
 * @returns {'tavla'|'auto'|'utforsk'}
 */
export function landingPref() {
  if (autoModePref() === 'on') return 'auto';
  if (loadWeekendMode()) return 'utforsk';
  return 'tavla';
}

/**
 * STARTSKJERMEN (v1.218.419, bestilt): «Når du åpner appen, vis» er Auto-rute, Auto-kort eller Reisekort. Lagres i `t.startSkjerm`; uten valg er den `null`
 * (oppstarten følger menyen som før) og innstillingen viser Reisekort. De eldre flaggene (auto-modus, helgemodus) holdes enige med valget.
 */
export const START_SKJERM_KEY = 't.startSkjerm';
export const START_SKJERMER = ['autorute', 'autokort', 'reisekort', 'reise', 'hjem'];   // 'reise' (v1.218.457): den samlede Reise-skjermen, valgfri
export function startSkjermLagret() {
  try { const v = storage.get(START_SKJERM_KEY); return START_SKJERMER.includes(v) ? v : null; } catch { return null; }
}
export function startSkjermPref() { return startSkjermLagret() || 'reisekort'; }
export function saveStartSkjerm(v) {
  if (!START_SKJERMER.includes(v)) return;
  storage.set(START_SKJERM_KEY, v);
  saveAutoMode(v !== 'autorute' && v !== 'reise' && v !== 'hjem');
  saveWeekendMode(false);
}

/** Set it, keeping both flags consistent with the answer. */
export function saveLandingPref(v) {
  saveAutoMode(v === 'auto');
  saveWeekendMode(v === 'utforsk');
}

/**
 * Oslo S — the last-resort centre, and nothing more.
 *
 * It used to be written out in six geocoder URLs and one validity radius, so
 * every search in Norway leaned towards Oslo and a destination typed in
 * Bergen was discarded 306 km outside a circle the reader could not move.
 * Reported as the answer to «vil appen fungere i Bergen»: it did not.
 */
/* The coordinate itself lives in api/centre.js, which imports nothing and so
   cannot sit in an import cycle. This keeps the name every caller already
   uses, and there is still exactly one pair of numbers. */
export const FALLBACK_FOCUS = CENTRE;

/**
 * Where searching should be centred: on you.
 *
 * The remembered position first, then an explicit «gå fra» place, then the
 * active route's own stop — all three are places the reader actually is or
 * has chosen. Oslo S only when the app knows nothing at all, which on a first
 * run before GPS lands is genuinely all it knows.
 *
 * ONE definition, because six copies of a coordinate is the shape this
 * codebase has found nine times, and here the copies decided which half of
 * the country a search could see.
 */
export function geoFocus() {
  const p = state.walkFromLL || state.homeLL;
  if (p && p.lat != null && p.lon != null) return { lat: p.lat, lon: p.lon };
  const d = config.dirs[state.dIdx];
  const sc = d && state.statLL[d.key];
  if (sc && sc.lat != null && sc.lon != null) return { lat: sc.lat, lon: sc.lon };
  return FALLBACK_FOCUS;
}

/** The geocoder query fragment, so no caller writes a coordinate by hand. */
export function focusParam() {
  const f = geoFocus();
  return '&focus.point.lat=' + f.lat + '&focus.point.lon=' + f.lon;
}

/**
 * Group things that are close together AND of the same kind.
 *
 * The one clustering rule on the map, and it was written twice: nearby stops
 * had it inline in board.js with an unnamed 80 and a `mode` guard, while
 * scooters had none at all — reported as eight badges piled on one rack,
 * every one of them reading «100%».
 *
 * Greedy and anchored on the order given, which for these callers is already
 * nearest-first: the first of a group is the one closest to the reader, so
 * the group's identity is the nearest member's. O(n²) over lists of eight.
 *
 * `keyOf` is what must MATCH — a transport mode, an operator. Two things that
 * merely stand together are not the same thing, and a marker that hides which
 * is which explains nothing.
 *
 * @param {Array} items each with lat/lon
 * @param {number} radiusM how close counts as together
 * @param {function} [keyOf] what must be equal; omitted means distance alone
 * @returns {Array<Array>} groups, in the input's order, none empty
 */
export function clusterByDistance(items, radiusM, keyOf) {
  const list = items || [];
  const used = new Set();
  const out = [];
  list.forEach((a, i) => {
    if (used.has(i)) return;
    used.add(i);
    const group = [a];
    list.forEach((b, j) => {
      if (used.has(j)) return;
      if (keyOf && keyOf(b) !== keyOf(a)) return;
      if (haver(a.lat, a.lon, b.lat, b.lon) < radiusM) { group.push(b); used.add(j); }
    });
    out.push(group);
  });
  return out;
}

/**
 * How close two scooters must be to be one marker.
 *
 * Thirty metres. Scooters at one rack stand 2–15 m apart, so this catches the
 * rack; two left on opposite sides of a square stay two markers, which is the
 * truth about where they are. The 28px badge covers roughly 65 m of ground at
 * normal zoom, so a pair at 30 m can still touch slightly — chosen anyway,
 * because merging things that are genuinely apart is the worse error.
 */
export const MOBILITY_CLUSTER_M = 30;

/** The same rule for nearby stops, which used to carry it inline, unnamed. */
export const STOP_CLUSTER_M = 80;

// Formelen bor i en bladmodul nå, så position.js, trail.js og adapt.js kan
// nå den uten å bryte sin egen regel om å ikke importere noe tungt.
// Re-eksportert under navnet ni kallesteder alt kjenner — samme grep som
// stopKey og SRC_LABEL.
// IMPORT I TILLEGG TIL RE-EKSPORT. `export … from` bringer ikke navnet inn i
// modulens eget skop, og geo.js kaller haver() selv ni steder — uten denne
// linja bygger det, men kaster «haver is not defined» ved kjøring.
import { haver } from './haversine.js';
import { gangGjelder, iFart as _iFart, OMBORD_MIN_FART_MS } from './api/ombord.js';
import { vedvarendeFart } from './vedvarendeFart.js';
import { vurderValgtSted, vurderAnkomst } from './valgtSted.js';
import { stoppFakta } from './stoppFakta.js';
import { roPunkt } from './roPunkt.js';
import * as ombordTilstand from './ombordTilstand.js';
import { turAv } from './ombordTilstand.js';
import { reiseFakta } from './reisefase.js';
export { haver, metresBetween, EARTH_R_M } from './haversine.js';

/**
 * How long it takes you to reach your stop.
 *
 * The `× 1.3` is a detour multiplier: streets are not straight lines, and you
 * cannot walk through buildings. It is a reasonable guess and it has been the
 * only number here since the beginning — but the app also draws the REAL
 * walking route on the walk map, and now keeps its length (api/walkDist.js).
 * When that length exists it is used, because a measured route beats a
 * multiplier, and `src` says which one you got.
 *
 * Note the estimate is not deleted. The measurement arrives only after a
 * route has been fetched and drawn once, and the sanity band in `walkDist`
 * rejects a nonsense one — so `× 1.3` remains the answer on a first run, on a
 * new pair of points, and whenever the router says something impossible.
 *
 * SPLIT IN TWO because auto-reise needs the same arithmetic for a DIFFERENT
 * stop. `walkInfo` reads `config.dirs[state.dIdx]` — the active route's
 * station — and could never answer "how long to the stop I am standing near".
 * `walkMinsTo` takes the stop; `walkInfo` is the thin wrapper that supplies
 * the active route's one. Two places computing walking time is how they drift
 * apart, and this one decides when someone leaves.
 */
/**
 * «VED STOPPET» — én definisjon (v1.218.87; flyttet hit fra approach.js, som
 * re-eksporterer den). Innenfor denne avstanden er du «ved stoppet»: gangtiden får ingen buffer
 * (gangruta tegnes fra `RUTE_MIN_M` = 40 m, api/approach.js, v1.218.814): rapportert «rekker ikke» med brukeren 35 m
 * unna, fordi 35 m ble 1 min + 2 min buffer = 3 min.
 */
export const AT_STOP_M = 120;   // bundet til STOPP_VED_M av tests/kontekst.test.js

/**
 * Gangminutter for en avstand. Ved stoppet: uten buffer, uten minimum og AVRUNDET (ikke opp): 30 m er ca. 22 s = 0 min, ikke 1 min (v1.218.559).
 * Rapportert med skjermbilde 08:08: T3 om under ett minutt sto som «rekker ikke» med brukeren 30 m fra stoppet, fordi 30 m ble 1 min og 1 min mot 50 s er negativt. Ren.
 */
/** @param {number} [bakke] det bakken legger til, i meter flat vei (v1.218.846). Om du er «ved stoppet» avgjøres av den ekte avstanden. */
export function gangMinutter(d, spd, buf, bakke = 0) {
  if (d <= AT_STOP_M) return Math.round((d + bakke) / spd);
  return Math.max(1, Math.ceil((d + bakke) / spd)) + buf;
}

export function walkMinsTo(stopLL, fromLL) {
  // Fra ro-punktet (v1.218.440), ikke rå GPS: `hvorErDu().ll` er valgt sted ellers ro-GPS, så «rekker / rekker ikke» og «10 min å gå» ikke hopper ved 5–20 m skjelving.
  const pos = fromLL || hvorErDu().ll;
  if (!pos || !stopLL || stopLL.lat == null || stopLL.lon == null) return null;
  // Fallbacken er NAVNET. `|| 83.33` er `SPEED_MPN.middels` skrevet ned en
  // gang til, og den ville overlevd en endring av tabellen i stillhet.
  const spd = SPEED_MPN[loadWalkSpeed()] || SPEED_MPN.middels;
  const buf = loadWalkBuffer();
  const crow = haver(pos.lat, pos.lon, stopLL.lat, stopLL.lon);
  const measured = getWalkDist(pos, stopLL, crow);
  const d = measured != null ? measured : crow * 1.3;
  const bakke = getStigning(pos, stopLL);
  return {
    mins: gangMinutter(d, spd, buf, bakke ? bakke.tillegg : 0),
    dist: Math.round(d),
    opp: bakke ? bakke.opp : null,   // høydemeter igjen; null = ikke kjent
    src: measured != null ? 'gangrute' : (state.walkFromLL ? 'sted' : 'beregnet'),
    // Målt langs en gangrute, eller anslått (v1.218.194) — et tilbud sier «ca.» til den er målt.
    målt: measured != null,
  };
}

export function walkInfo() {
  if (state.walkOvr !== null) return { mins: state.walkOvr, src: 'manuelt' };
  const sc = state.statLL[config.dirs[state.dIdx].key];
  const w = walkMinsTo(sc);
  return w || { mins: config.defaultWalkMinutes, src: 'standard' };
}

/**
 * Is this stop one of the ones we are standing near?
 *
 * Asked of the WHOLE `nearestStations` list — everything within
 * NEAR_STOP_MAX_M — and not of `stops[0]`. That distinction is the whole
 * repair: v1.76.0 let kerbside stops in and v1.77.0 sorted strictly by
 * distance, so the nearest stop became the kerb 35 m away while the route
 * departs from the station 300 m away. An equality against stops[0] then
 * quietly answered no for every saved route, and the walk time — which hangs
 * off this one boolean on both surfaces — disappeared entirely.
 *
 * Id first, normalised name as the fallback, which is the same rule `usesOf`
 * in api/usage.js already uses. The fallback is what lets a route saved
 * before the ids moved find itself again; `t.route` carries the old stopId
 * and nothing rewrites it.
 *
 * Two missing ids are not a match. They are two unknowns.
 */
export function nearStopMatch(stopId, name) {
  // findStop, not sameStop: an id that no longer matches must fall through to
  // the name here, because the saved id and the live list are from different
  // times. See stopId.js for why the two are separate functions.
  return findStop(state.nearestStations || [], { id: stopId || null, name });
}

/** Does the active custom route carry its own departure coordinate? */
function routeHasOrigin() {
  const d = config.dirs[2];
  return !!(d && d.key === 'custom-out' && d._fromLat && d._fromLon);
}

/** Er prikken grå nå? (v1.218.180) Én dør for skjermene; regelen er posGrå. */
export function posGråNå() { return posGrå(posState(posNå())); }

/** Er posisjonen for grå til å felle en gjennomførbarhetsdom? (v1.218.615) Én definisjon for gangtid, perrongtid og overskrift: grå GPS — men aldri et valgt sted, som ikke er GPS. */
export function posGråForDom() { return !state.walkFromLL && posGråNå(); }

export function isWalkActive(dir) {
  if (dir.key === 'in') return false;
  // I fart gjelder ikke gangtid fra GPS-en din — med mindre «gå fra» er en
  // fast plass. Samme regel som auto-reise (`gangTil`), fra samme funksjon.
  if (!hvorErDu().gangGjelder) return false;
  if (state.walkFromLL !== null) return true;
  // GRÅ PRIKK (v1.218.180): fra en posisjon kartet viser som gammel, dømmes
  // ingen avgang «rekker ikke». Samme regel som prikken, fra samme navn.
  if (posGråNå()) return false;
  return nearStopMatch(dir.stopId, dir.from) !== null;
}

/**
 * Gangtid til et stopp, når den gjelder — ellers null.
 *
 * `null` er «ingen gangtid» for alle leserne, og det betyr dagens oppførsel
 * uten posisjon: ingen strek, ingen «rekker ikke». Det er riktig i fart.
 * Bruk denne der gangtid avgjør REKKEVIDDE; `walkMinsTo` der du trenger
 * avstanden uansett.
 *
 * GRÅ POSISJON (v1.218.615): fra en posisjon appen ikke kan stå inne for (gammel, borte,
 * ukjent alder, avslått, utilgjengelig, tidsavbrudd) finnes det ingen gangtid som kan dømme —
 * `null`, som uten posisjon. Gjennomførbarheten er da UKJENT, ikke «rekker» og ikke «rekker
 * ikke»: ingen «gå om N», ingen anbefaling. Posisjonen kan fortsatt vises som orienteringspunkt
 * (`walkMinsTo`). Et valgt sted (`walkFromLL`) er ikke GPS og er aldri grått. Samme regel som
 * `isWalkActive`, fra samme navn (`posGråNå`).
 */
export function gangTil(stop) {
  if (!hvorErDu().gangGjelder) return null;
  if (posGråForDom()) return null;
  return walkMinsTo(stop);
}

/**
 * How close to leaving before the screen changes shape.
 *
 * Three minutes rather than zero: at zero the screen only becomes useful once
 * you are already late, which is the moment you are least able to read it.
 */
export const WALK_FOCUS_MINS = 3;

/**
 * Is it time to go?
 *
 * `isWalkActive` answers whether a walk applies AT ALL. This answers whether
 * it is happening now — a different question, and the one that decides how
 * the departure screen is weighted: the countdown grows, the itinerary folds
 * to one line, and the map opens.
 *
 * One function because three things read it. Three places computing the same
 * threshold is how they drift apart, and the drift would show as a screen
 * that is half in focus and half not.
 *
 * Stays true once you are late — a countdown that stops mattering the moment
 * it matters most would be the wrong way round.
 *
 * @param {number} minsToLeave from mToLeave()
 */
export function walkFocus(minsToLeave) {
  return Number.isFinite(minsToLeave) && minsToLeave <= WALK_FOCUS_MINS;
}

/**
 * Minutes until you must set off, given a walk you name yourself.
 *
 * Pure, and exported, because two screens ask this question about two
 * different stops. `mToLeave` asks it about the ACTIVE ROUTE's stop, through
 * `walkInfo` — which reads `config.dirs[state.dIdx]` and so can only ever
 * answer for a route that has already been chosen. auto-reise has no active
 * route; it has a stop it just found under your feet, and calling `mToLeave`
 * there would have counted down to the wrong platform.
 *
 * Same repair as v1.94.0 made for `walkInfo`/`walkMinsTo`: the general rule
 * takes the walk as an argument, and the old name becomes a thin wrapper that
 * supplies the active route's walk. One rule, two callers, and a test that
 * binds them — because a second copy of this arithmetic is how the two
 * screens would start disagreeing about whether you can still make the train.
 */
/**
 * Where the reader is, as one answer.
 *
 * The callers disagreed: board.js used `walkFromLL || homeLL`, track.js used
 * `homeLL || walkFromLL`. Same two values, opposite precedence, so the same
 * reader could be in two places on two screens of the same app.
 *
 * A place the reader SET THEMSELVES wins over a GPS fix, as everywhere else
 * here — `walkMinsTo` already resolves it that way (`fromLL || walkFromLL ||
 * homeLL`), so this is that rule given a name rather than a new one.
 */
/**
 * ETT NAVN FOR «HVOR DU ER» (v1.218.428, bestilt). Før: `state.homeLL` (bare GPS), `userLL()` (valgt sted ellers GPS) og `startPunkt()` (valgt, kontekst, GPS) ble brukt om hverandre,
 * og skjermene skrev `state.walkFromLL || state.homeLL` for hånd. Nå leses posisjonen ett sted: ingen fil utenfor geo.js leser `state.homeLL`/`state.walkFromLL` (tests/hvorErDu.test.js).
 *
 *   ll     punktet appen behandler som deg: valgt «gå fra»-sted ellers GPS (gangtid regnes herfra)
 *   gps    fysisk GPS, uavhengig av valgt sted (prikken på kartet, mot/fra)
 *   valgt  valgt sted, eller null (modus: «har brukeren valgt et sted?»)
 *   kilde  'valgt' | 'gps' | null
 *   kvalitet · grå · nøyaktighetM · alderMs   (utsatt regning: koster ingenting før de leses)
 */
/**
 * RO I `ll` (v1.218.433, steg 5): GPS-en skjelver 5–20 m uten at du har flyttet deg. `ll` (det gangtid og avstander regnes fra) følger derfor ro-punktet (src/roPunkt.js,
 * samme regel som «du er her»-linja): det ligger fast til en fiks er tydelig et annet sted (lenger unna enn 30 m og fiksens usikkerhet, i minst 8 s). `gps` er den rå
 * posisjonen — prikken på kartet og alt som skal følge deg bokstavelig. Nullstilles når GPS-en forsvinner.
 */
let _roLL = null;
function roLL(gps, t) {
  if (!gps) { _roLL = null; return null; }
  _roLL = roPunkt(_roLL, { lat: gps.lat, lon: gps.lon, acc: state.posAcc }, t);
  return { lat: _roLL.lat, lon: _roLL.lon };
}
export function hvorErDu(nå) {
  const t = Number.isFinite(nå) ? nå : Date.now();
  const gps = state.homeLL || null, valgt = state.walkFromLL || null;
  let ps = null, fart = null;
  const kvalitet = () => (ps = ps || posState(posNå(t)));
  const fartf = () => (fart = fart || fartFakta(fartNå(t), !!valgt, kontekst.iKjøretøy(t), vedvarendeFart(state.posTrail, t, sporVindu(state.posTrail, state.posTrailLang, t))));
  const test = hentTestPos();   // testposisjonen (Innstillinger → testing og måling), eller null
  const h = { ll: valgt || roLL(gps, t), gps, valgt, test, kilde: valgt ? 'valgt' : (gps && test) ? 'test' : gps ? 'gps' : null };
  // Avstand og retning fra `ll` til et vilkårlig stopp (v1.218.437): samme regning som `stopp`, for skjermene som viser et ANNET stopp enn det nærmeste.
  h.til = s => stoppFakta(h.ll, s);
  Object.defineProperties(h, {
    // Spør appen «gå tilbake til posisjonen din?» (v1.218.430, src/valgtSted.js)? Bare med et valgt sted og et anker.
    valgtAvvik: { enumerable: true, get: () => {
      if (!valgt) return { spør: false, flyttetM: null, terskelM: null };
      const v = vurderValgtSted(_flyttTilstand, { anker: state.walkFromAnker, gps, acc: kvalitet().acc, grå: !!posGrå(kvalitet()), nå: t });
      _flyttTilstand = v.tilstand; return { spør: v.spør, flyttetM: v.flyttetM, terskelM: v.terskelM };
    } },
    // Nærmeste stopp sett fra `ll`: avstand og retning (v1.218.432, src/stoppFakta.js). null uten posisjon eller stopp.
    stopp: { enumerable: true, get: () => stoppFakta(h.ll, state.nearestStation) },
    // Ved / neste stopp når du er om bord: det delte svaret (src/ombordTilstand.js), ikke en ny vurdering. null når appen ikke vet.
    ombord: { enumerable: true, get: () => { const s = ombordTilstand.hent(); const p = s && s.påLinja; return p ? { dom: s.dom && s.dom.kind, ved: p.ved || null, neste: p.neste || null, tur: turAv(s) } : null; } },
    // Startpunktet for en rute (v1.218.435, erstatter startPunkt()): valgt sted > fersk kontekstposisjon > GPS. Kontekst overstyrer aldri et manuelt valg.
    start: { enumerable: true, get: () => valgt || kontekst.posisjon() || gps || null },
    // Bevegelse og modus som DATA (v1.218.454, del B): fra den felles konteksten (src/kontekst.js: bevegelse, ferdsel og vurdering av ferdselsmåte). Alt kan være 'unknown' (aldri «står stille» eller «går» ved lite grunnlag).
    // INGEN SKJERM LESER DET ENNÅ: tersklene er hypoteser fra simulering og er ikke kalibrert på ekte spor (docs/brukertilstand.md §30). En kopi, så leseren ikke kan endre konteksten.
    bevegelse: { enumerable: true, get: () => {
      const m = kontekst.hent(t).movement || {};
      return { tilstand: m.state || 'unknown', modus: m.mode || 'unknown', modusKilde: m.modeKilde || null, sikkerhet: Number.isFinite(m.modeConfidence) ? m.modeConfidence : 0, grunn: m.modeReason || m.reason || null };
    } },
    // Reisefakta (v1.218.455): fakta om valgt reise, reisefase og om bord, med fase avledet (src/reisefase.js). Erstatter adapteren `brukertilstand.js` — ett snapshot, ikke to.
    reise: { enumerable: true, get: () => reiseFakta({ nå: t, posisjon: { ll: h.ll, grå: h.grå }, jny: state.jny, ombord: ombordTilstand.hent() }) },
    fartMS: { enumerable: true, get: () => fartf().fartMS },
    iFart: { enumerable: true, get: () => fartf().iFart },
    gangGjelder: { enumerable: true, get: () => fartf().gangGjelder },
    kvalitet: { enumerable: true, get: () => kvalitet().kind },
    grå: { enumerable: true, get: () => !!posGrå(kvalitet()) },
    nøyaktighetM: { enumerable: true, get: () => kvalitet().acc },
    alderMs: { enumerable: true, get: () => (Number.isFinite(state.posAt) ? Math.max(0, t - state.posAt) : null) },
  });
  return h;
}
/**
 * Fart som fakta (v1.218.429): `fartMS` (Kalman-farten, null utenfor framskrivingsvinduet), `iFart` (≥ ca. 10 km/t, samme terskel som api/ombord.js) og `gangGjelder`
 * (gangtid til stoppet gjelder bare når du ikke er i fart, eller har valgt et fast sted). Ren; `hvorErDu` bruker den. Ikke med: «stille/går» (de isolerte
 * bevegelses- og ferdselsmodulene er ikke validert mot ekte GPS og leses ikke her).
 */
/**
 * ÉN «I FART» (v1.218.450, del A). `iKjøretøy` = konteksten sier du sitter på noe (om bord, eller sensoren sier kjøretøy; src/kontekst.js). Da regnes du som i fart selv om Kalman-farten er lav
 * (buss i kø, stopp, tunnel) — samme regel som Auto limte på i `fartKtx`, nå ett sted så Rute, Detaljer og geo.js svarer det samme som Auto. `fartMS` er fortsatt den OBSERVERTE farten
 * (til matching mot turer: å mate en utledet fart tilbake i `ombord()` ville gitt en sløyfe); `iFart` og `gangGjelder` er dommen.
 */
export function fartFakta(fartMS, harValgtSted, iKjøretøy = false, vedvarende = undefined) {
  const obs = Number.isFinite(fartMS) ? fartMS : null;
  // DOMMEN (iFart, gangGjelder) bygger på den VEDVARENDE farten (v1.218.810, src/vedvarendeFart.js) når den er oppgitt; null = vet ikke = ikke i fart. Uten den (eldre kall): filterets fart som før.
  const dom = vedvarende === undefined ? fartMS : vedvarende;
  const eff = iKjøretøy ? Math.max(Number.isFinite(dom) ? dom : 0, OMBORD_MIN_FART_MS) : dom;
  return { fartMS: obs, iKjøretøy: !!iKjøretøy, iFart: _iFart(eff), gangGjelder: gangGjelder(eff, harValgtSted) };
}
/** Utdatert navn: bruk `hvorErDu().ll`. */
/** Velg et sted å gå fra (erstatter direkte skriving til state.walkFromLL). `label` huskes. */
export function settValgtSted(ll) {
  state.walkFromLL = { lat: ll.lat, lon: ll.lon };
  // ANKERET (v1.218.430): hvor GPS var da stedet ble valgt. Brukes til å oppdage at du har flyttet deg siden (src/valgtSted.js); lagres med stedet og overlever omstart.
  _settAnker(state.homeLL ? { lat: state.homeLL.lat, lon: state.homeLL.lon } : null, Date.now());
  saveWalkFrom({ label: ll.label, lat: ll.lat, lon: ll.lon, anker: state.walkFromAnker || undefined });
}
let _flyttTilstand = { overSiden: null };
let _ankomstTilstand = { innenSiden: null };
function _settAnker(a, nå) { state.walkFromAnker = a ? { lat: a.lat, lon: a.lon, at: nå } : null; _flyttTilstand = { overSiden: null }; _ankomstTilstand = { innenSiden: null }; }
/** «Nei, behold stedet»: ankeret flyttes dit du er nå, og spørsmålet kommer først etter en ny forflytning. */
export function beholdValgtSted(nå = Date.now()) {
  if (!state.walkFromLL) return;
  const lagret = loadWalkFrom() || {};
  _settAnker(state.homeLL, nå);
  saveWalkFrom({ ...lagret, lat: state.walkFromLL.lat, lon: state.walkFromLL.lon, anker: state.walkFromAnker || undefined });
}
export function slettValgtSted() { clearWalkFrom(); }
/**
 * Står du nå på det valgte stedet (som du valgte mens du var et annet sted)? Da faller appen tilbake til GPS (v1.218.441, regel i src/valgtSted.js). Kalles fra tikket;
 * returnerer true når stedet ble tatt bort.
 */
export function sjekkAnkomstValgtSted(nå = Date.now()) {
  const h = hvorErDu(nå);
  if (!h.valgt) return false;
  const v = vurderAnkomst(_ankomstTilstand, { valgt: h.valgt, anker: state.walkFromAnker, gps: h.gps, acc: h.nøyaktighetM, grå: h.grå, nå });
  _ankomstTilstand = v.tilstand;
  if (!v.ankommet) return false;
  slettValgtSted();
  return true;
}

export function minsToLeave(depTs, walkMins, now) {
  if (!Number.isFinite(depTs) || !Number.isFinite(walkMins)) return NaN;
  return Math.floor((depTs - walkMins * 60000 - now) / 60000);
}

export function mToLeave(depTs) {
  return minsToLeave(depTs, walkInfo().mins, Date.now());
}

/**
 * Past this, «how long until I must leave» stops being a thing you act on.
 *
 * ONE HORIZON, TWO CONSEQUENCES. It names reachCls's missing top bucket AND,
 * through that bucket, decides when a countdown becomes a clock time — the
 * text is derived from the verdict rather than testing the same threshold a
 * second time. Two numbers that must agree is the fault this release exists
 * to pay off; adding a second one here would have been remarkable.
 */
export const REACH_FAR_MINS = 120;

/**
 * How reachable is this departure on foot — as a bucket, not a number.
 *
 * Had no doc comment and no top bucket: reachCls(6) and reachCls(360) both
 * returned 'r-ok', and tests/geo.test.js locked that in on purpose. So a
 * departure tomorrow morning wore the same green edge as one you have to walk
 * for now, and the board printed «19t 53m igjen» beside it.
 *
 * 'r-far' is the absence of urgency, not a state of it, and carries no colour.
 */
export function reachCls(mtl) {
  if (mtl > REACH_FAR_MINS) return 'r-far';
  if (mtl > 5)  return 'r-ok';
  if (mtl > 1)  return 'r-soon';
  if (mtl >= 0) return 'r-now';
  return 'missed';
}

/**
 * Ordene for den ene dommen som ikke hadde noen.
 *
 * `reachCls` har hatt `missed` hele tiden, og tavla bruker den — men det
 * eneste raden gjorde med den var `opacity:.4` og en rød kant
 * (`board.css:64`). Og `showReach` krever `!missed` (`board.js:3107`), så
 * den ene linja som kunne sagt noe var AKTIVT undertrykt. Raden som trenger
 * en setning mest, var den eneste som var taus.
 *
 * AUTO-REISE LÆRTE DETTE FØRST. `auto.js:1846` bærer rapporten ordrett:
 * «Noen avgangstider er gjennomstrekede, antar fordi de er utenfor
 * gangrekkevidde?» — og ordet «antar» ER rapporten.
 *
 * Så ble det samme spørsmålet stilt en gang til, om en annen skjerm: en
 * produktvurdering som studerte skjermbildene konkluderte med at appen ikke
 * forstår om en avgang kan nås — mens den har visst det i sytti utgivelser.
 * Det er målingen. 40 % opasitet leses ikke som «denne rekker du ikke», og
 * for den som ikke ser skjermen har det aldri betydd noe som helst.
 *
 * BARE `missed` FÅR ORD. Raden du kan rekke har alt «gå senest 10:12» fra
 * `showReach`, og den er mer handlingsrettet enn en etikett. To setninger om
 * samme forhold på samme rad er støy, ikke informasjon.
 */
export function rekkeTekst(rcls) {
  return rcls === 'missed' ? 'rekker ikke' : '';
}

/**
 * Close enough to be the same place.
 *
 * Reported with a screenshot of the arrival panel: the map framed eight
 * kilometres of Oslo four minutes before arriving, and the «where next» field
 * was prefilled with the stop being arrived AT — «Gå · 0 m · 1 min», and a
 * city bike offered for the distance across a platform.
 *
 * Both faults are one missing question: IS THIS WHERE I ALREADY AM. The panel
 * answered it with `state.homeLL` in one place and with nothing at all in the
 * other, so one framed a journey's worth of map and the other proposed a walk
 * to yourself.
 *
 * 120 metres because a large interchange is that big — Jernbanetorget's quays
 * span it, and two points inside it are the same place to anyone standing
 * there. Small enough that a real onward walk survives: the case this prefill
 * exists for is a venue the vehicle does not reach, and those are hundreds of
 * metres at least.
 */
export const AT_PLACE_M = 120;

export function atPlace(a, b) {
  if (!a || !b) return false;
  const aLat = a.lat != null ? a.lat : a.latitude;
  const aLon = a.lon != null ? a.lon : a.longitude;
  const bLat = b.lat != null ? b.lat : b.latitude;
  const bLon = b.lon != null ? b.lon : b.longitude;
  if (![aLat, aLon, bLat, bLon].every(Number.isFinite)) return false;
  return haver(aLat, aLon, bLat, bLon) <= AT_PLACE_M;
}

export function findArr(calls, name, opt) {
  if (!calls || !name) return null;
  /* `stopKey`, IKKE EN EGEN OPPSKRIFT.
   *
   * Her sto `lowercase + fjern « T»`, med kommaet beholdt: oppskrift C i
   * `stopId.js` sin egen liste over de fire v1.107.0 ryddet bort. Den
   * overlevde her — i funksjonen `track.js` slår opp hver etappes ankomst
   * med, mens skjermen rundt den matcher med `normStn = stopKey`. To
   * oppskrifter på ett spørsmål, i samme kodebane.
   *
   * `stopKey` er en ren utvidelse av C (den kutter også ved komma), så
   * byttet kan ikke gjøre et treff til et bom — bare «Ryen T, Oslo» mot
   * «Ryen» fra et bom til et treff. */
  const n = stopKey(name);
  const navnPå = c => (c && c.quay && c.quay.stopPlace && c.quay.stopPlace.name) || '';
  /* ETTER PÅSTIGNINGEN. Det første kallet med riktig navn er feil svar når
   * linja passerer stoppet to ganger: en sløyfe, eller en linje som snur.
   * Da var ankomsten den FØR du gikk på — en tid i fortiden, og «gå av nå»
   * ved et stopp du alt har passert. `etter` er påstigningsstedet; finnes
   * det ikke blant kallene, letes det i hele lista som før. */
  const idPå = c => (c && c.quay && c.quay.stopPlace && c.quay.stopPlace.id) || null;
  let fra = 0;
  // Påstigningen: på id når den finnes blant kallene, ellers på navn.
  const jId = opt && opt.etterId ? calls.findIndex(c => idPå(c) === opt.etterId) : -1;
  if (jId !== -1) fra = jId + 1;
  else if (opt && opt.etter) {
    const e = stopKey(opt.etter);
    const j = calls.findIndex(c => stopKey(navnPå(c)) === e);
    if (j !== -1) fra = j + 1;
  }
  /* ID FØR NAVN. Ett stoppested kan skrives ulikt i to svar («Oslo S» og
   * «Oslo sentralstasjon»), og to kan hete det samme. Id-en kan ikke
   * forveksles. Finnes den ikke blant kallene, letes det på navn som før. */
  if (opt && opt.id) {
    for (let i = fra; i < calls.length; i++) if (idPå(calls[i]) === opt.id) return calls[i];
  }
  for (let i = fra; i < calls.length; i++) {
    const nm = (calls[i].quay && calls[i].quay.stopPlace && calls[i].quay.stopPlace.name) || '';
    if (stopKey(nm) === n) return calls[i];
  }
  return null;
}

const STOP_CATS = new Set(TRANSIT_CATS);

/**
 * How far a stop can be and still be offered on auto-reise, in metres.
 *
 * THE one number for that idea. It used to be two — a display limit in
 * auto.js and a query radius here — in two files, which had to agree and
 * were free not to: a display limit larger than the radius promises stops
 * the query never asked for. Same shape as v1.68.0 and v1.71.0.
 */
export const NEAR_STOP_MAX_M = 850;

/*
 * And it is the ONLY rule. There used to be two silent caps on top of it —
 * eight stops here and four alternatives in auto.js — so a stop well inside
 * the limit could still be invisible: measured, "Skullerud stasjon" at 650 m
 * vanished behind three nearer ones. A distance limit with a hidden count
 * limit behind it is a promise the screen does not keep. The page size the
 * geocoder is asked for (NEAR_SIZE) is the only remaining ceiling, and it is
 * a property of the request rather than a second opinion about "nearby".
 */

/**
 * How far to look, IN KILOMETRES.
 *
 * Pelias reads boundary.circle.radius as km. This said 5000, so the search
 * was effectively unbounded — and with a page size of 20 the app got the
 * geocoder's twenty most PROMINENT venues rather than the twenty nearest. A
 * metro station outranks a kerb, which is the second half of why the reader
 * standing at a bus stop was told they were at a metro station.
 *
 * Derived from NEAR_STOP_MAX_M rather than written out, so the query and the
 * list cannot disagree about what "nearby" means.
 */
const NEAR_RADIUS_KM = NEAR_STOP_MAX_M / 1000;
/* Asked for before filtering, so this is what decides whether any bus stops
   are left to keep. */
/**
 * How many venues to ask the geocoder for.
 *
 * Raised from 40, and this is a MITIGATION rather than a fix. The page is
 * requested with `layers=venue` and no category restriction, so shops,
 * schools and attractions spend it too, and only then does the stop filter
 * run. In a dense city centre forty prominent venues can leave no stop at
 * all — part of what was reported as stops the app cannot find in Bergen.
 *
 * How many venues Bergen sentrum actually has inside 850 m cannot be measured
 * from this sandbox; the proxy does not reach the geocoder. So this buys
 * headroom, it does not prove the problem gone.
 */
export const NEAR_SIZE = 100;

/* HELE DEKNINGSOMRÅDET (v1.218.253). Bestilt: «alle funksjoner må skalere
 * godt innenfor Enturs API geografisk dekningsområde.» På bygda er nærmeste
 * stopp ofte lenger unna enn 850 m, og appen sa «sett stoppet selv». Finnes
 * ingenting, letes det videre utover (SØK_TRINN_KM) før svaret er «ingen». */
export const SØK_TRINN_KM = [NEAR_STOP_MAX_M / 1000, 2, 5];
export function findNearestStation(lat, lon, onFound, onFail, trinn = 0) {
  enturFetch(config.api.geocoderReverse
    + '?point.lat=' + lat + '&point.lon=' + lon
    + '&boundary.circle.radius=' + SØK_TRINN_KM[trinn]
    + '&size=' + NEAR_SIZE + '&layers=venue')
    .then(r => r.json())
    .then(j => {
      const stops = ((j && j.features) || [])
        .filter(f => (f.properties.category || []).some(c => STOP_CATS.has(c)))
        .map(f => ({
          name: f.properties.name || f.properties.label,
          id: f.properties.id,
          lat: f.geometry.coordinates[1],
          lon: f.geometry.coordinates[0],
          distM: Math.round(haver(lat, lon, f.geometry.coordinates[1], f.geometry.coordinates[0])),
          // Every category, not the first one. Pelias returns an array, and
          // an interchange like Hellerud is a metro station AND a kerbside
          // bus stop — `.find` kept whichever came first and threw the rest
          // away, so a stop serving two modes was indistinguishable from one
          // serving one. Nothing read the old `type` but a log line.
          cats: (f.properties.category || []).filter(c => STOP_CATS.has(c)),
          modes: modesOf(f.properties.category),
        }))
        .sort((a, b) => a.distM - b.distM);
      if (!stops.length && trinn + 1 < SØK_TRINN_KM.length) {
        logMsg('ingen holdeplass innen ' + SØK_TRINN_KM[trinn] + ' km — leter innen ' + SØK_TRINN_KM[trinn + 1] + ' km');
        findNearestStation(lat, lon, onFound, onFail, trinn + 1);
        return;
      }
      if (!stops.length) {
        // The position was fine; there is simply nothing within the radius.
        // Said as its own state because the screen used to blame GPS for it,
        // and with the radius corrected this path can finally be reached.
        state.gpsError = 'nostops';
        if (onFail) onFail('ingen stasjon i nærheten');
        return;
      }
      state.gpsError = null;
      state.nearestStations = stops;
      state.nearestStation = stops[0];
      // Only when the route has no departure coordinate of its own.
      //
      // 'custom-out' is the real route's key, and board.js writes the same
      // entry from the route's own departure stop on every fetch. Whoever
      // answered last used to win, so the walk time could quietly be measured
      // to a kerb the reader is not travelling from.
      if (!routeHasOrigin()) {
        state.statLL['custom-out'] = { lat: stops[0].lat, lon: stops[0].lon };
      }
      logMsg('nærmeste: ' + stops[0].name + ' (' + (stops[0].modes.join('+') || 'ukjent') + ')', 'ok');
      updateWalkDbg();
      if (onFound) onFound(stops[0]);
    })
    .catch(err => { if (onFail) onFail(err.message); });
}

// ── GPS: watchPosition with high-accuracy + EMA smoothing ────────────────────

/* EMA_α ER BORTE, OG ERSTATTET AV ET FILTER.
 *
 *     const EMA_α = 0.3;
 *     lat = α * ny.lat + (1 - α) * forrige.lat;
 *
 * Den dempet, og bare det. Den ga en fiks på ±5 m nøyaktig samme vekt som en
 * på ±35, den hadde ingen hastighetstilstand å ligge foran med, og sluttet
 * fiksene å komme, frøs prikken.
 *
 * `kalman.js` har alle tre: `accuracy` blir målestøy, `speed` og `heading`
 * blir en starthastighet, og `prediker()` fører estimatet videre når
 * ingenting kommer inn — med en usikkerhet som vokser, slik at skjermen kan
 * si «anslått (±80 m)» framfor å tie. */
// ACC_GATE and POS_STALE_MS moved to position.js in v1.108.0 — the rule that
// judges the position needs them, and a leaf module is the one place both it
// and this file can read them from. Re-exported so no call site moved.

let _watchId = null;

// Where findNearestStation was last called from — NOT the last fix.
//
// Drift used to be measured fix-to-fix, and fixes arrive about once a second
// a metre or two apart, so the 200 m threshold never tripped while walking:
// walk 800 m to a different station and the app still believed you were at
// the old one, which isWalkActive() and the whole walk-time feature hang off.
// It also fired mainly when accuracy was poor, since rejected fixes let the
// fix-to-fix delta accumulate — re-resolving exactly when the position was
// least trustworthy.
let _stationAnchor = null;
const STATION_REFRESH_M = 200;

// A synchronous localStorage write on every accepted fix is ~60 main-thread
// writes a minute while walking. The position is a convenience on next launch,
// not a ledger.
const SAVE_EVERY_MS = 10_000;
let _savedAt = 0;

/** Filteret for denne økta. Nullstilles sammen med sporet ved et bekreftet sprang. */
let _filter = null;

/** For prøvene, og ved et bekreftet sprang: start på nytt der du faktisk er. */
export function _nullstillFilter() { _filter = null; }

/**
 * Hvor appen tror du er NÅ, framskrevet til dette øyeblikket.
 *
 * `state.homeLL` er siste aksepterte estimat. Dette er det samme estimatet
 * ført videre langs farten — forskjellen er alt i en tunnel, og null når en
 * fiks nettopp kom inn.
 *
 * `null` når det ikke finnes noe filter, eller når framskrivingen har vart
 * så lenge at tallet ikke sier noe en leser kan handle på.
 */
/**
 * Spørsmålet `posState` stiller, bygget ETT sted.
 *
 * De seks feltene sto skrevet ned FEM ganger — `auto.js:1276`,
 * `track.js:1762`, `board.js:2530` og `:2561`, `main.js:215` — ordrett like.
 * Et sjette felt betydde fem redigeringer, og en glemt betydde én skjerm som
 * dømte posisjonen etter en annen regel enn de fire andre. Det er feilformen
 * dette repoet har rettet rundt tjuefem ganger, og den sto midt i det ene
 * spørsmålet som avgjør om skjermen tror den vet hvor du er.
 *
 * Funnet ved at framskrivingen skulle legges til, og regningen var fem.
 */
export function posNå(nå) {
  const t = Number.isFinite(nå) ? nå : Date.now();
  return {
    asked: state.posAsked, homeLL: state.homeLL, posAt: state.posAt,
    gpsError: state.gpsError, rejAt: state.posRejAt, acc: state.posAcc,
    framskrevet: framskrevetPos(t),
    now: t,
  };
}

export function framskrevetPos(nå) {
  if (!_filter) return null;
  const t = Number.isFinite(nå) ? nå : Date.now();
  if (t - _filter.at > FRAMSKRIV_MAKS_MS) return null;
  // `framskriv`, ikke `prediker`: et oppslag skal ikke flytte filteret.
  const a = framskriv(_filter, t);
  return a && { lat: a.lat, lon: a.lon, sigmaM: Math.round(a.sigmaM), at: t };
}

/**
 * Hvor fort du beveger deg, i m/s — eller null.
 *
 * Fra SAMME filter som `framskrevetPos`, så posisjonen og farten skjermen
 * dømmer på ikke kan være uenige. `null` utenfor framskrivingsvinduet: et
 * gammelt estimat sier ikke noe om nå. Auto-reise bruker den til å avgjøre
 * om «du er ved» i det hele tatt er riktig spørsmål (`api/ombord.js`).
 */
export function fartNå(nå) {
  if (!_filter) return null;
  const t = Number.isFinite(nå) ? nå : Date.now();
  // Fart er gyldig like lenge som posisjonen (v1.218.452): POS_STALE_MS, ikke framskrivingsvinduet på 3 min — farten dempes ikke i filteret og sto ellers frossen.
  return fartVed(_filter, t, POS_STALE_MS);
}

/* Kontekstforvalteren leser posisjonsdom og fart fra SAMME kilder som resten av appen. */
kontekst.settLeser(nå => ({ posTilstand: posState(posNå(nå)), fartMS: fartNå(nå) }));

export function locateUser(onFound, onFail) {
  if (!navigator.geolocation && !hentTestPos()) {
    // A state of its own: there is no switch for this reader to turn on.
    state.gpsError = 'unsupported';
    logMsg('geolokasjon ikke tilgjengelig', 'err');
    if (onFail) onFail('geolokasjon ikke tilgjengelig');
    return;
  }
  if (_watchId !== null || _testTimer) return; // single watch for the session lifetime

  // Cached position: call onFound immediately so the UI doesn't wait for GPS
  // warm-up. GPS still runs in the background and re-resolves stations once
  // you have actually moved.
  if (state.homeLL) {
    _stationAnchor = { lat: state.homeLL.lat, lon: state.homeLL.lon };
    const sp = søkePunkt(state.homeLL);
    findNearestStation(sp.lat, sp.lon, onFound, onFail);
  }

  _onFound = onFound;
  _onFail = onFail;
  // «Asked» is the difference between «leter» and «posisjon ikke slått på».
  state.posAsked = true;
  _startWatch();
  _bindVisibility();
}

let _onFound = null;
let _onFail = null;

/**
 * Fixes held back for demanding an impossible speed, and still unconfirmed.
 *
 * A VETO MUST NOT LOCK THE APP OUT. Come out of a tunnel, or wake a phone that
 * slept through a train ride, and the jump is real — so the SERIES decides,
 * not the single point: the first disagreeing fix is held, and if the ones
 * after it agree with it, it is accepted. One outlier is noise; three in a row
 * is a move.
 */
let _pending = [];
const JUMP_CONFIRM = 3;
/** Two held fixes agree when they are near each other, not near the old spot. */
const JUMP_AGREE_M = 200;

function _handleFix(pos) {
  // `speed` og `heading` ble kastet her. De er målt av samme brikke som
  // posisjonen, og den siste gode fiksen før en tunnel er nøyaktig der de er
  // verdt mest — se kalman.js.
  const { latitude, longitude, accuracy, speed, heading } = pos.coords;
  // DIAGNOSTISK MÅLING AV FIKSTAKT (#809): leser bare `pos.timestamp`, returnerer ingenting, aldri synkron lagring, svelger alle feil.
  try { registrerFiks(pos, Date.now()); } catch { /* målingen må aldri påvirke GPS-behandlingen */ }
  try { driftRå(pos.coords, Date.now()); } catch { /* diagnostikk (drift, #809): aldri påvirke GPS-behandlingen */ }
  state.gpsError = null;
  const at = pos.timestamp || Date.now();
  const here = { lat: latitude, lon: longitude, at, acc: accuracy, speed, heading };

  // IS THIS A POSITION AT ALL? Nothing could ask before, because the previous
  // fix was never kept. «DU ER VED Jernbanetorget · 10221 m å gå» is what one
  // unchecked reading looks like on a screen.
  const last = state.posTrail[state.posTrail.length - 1];
  if (fixJump(last, here).jumped) {
    _pending = _pending.filter(p => haver(p.lat, p.lon, latitude, longitude) <= JUMP_AGREE_M);
    _pending.push(here);
    if (_pending.length < JUMP_CONFIRM) {
      try { driftHendelse('hopp'); } catch { /* diagnostikk */ }
      state.posJumpAt = at;
      state.posJumpM = Math.round(fixJump(last, here).metres);
      logMsg('posisjon holdt tilbake: ' + state.posJumpM + ' m på ett sprang', 'err');
      return;
    }
    // Confirmed: the phone really is somewhere else. Start the series over
    // there rather than dragging a line across the country through it.
    state.posTrail = [];
    state.posTrailLang = [];
    kontekst.nullstill();
    state.homeLL = null;
    _stationAnchor = null;
    // Filteret også: et estimat bygget der du VAR er verdiløst der du er, og
    // ville dratt en hastighetsvektor tvers over landet gjennom spranget.
    _filter = null;
  }
  _pending = [];
  state.posJumpAt = null;
  state.posJumpM = null;
  // THE SERIES TAKES A NOISY FIX TOO, with its accuracy. ACC_GATE owns the
  // dot; a trail that inherited the gate would be blind in exactly the streets
  // and tunnels it exists for.
  state.posTrail = pushFix(state.posTrail, here);
  state.posTrailLang = pushLang(state.posTrailLang, here);
  kontekst.mat(here);

  /* OG FILTERET TAR IMOT DEN SAMME FIKSEN, uansett nøyaktighet — av nøyaktig
   * samme grunn som serien over. En fiks på ±120 m flytter estimatet nesten
   * ikke når filteret er sikkert, og mye når det ikke er det; det er
   * forskjellen på å VEKTE og å KASTE. Porten under eier fortsatt dommen om
   * hva skjermen kaller posisjonen. */
  if (_filter) oppdater(_filter, here);
  else _filter = nyttFilter(here);

  // EVERY fix's accuracy, accepted or not. It is the only number that can say
  // why the dot has stopped moving, and it used to reach a log line and
  // nothing else.
  state.posAcc = accuracy;
  const gated = !!state.homeLL && accuracy > ACC_GATE;
  if (gated) {
    // The device is working; we are choosing not to use this. Recorded so the
    // screen can say «unøyaktig (±120 m)» instead of freezing in silence —
    // geo.js has described this discard as silent in its own comment since
    // the gate was added.
    state.posRejAt = at;
    try { driftHendelse('forkastet'); } catch { /* diagnostikk */ }
  }

  if (!gated) {
    // Filterets estimat, ikke den rå fiksen: det er her utjevningen bor nå.
    const a = anslag(_filter);
    state.homeLL = a ? { lat: a.lat, lon: a.lon } : { lat: latitude, lon: longitude };
    try { driftAkseptert(state.homeLL.lat, state.homeLL.lon, Date.now()); } catch { /* diagnostikk */ }
    // Kept so staleness can be told. ACC_GATE silently discards anything worse
    // than ±40m once a fix exists — routine indoors, in a tunnel or in an
    // urban canyon — and without a timestamp the dot simply froze and nothing
    // could say so.
    state.posAt = at;
    const now = Date.now();
    if (now - _savedAt >= SAVE_EVERY_MS) {
      _savedAt = now;
      // ALDEREN FØLGER MED. Kommentaren to linjer over sier at tidsstempelet
      // er tatt vare på «so staleness can be told» — men bare lat/lon ble
      // lagret, så ved neste oppstart hadde posisjonen ingen alder. posState
      // hoppet da over alle alderssjekkene og kalte en posisjon fra i går
      // fersk, mens _trainPosition avviste den samme posisjonen. To dommer
      // om ett faktum, og de var uenige nøyaktig ved oppstart.
      // Testposisjonen lagres aldri som din posisjon (v1.218.46).
      if (!hentTestPos()) storage.set(HOME_LL_KEY, JSON.stringify({
        lat: state.homeLL.lat, lon: state.homeLL.lon, at: state.posAt }));
    }
    updateWalkDbg();
  }

  // ONE POSITION, NOT TWO. Everything below reads the fix the app ACCEPTED —
  // `state.homeLL` — and never the raw reading again.
  //
  // It used to measure the drift and call findNearestStation from raw
  // latitude/longitude, outside the gate above. So a fix too noisy to move the
  // dot still chose the stop, and the screen said, on a phone in Oslo:
  //
  //   DU ER VED Jernbanetorget · 10221 m å gå · 125 min gange
  //   posisjonen er unøyaktig (±148 m)
  //
  // Ten kilometres is a two-hour walk. Both numbers could not be true: the
  // name came from the discarded reading and the distance from the kept one.
  // Two places wrote down where you are and drifted apart — and one of them
  // was the reading this function had just refused.
  //
  // The anchor moved too, so the NEXT good fix saw ten kilometres of drift and
  // resolved again — the fault a step further on rather than gone.
  const accepted = state.homeLL;
  if (!accepted) return;
  // Measured from the anchor, so a walk accumulates towards the threshold
  // instead of resetting at every fix.
  const drift = _stationAnchor
    ? haver(_stationAnchor.lat, _stationAnchor.lon, accepted.lat, accepted.lon)
    : Infinity;
  if (drift <= STATION_REFRESH_M) return;

  const first = !_stationAnchor;
  try { driftHendelse('stopp'); } catch { /* diagnostikk */ }
  _stationAnchor = { lat: accepted.lat, lon: accepted.lon };
  // Stoppene finnes rundt STEDET DITT (v1.218.197): har du valgt stedet selv
  // («ikke riktig?»), søkes det der, ikke der GPS-en tror du er.
  const sp = søkePunkt(accepted);
  if (first) {
    logMsg('✓ posisjon ±' + Math.round(accuracy) + 'm', 'ok');
    findNearestStation(sp.lat, sp.lon, _onFound || (() => {}), _onFail || (() => {}));
  } else {
    logMsg('posisjon oppdatert ±' + Math.round(accuracy) + 'm (' + Math.round(drift) + 'm drift)', 'ok');
    findNearestStation(sp.lat, sp.lon, () => {}, () => {});
  }
}

/* TESTPOSISJON (v1.218.46, api/testPos.js): en syntetisk fiks hvert 5. s,
 * gjennom samme `_handleFix` som en ekte — alt nedstrøms er uendret. */
let _testTimer = null;
export const TEST_FIKS_MS = 5000;
function _testFiks() {
  const t = hentTestPos();
  if (!t) return;
  _handleFix({ coords: { latitude: t.lat, longitude: t.lon, accuracy: 10, speed: 0, heading: null }, timestamp: Date.now() });
}
function _stoppKilder() {
  if (_watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(_watchId);
  _watchId = null;
  if (_testTimer) { clearInterval(_testTimer); _testTimer = null; }
}
/**
 * Slå testposisjonen på (med et sted) eller av (null). Sporet og ankeret
 * nullstilles begge veier: hoppet Oslo → Bergen ville ellers lest som fart.
 */
export function brukTestPos(p) {
  _stoppKilder();
  if (p) settTestPos(p); else slettTestPos();
  state.posTrail = []; state.posTrailLang = []; kontekst.nullstill(); state.homeLL = null; state.posAt = null;
  _stationAnchor = null; _filter = null; _pending = [];
  _startWatch();
}

function _startWatch() {
  if (hentTestPos()) {
    if (_testTimer) return;
    _testFiks();
    _testTimer = setInterval(_testFiks, TEST_FIKS_MS);
    return;
  }
  if (_watchId !== null || !navigator.geolocation) return;
  _watchId = navigator.geolocation.watchPosition(
    _handleFix,
    err => {
      // All three PositionError codes, not just the first. 2 and 3 used to be
      // logged and dropped, so «the device tried and failed» and «nothing has
      // been asked yet» rendered as the same sentence.
      state.gpsError = gpsErrorKind(err.code);
      logMsg('posisjon: ' + err.message, 'err');
      if (!state.homeLL && _onFail) _onFail(err.message);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
  );
}

/**
 * Release the watch while the page is hidden.
 *
 * High-accuracy GPS ran for the whole session, on every screen and while the
 * tab was in the background — by a wide margin the most power-hungry thing
 * this app does. Deliberately not per-screen: re-acquiring a fix takes
 * seconds and screen switching is frequent, so that churn would cost more
 * than it saves.
 */
let _visBound = false;
function _bindVisibility() {
  if (_visBound || typeof document === 'undefined') return;
  _visBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (_watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(_watchId);
        _watchId = null;
      }
      if (_testTimer) { clearInterval(_testTimer); _testTimer = null; }
      // The position outlives the watch; only the sensor stops.
      _flushPosition();
    } else {
      _startWatch();
    }
  });
  window.addEventListener('pagehide', _flushPosition);
}

function _flushPosition() {
  if (!state.homeLL || hentTestPos()) return;
  _savedAt = Date.now();
  storage.set(HOME_LL_KEY, JSON.stringify({ lat: state.homeLL.lat, lon: state.homeLL.lon }));
}

/**
 * Is the position old enough that it should not be presented as where you are?
 *
 * Same 60 seconds the board uses for departures and api/vehicles.js uses for
 * vehicle positions, for the same reason: a reading that stopped arriving
 * drifts silently, which is worse than admitting it is old.
 */


export function posAgeMins(now) {
  if (!state.posAt) return null;
  const age = (now == null ? Date.now() : now) - state.posAt;
  return age < POS_STALE_MS ? null : Math.floor(age / 60000);
}

export function updateWalkDbg() {
  const el = document.getElementById('walk-dbg');
  if (!el) return;
  const w = walkInfo();
  el.textContent = w.src + ': ~' + w.mins + ' min' + (w.dist ? ' (' + w.dist + ' m)' : '');
}

// Restore persisted positions on module load
const _wfSaved = loadWalkFrom();
if (_wfSaved && _wfSaved.lat && _wfSaved.lon) {
  state.walkFromLL = { lat: _wfSaved.lat, lon: _wfSaved.lon };
  if (_wfSaved.anker && Number.isFinite(_wfSaved.anker.lat)) state.walkFromAnker = _wfSaved.anker;   // v1.218.430
}
try {
  const _hlSaved = storage.get(HOME_LL_KEY);
  if (_hlSaved) {
    const p = JSON.parse(_hlSaved);
    if (p && p.lat) {
      state.homeLL = { lat: p.lat, lon: p.lon };
      // Og alderen med den, så staleness kan dømmes på et gjenopprettet punkt
      // akkurat som på et ferskt. En verdi lagret før dette har ingen `at`,
      // og da forblir posAt null — som posState nå sier fra om.
      if (Number.isFinite(p.at)) state.posAt = p.at;
    }
  }
} catch { /* ignore */ }
