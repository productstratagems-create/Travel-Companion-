import { visValgtStedSpm } from '../ui/valgtStedSpm.js';
import { værLinjeTekst } from '../ui/værLinje.js';
import { linjemerke } from '../ui/linjemerke.js';
import { festLappRydding } from '../ui/lappPlass.js';
import { ZOOM, ramme } from '../ui/kartRamme.js';
import config from '../config.js';
import { stopKey } from '../stopId.js';
import { stopsUntil, alightEyebrow, visteMinutter, minutterIgjen, erFramme } from '../api/alight.js';
import { clk, clkDay } from '../ui/fmt.js';
import { state, intervals } from '../state.js';
import { whereAmI, whereAmILabel } from '../api/whereAmI.js';
import { callPlace, placeLL } from '../api/place.js';
import { logEvent, skalLogges } from '../api/eventLog.js';
import { posState } from '../position.js';
import { findArr, haver, atPlace, loadWalkSpeed, loadWalkBuffer, SPEED_MPN, walkMinsTo, reachCls, clusterByDistance, MOBILITY_CLUSTER_M, posNå } from '../geo.js';
import { fetchTrack, geocodePlace, fetchArrBoard, resolveToStop, fetchJourneyMeta } from '../api/entur.js';
import { leggTilOvergang, fjernOvergang, saveJny } from '../journey.js';
import { quayLatLon, legShape, journeyPoints } from '../api/adapt.js';
import { turForm } from '../ui/turForm.js';
import { visStopp } from '../stopId.js';
import { ankomstTekst, bytteTekst, transferMargin, PLATFORM_CHANGE_MINS, plattformTekst } from '../bytte.js';
export { transferMargin, PLATFORM_CHANGE_MINS };
import { fetchBysykkel } from '../api/bysykkel.js';
import { fetchScooters } from '../api/scooters.js';
import { fetchWeather, forecastAt, weatherAdvice } from '../api/weather.js';
import { fetchNearbyPlaces, placeEmoji, parseOpeningHours } from '../api/places.js';
import { STED_CATS as PLACE_CATS, startGruppe, lesValgteGrupper, gruppeAv } from '../stedsgrupper.js';
import { åpneStedArk } from '../ui/vedMålet.js';
/** Gruppen «Fremme ved» åpner med (v1.218.714): samme grupper som ☕ i Reisekort; den du valgte der, ellers etter klokka. */
const timeCategory = () => PLACE_CATS.find(c => c.id === startGruppe(lesValgteGrupper())) || PLACE_CATS[0];
import { logMsg } from '../ui/log.js';
import { show, etterReise } from '../ui/nav.js';
import { _interpolateVehiclePos } from './board.js';
import { livePosFeed } from '../api/vehicles.js';
import { seksjon, nesteForsøk } from '../api/seksjon.js';
import { loadRecentDests, saveRecentDest, removeRecentDest } from '../api/recentDests.js';
import { makeVehicleIcon, VEHICLE_MARKER_OPTS, makeRouteStopIcon, mobilityCluster, vendorColour } from '../ui/mapIcons.js';
import { snapToCorridor } from '../ui/corridor.js';
import { _trainPosition, SRC_LABEL } from './trainPosition.js';
import { VEHICLE_NOUN, VEHICLE_WORD, MODE_PIN } from '../api/posSource.js';
import { renderJourneyStrip, renderReiseStrip, UNDERVEIS_KART_ALLTID } from './journeyStrip.js';
import { sett as settVerktøy, leggTil as leggTilVerktøy, verktøyFlate, kartForm, settKartForm } from '../ui/kartVerktoy.js';
import { nesteFokus, fokusRamme, fokusTekst, FOKUS_IKON, KART_FOKUS, KART_FOKUS_UNDERVEIS } from '../ui/kartFokus.js';
import { stegNøkkel, stegRamme, fartMedRo, underveisFase } from '../kartSteg.js';
import { lastHånd } from '../haand.js';
import { RUTE_KART_FORMER } from './board.js';
import { renderAlertsInto } from '../ui/alerts.js';
import { liveness, legCancelled } from '../api/liveness.js';
import { fmtMins, varighetTekst, makeSuggBtn, esc, venueDetailHtml } from '../ui/fmt.js';
import L from 'leaflet';
import { tokens, alpha } from '../ui/themeTokens.js';
import { fetchWalkRoute } from '../api/route.js';
import { startGlid, GLID_SNAP_M } from '../ui/prikkGlid.js';
import { ferdMål, ferdPos, holdMidt } from '../ui/ferdGlid.js';
import { reisekortBunn } from '../ui/reisekort.js';
import { createMap, bindMapExpand, fitExpandedMap, drawRoute, drawWalk, userDot, drawLeg, drawJourneyPoints, fitPadding, tømLag } from '../ui/map.js';
import { storage } from '../storage.js';
import { NAER_FRAMME_MINS, faseFraLegs } from '../reisefase.js';
import { foldAttr } from '../ui/fold.js';

function pad(n) { return String(n).padStart(2, '0'); }

let expanded = [];

let _walkDestLL = null;
let _walkTimer  = null;
let _walkAbort  = null;


/**
 * WHEN AN ANSWER LAST ARRIVED, and how many asks have failed since.
 *
 * Module variables, not markup: the screen re-renders every second
 * (renderTickMs), so anything kept in the DOM is rewritten before it can be
 * read back. The same reason `expanded` lives up here.
 *
 * `_trackFail` counts CONSECUTIVE failures and is reset by any success — it
 * exists for the one case age cannot describe, the very first poll of a
 * restored journey failing, where there is no previous answer to be old.
 */
let _trackAt = null;
let _trackFail = 0;

let _arrBoard = null;
let _destAlerts = null;
let _arrBoardStopId = null;
let _arrBoardInterval = null;
let _tCardsHtml = '';
let _tWeatherHtml = '';

let _arrWeather = null;
let _nearbyPlaces = null;
let _cachedBikes = null;
let _cachedScooters = null;
let _placesCat = null;   // currently active PLACE_CATS entry
let _placesLL = null;    // coords used for last places fetch
let _arrMap = null;
let _arrWalkMarker = null;
let _arrRouteLine = null;
let _arrLL = null;
let _bikeLayer = null;
let _placesLayer = null;
let _userMarker = null;
let _arrUserMoved = false;

let _tMap = null;
let _tLayer = null;
let _tVehicleMarker = null;
let _tUserMarker = null;
let _tRoutePts = null;
let _tSnapDist = null;
let _tMapKey = null;
/* ALLTID SYNLIG, SOM RUTE (v1.218.154). Bestilt: «Underveis-siden kartet må
 * gjøres likt som kartet for Rute-siden.» Valgt: alltid synlig. Grenen som
 * holdt kartet lukket står igjen, foldet bak UNDERVEIS_KART_ALLTID. */
let _tMapOpen = UNDERVEIS_KART_ALLTID;
/* GLIDNINGEN UNDERVEIS (v1.218.848): én løkke per kart. Den flytter det som er deg (vognen når den er plassert av din egen GPS, ellers prikken) og holder kartet på deg mens det følger. */
let _tGlid = null, _tDuGlir = null, _tFølger = false;
function _tGlidStopp() { if (_tGlid) _tGlid.stopp(); _tGlid = null; _tDuGlir = null; _tFølger = false; }
function _tGlidStart(du) {
  if (_tGlid || !_tMap || !du) return;
  const mål = ferdMål(() => _tRoutePts);
  _tGlid = startGlid({ start: du, hent: mål, sett: p => {
    _tDuGlir = p; if (!_tMap) return;
    if (_tPosSrc === 'gps' && _tVehicleMarker) _tVehicleMarker.setLatLng([p.lat, p.lon]); else if (_tUserMarker) _tUserMarker.flytt([p.lat, p.lon]);
    if (_tFølger && !_tUserMoved && _tKartFokus === 'steg') { _tProg = true; try { holdMidt(_tMap, p, reisekortBunn()); } finally { _tProg = false; } }
  } });
  if (!_tGlid.aktiv) _tGlid.stopp();   // «reduser bevegelse»: per måling, som før
}
/** Der du vises: glidd når det glir, ellers målingen. Langt unna (hopp) er målingen riktig. */
function _tVist(ll) { const f = ll && _tDuGlir && ferdPos(); return f && haver(_tDuGlir.lat, _tDuGlir.lon, f.lat, f.lon) < GLID_SNAP_M ? _tDuGlir : ll; }
let _tUserMoved = false, _tSisteInput = 0, _tProg = false, _tKartFokus = 'steg';
export const UNDERVEIS_FORM_KEY = 't.underveisKartForm';
/** Det Underveis vet om utsnittene: deg, og stoppet du går av på. Ren. */
export function underveisFokusData(du, avStopp) {
  return { du: du || null, stopp: avStopp || null, gang: [], inngang: null, plattform: null, plattformer: [] };
}

/**
 * Når «nærmer deg framme» begynner.
 *
 * ETT TALL, fordi det styrer tre ting som må si det samme: avstigningskortet
 * dukker opp, ankomstkartet bygges, og ankomstpanelet folder seg ut. De sto
 * som tre løse `<= 5` — og kommentaren over den ene PÅSTO at den var «samme
 * terskel som avstigningskortet» mens den skrev tallet på nytt. To steder som
 * skriver ned det samme faktum, med en kommentar som skjulte det.
 */

/** Er ankomstpanelet foldet ut? Åpner seg selv når du nærmer deg. */
let _nextOpen = false;
let _nextAuto = false;

/**
 * Hvor ofte et kildeskifte får lov til å skrive seg ned.
 *
 * `whereAmI` regnes ut hver tegning, altså 1 Hz. En tunnel kan få kilden til
 * å flakke mellom «din gps» og «etter rutetid», og uten demping ville én tjue
 * minutters tur skrevet over tusen hendelser — mens `EVENT_MAX` er 300. Turen
 * hadde da slettet sitt eget bevis, og alt annet appen husker med det.
 *
 * Ett navngitt tall, ikke en terskel spredt utover.
 */
const KILDE_MIN_MS = 30000;
let _sisteKilde = null;
let _sisteKildeAt = 0;

// How long a tapped stop's name tooltip stays visible on the tracking map —
// matches the board map's route-stop tooltip behaviour.
const _T_ROUTE_STOP_TOOLTIP_MS = 3000;

function _destroyArrMap() {
  if (_arrBoardInterval) { clearInterval(_arrBoardInterval); _arrBoardInterval = null; }
  _arrBoard = null; _arrBoardStopId = null;
  _arrWeather = null;
  _nearbyPlaces = null;
  _forsøk = { 'v\u00e6r': 0, steder: 0 };
  _placesCat = null;
  _placesLL = null;
  if (_arrMap) { _arrMap.remove(); _arrMap = null; _arrWalkMarker = null; _arrRouteLine = null; _arrLL = null; _bikeLayer = null; _placesLayer = null; _userMarker = null; }
  _arrUserMoved = false;
}

function _destroyTrackMap() {
  _tGlidStopp();
  if (_tMap) { _tMap.remove(); _tMap = null; _tLayer = null; _tVehicleMarker = null; _tUserMarker = null; }
  _tRoutePts = null;
  _tSnapDist = null;
  _tMapKey = null;
}

// A leg's serviceJourney calls cover the whole physical vehicle run, which
// often extends well past where this leg's journey segment actually ends
// (e.g. the train continues past the transfer stop). Trim to just the
// fromStation→toStation span so the map reflects the user's own journey.
function _legRouteStops(leg) {
  if (!leg || !leg.stops || !leg.stops.length) return [];
  const from = normStn(leg.fromStation || '');
  const to = normStn(leg.toStation || '');
  if (!from && !to) return leg.stops;
  let pastFrom = !leg.fromStation;
  const out = [];
  for (const s of leg.stops) {
    const nm = (callPlace(s) || {}).name || '?';
    if (!pastFrom) {
      if (normStn(nm) === from) pastFrom = true;
      else continue;
    }
    out.push(s);
    if (to && normStn(nm) === to) break;
  }
  return out.length >= 2 ? out : leg.stops;
}

function _legRoutePts(leg) {
  const pts = [];
  const stops = [];
  // The real alignment when the leg carried one; the stop chain otherwise.
  // Stops are collected either way — they are drawn as their own markers and
  // are what the corridor is labelled by. Passed the leg itself so legShape
  // can cache on it: this runs inside a 1 Hz render and a full alignment is
  // a few thousand points.
  const shape = legShape(leg);
  _legRouteStops(leg).forEach(s => {
    const sp = callPlace(s);
    const ll = placeLL(sp) || quayLatLon(s.quay);
    if (!ll) return;
    const last = pts[pts.length - 1];
    if (last && last[0] === ll.lat && last[1] === ll.lon) return;
    pts.push([ll.lat, ll.lon]);
    if (sp && sp.name) stops.push({ lat: ll.lat, lon: ll.lon, name: sp.name });
  });
  // Uten form i etappen: turens form (v1.218.99), som på tavla og i auto-reise.
  // Til den kommer, eller om den ikke finnes, rette streker som før.
  const hentet = !shape && pts.length >= 2 && leg.journeyId
    ? turForm(leg.journeyId, { lat: pts[0][0], lon: pts[0][1] },
      { lat: pts[pts.length - 1][0], lon: pts[pts.length - 1][1] }, renderTrack)
    : null;
  // `form` = bare Enturs geometri (etappens egen eller turens); `pts` er stoppkjeden som ramme (v1.218.731: kartet TEGNER bare `form`, aldri stoppkjeden).
  return { pts: shape || hentet || pts, stops, form: shape || hentet || null };
}

function _trackMapStructKey(legs, fromIdx) {
  return legs.slice(fromIdx).map(leg => {
    if (!leg || !leg.stops || !leg.stops.length) return leg && leg.journeyId || '';
    const { pts } = _legRoutePts(leg);
    if (!pts.length) return leg.journeyId || '';
    const first = pts[0], last = pts[pts.length - 1];
    return (leg.journeyId || '') + '|' + pts.length + ':' + first.join(',') + ':' + last.join(',');
  }).join('|');
}

/* FIRE VARIABLER OG EN FUNKSJON FLYTTET TIL ÉTT STED.
 *
 * Dette var en nær ordrett tvilling av `board.js:1420` — samme ti sekunder,
 * samme sletting ved linjeskifte, samme vakt mot et svar som kom for sent —
 * og ingen av dem hadde en test. Den bor nå i `api/vehicles.js`, ved siden av
 * hentingen som lager svaret, og `livePosFeed` leses i stedet.
 *
 * Slettingen og vakten fulgte ikke med: de fantes fordi tvillingene hadde én
 * luke for alle linjer. Lagret per lineRef er spørsmålet borte.
 */
let _tVehIconKey = null;

// Redraw the icon only when something about it actually changed — rotation to
// the nearest degree, or the live/estimated distinction.
function _tVehKey(pos) {
  return pos.src + ':' + (pos.heading == null ? '-' : Math.round(pos.heading));
}

// Which sensor placed the train this render, so the strip can say so.
let _tPosSrc = null;

// Live position of the vehicle the user is currently riding, shown on its
// route corridor. Only relevant while actually riding — hidden during
// platform waits or after arrival.
function _renderTrackMap(now, cs, legs) {
  const wrap = document.getElementById('t-map-wrap');
  const mapEl = document.getElementById('t-map');
  if (!wrap || !mapEl) return;

  const leg = cs.phase === 'riding' ? legs[cs.i] : null;
  const { pts, stops, form } = leg ? _legRoutePts(leg) : { pts: [], stops: [], form: null };

  if (!leg || pts.length < 2) {
    wrap.style.display = 'none';
    _destroyTrackMap();
    return;
  }

  /* KORRIDOREN HUSKES UANSETT OM KARTET TEGNES.
   *
   * `_tRoutePts` ble satt som en BIVIRKNING av å tegne kartet, og brukes til
   * noe helt annet: å snappe posisjonen din til linja, slik at stripen kan si
   * «din gps». Da kartet ble lukket i hvile, mistet stripen kilden sin og
   * falt til «etter rutetid» — en regresjon prøven fanget med én gang.
   *
   * To ting som hang sammen uten at noen hadde sagt det. Nå settes de her,
   * før avgjørelsen om å tegne. */
  _tRoutePts = form;   // snappingen går bare mot Enturs form, aldri mot en stoppkjede
  _tSnapDist = leg.mode === 'bus' ? 25 : 50;

  /* KARTET ER ET SVAR, IKKE TAPET.
   *
   * Målt på underveis-skjermen: to kart à 220 px sto samtidig og tok 30 % av
   * siden, mens reisestripen — som svarer på det samme spørsmålet på 61 px —
   * lå under dem. «Hvor er jeg på linja» er stripens jobb; kartet trengs når
   * du faktisk vil se terrenget, og da trengs det STORT, ikke som en 220 px
   * stripe av grå flate.
   *
   * Så: lukket i hvile, åpnet på trykk — og da i full høyde. Knappen står i
   * stripen, der spørsmålet oppstår. */
  if (!_tMapOpen) {
    wrap.style.display = 'none';
    _destroyTrackMap();
    // ETTER opprydningen: `_destroyTrackMap` nullstiller korridoren, og den
    // trengs uansett — stripen snapper posisjonen din til den for å kunne si
    // «din gps». Settes den før, blir den strøket her.
    _tRoutePts = form;
    _tSnapDist = leg.mode === 'bus' ? 25 : 50;
    return;
  }

  wrap.style.display = 'block';

  const key = _trackMapStructKey(legs, cs.i);
  if (key !== _tMapKey || !_tMap) {
    _tMapKey = key;
    // Har du flyttet kartet, står utsnittet ditt når kartet bygges på nytt.
    const holdt = (_tMap && _tUserMoved) ? { c: _tMap.getCenter(), z: _tMap.getZoom() } : null;
    _destroyTrackMap();
    _tMapKey = key;
    _tSteg = null;
    _tMap = createMap(mapEl, { expandable: true }); if (typeof window !== 'undefined' && window.__probe) window.__tMap = _tMap;
    // LAPPENES PLASS (v1.218.236, kartregler §10).
    festLappRydding(_tMap);
    _tLayer = L.layerGroup().addTo(_tMap);
    const lineColor = leg.lineBg || '#7c2d12';

    // FRAME FIRST, THEN DRAW — and this map is why the rule is worth a comment.
    //
    // v1.114.0 gave this screen the shared PÅ/BYTT/AV markers, and
    // drawJourneyPoints projects each point to decide whether two would touch.
    // The fit ran at the BOTTOM of this block, so the projection had no view
    // to project onto: Leaflet threw «Set map center and zoom first», the whole
    // block aborted before the fit, and the map was left without a centre —
    // no tiles, no lines, nothing. scheduler.js wraps each tick in try/catch,
    // so the throw never reached the console.
    //
    // THE TRACKING MAP HAS BEEN BLANK SINCE THAT RELEASE. It shipped because
    // the release note said the screen had not been seen and shipped anyway.
    // Every leg's points are gathered here, before anything is drawn, and the
    // fit is not animated — a frame in motion is no frame to measure against.
    // The onward legs are in here so the early frame equals the final one. On
    // THIS screen that is tidiness rather than load-bearing — its beads are
    // drawn unconditionally, not through stopsReadable — and a mutant that
    // dropped them changed nothing measurable. Said rather than defended with
    // a test that would only be testing itself.
    const frame = pts.slice();
    for (let j = cs.i + 1; j < legs.length; j++) {
      const nx = _legRoutePts(legs[j]).pts;
      if (nx.length >= 2) frame.push(...nx);
    }
    _tProg = true;
    if (holdt) { _tMap.setView(holdt.c, holdt.z, { animate: false }); _tUserMoved = true; }
    else if (frame.length) ramme(_tMap, frame, ZOOM.NÆRHET);
    _tProg = false;
    // THROUGH drawLeg, so a bus looks like a bus here too. This drew every
    // mode as one solid weight-4 stroke and never asked corridorStyle, which
    // has known the answer since v1.96 — so the same bus was dotted on the
    // board and solid here, and a reader crossing between the two screens had
    // to re-learn the picture.
    drawLeg(_tLayer, { mode: leg.mode, colour: lineColor, pts: form || [], stops: [] });
    const first = pts[0], last = pts[pts.length - 1];
    const allPts = pts.slice();

    // Intermediate stop dots along the line. Names stay hidden until tapped so
    // the corridor doesn't fill with permanent labels — same pattern as the
    // board map's route stops.
    const addStopMarkers = (stopList, color) => {
      stopList.forEach(s => {
        const marker = L.marker([s.lat, s.lon], { icon: makeRouteStopIcon(color) }).addTo(_tLayer);
        const tooltip = L.tooltip({ className: 'map-label' }).setLatLng([s.lat, s.lon]).setContent(esc(s.name));
        let hideTimer = null;
        marker.on('click', () => {
          if (hideTimer) clearTimeout(hideTimer);
          _tMap.openTooltip(tooltip);
          hideTimer = setTimeout(() => _tMap.closeTooltip(tooltip), _T_ROUTE_STOP_TOOLTIP_MS);
        });
      });
    };
    addStopMarkers(stops.slice(1, -1), lineColor);



    // Draw the rest of the journey's legs (after the transfer) as a lighter,
    // dashed corridor in each leg's own line colour, so the map reflects the
    // whole onward journey — not just the vehicle currently being ridden.
    for (let j = cs.i + 1; j < legs.length; j++) {
      const nextLeg = legs[j];
      const { pts: nPts, stops: nStops, form: nForm } = _legRoutePts(nextLeg);
      if (nPts.length < 2) continue;
      const nColor = nextLeg.lineBg || '#7c2d12';
      // A FOURTH hand-rolled style lived here — `1,8` at weight 3, opacity
      // .35 — which is a bus's dash pattern by coincidence and a metro's by
      // nothing at all. `dim` keeps the distinction that matters (this is a
      // leg still to come) and drops the one that did not.
      drawLeg(_tLayer, { mode: nextLeg.mode, colour: nColor, pts: nForm || [], stops: [] }, { dim: true });
      addStopMarkers(nStops.slice(1, -1), nColor);
      allPts.push(...nPts);
    }

    // PÅ, BYTT, AV — the same three words the board uses.
    //
    // These were three unlabelled circles: the boarding point and each change
    // in the line's colour, the end in the accent. Correct, and a fifth
    // vocabulary for one idea — a change was a word on the board and a dot
    // here. The rule that decides WHICH points is journeyPoints, fed the leg
    // ends this screen happens to hold.
    const jlegs = legs.slice(cs.i).map(lg => {
      const ends = _legRoutePts(lg).pts;
      if (ends.length < 2) return null;
      return {
        mode: lg.mode,
        fromPlace: { name: lg.fromStation || '', latitude: ends[0][0], longitude: ends[0][1] },
        toPlace: { name: lg.toStation || '', latitude: ends[ends.length - 1][0], longitude: ends[ends.length - 1][1] },
      };
    }).filter(Boolean);
    drawJourneyPoints(_tLayer, journeyPoints(jlegs),
      { colour: lineColor, project: ll => _tMap.latLngToContainerPoint(ll) });

    // The frame was set before anything was drawn; `allPts` is the same set of
    // points, so this only re-seats it after the markers have been placed.
    if (allPts.length && !holdt) { _tProg = true; ramme(_tMap, allPts, ZOOM.NÆRHET); _tProg = false; }
    setTimeout(() => _tMap && _tMap.invalidateSize(), 100);

    // SAMME KNAPPER SOM RUTE (v1.218.154): kvadrat · bred · full, uten + og −,
    // og fokusknappen. Formen huskes, fullskjerm aldri.
    bindMapExpand(_tMap, mapEl, document.getElementById('t-map-expand'), {
      syklus: RUTE_KART_FORMER, start: kartForm(UNDERVEIS_FORM_KEY),
      onToggle: (open, form) => {
        fitExpandedMap(mapEl, open); settKartForm(UNDERVEIS_FORM_KEY, form);
        setTimeout(() => { if (_tMap) _tMap.invalidateSize(); }, 340);
      },
    });
    settVerktøy(_tMap, 'inn', { skjult: true });
    settVerktøy(_tMap, 'ut', { skjult: true });
    leggTilVerktøy(_tMap, 'fokus', { påTrykk: () => { _tKartFokus = nesteFokus(_tKartFokus, KART_FOKUS_UNDERVEIS); _brukUnderveisFokus(allPts); } });
    _tegnUnderveisFokus();
    // Ro: dra, knipe-zoom og hjul er dine (samme regel som Auto, v1.218.150).
    _tMap.on('dragstart', () => { _tUserMoved = true; });
    ['touchstart', 'pointerdown', 'wheel', 'keydown', 'dblclick'].forEach(t => mapEl.addEventListener(t, () => { _tSisteInput = Date.now(); }, { passive: true, capture: true }));
    _tMap.on('zoomstart movestart', () => { if (!_tProg && Date.now() - _tSisteInput < 800) _tUserMoved = true; });
  }

  if (!_tMap) return;
  const pos = _resolveTrainPos(now, cs, legs);
  _tPosSrc = pos ? pos.src : null;
  if (pos) {
    const icon = makeVehicleIcon(leg.mode, leg.lineBg, {
      bearing: pos.heading,
      // A measured position, whichever sensor measured it.
      estimated: pos.src === 'rutetid',
    });
    if (_tVehicleMarker) {
      const v = pos.src === 'gps' ? _tVist(pos) : pos;
      _tVehicleMarker.setLatLng([v.lat, v.lon]);
      // The heading changes as the train rounds a curve, and live and
      // estimated look different — so the icon is re-set, not just the point.
      if (_tVehIconKey !== _tVehKey(pos)) {
        _tVehIconKey = _tVehKey(pos);
        _tVehicleMarker.setIcon(icon);
      }
    } else {
      _tVehIconKey = _tVehKey(pos);
      _tVehicleMarker = L.marker([pos.lat, pos.lon], { icon, ...VEHICLE_MARKER_OPTS }).addTo(_tLayer);
    }
    // «TOGET» STO HARDKODET HER, PÅ EN SKJERM DER `leg.mode` KAN VÆRE BUSS.
    //
    // Glyfen var alt riktig — `makeVehicleIcon(leg.mode, …)` tegner en buss —
    // og stripen i samme fil sa «bussen» fra `_VEHICLE_NOUN`. Bare etiketten
    // på markøren kalte den et tog. Ordet kommer nå fra samme tabell som
    // resten, og den er grunnen til at tabellen ble flyttet til en bladmodul.
    const noun = _VEHICLE_NOUN[leg.mode] || 'vognen';
    const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
    _tVehicleMarker.bindTooltip(
      (pos.src === 'gps' ? Noun + ' \u2014 der du er' : Noun) + ' \u00b7 ' + SRC_LABEL[pos.src],
      { className: 'map-label' });
  } else if (_tVehicleMarker) {
    _tVehicleMarker.remove();
    _tVehicleMarker = null;
  }

  // User's live position, snapped onto the line when close enough — while
  // riding this sits on the train; off the line (e.g. just before boarding)
  // it falls back to the raw GPS fix.
  // While the train marker was placed from your own fix it already is you —
  // a second dot on the same point says there are two things there.
  const userPos = _tPosSrc === 'gps' ? null : hvorErDu().ll;
  if (userPos) {
    const snapped = _tVist(snapToCorridor(userPos, _tRoutePts, _tSnapDist) || userPos);
    if (_tUserMarker) {
      _tUserMarker.setLatLng([snapped.lat, snapped.lon]);
    } else {
      _tUserMarker = userDot(_tLayer, snapped, { radius: 6 });
    }
  } else if (_tUserMarker) {
    _tUserMarker.remove();
    _tUserMarker = null;
  }
  { const h = hvorErDu(); if (h.iFart) _tGlidStart(h.gps); else _tGlidStopp(); }   // løkka går bare i fart
  _tFølger = false;   // avgjøres på nytt under: bare om bord, mens kartet følger deg
  _stegFokus(now, leg, userPos);
}

/* FOKUS PER STEG OG ZOOM ETTER FART (v1.218.228, src/kartSteg.js). Kartet
   rammer inn etappen: om bord deg + neste stopp, nær avstigning deg + stoppet
   du skal av på. Bare når steget skifter (§4); om bord følger kartet deg med
   zoom etter farten, med ro. Har du rørt kartet, gjøres ingenting (§5). */
let _tSteg = null, _tFart = null, _tStegStr = '';
function _stegLL(s) { return s ? (placeLL(callPlace(s)) || quayLatLon(s.quay)) : null; }
function _stegTid(s) { const t = s && (s.expectedArrivalTime || s.aimedArrivalTime || s.expectedDepartureTime || s.aimedDepartureTime); return t ? Date.parse(t) : NaN; }
function _stegFokus(now, leg, du) {
  if (!_tMap || _tKartFokus !== 'steg' || _tUserMoved || !leg) return;
  const st = _legRouteStops(leg);
  const igjen = st.filter(s => !(_stegTid(s) <= now));
  const arr = leg.arrTime ? new Date(leg.arrTime.time).getTime() : NaN;
  // Før avgang (v1.218.271): «gå» til påstigningen, eller «vent» ved den.
  const på = _stegLL(st[0]);
  const dep = leg.depTime ? new Date(leg.depTime.time).getTime() : NaN;
  const f = underveisFase(now, dep, du && på ? haver(du.lat, du.lon, på.lat, på.lon) : null);
  const steg = stegNøkkel(f.fase, { stopp: igjen.length || null, sek: Number.isFinite(arr) ? (arr - now) / 1000 : null }, f.vedStoppet);
  const neste = _stegLL(igjen[0]), av = _stegLL(st[st.length - 1]);
  // Også når kartets størrelse er endret (v1.218.271): rammen ble satt mens
  // kartet ennå hadde en annen høyde, og du og stoppet havnet utenfor.
  const kz = _tMap.getSize(), størrelse = kz.x + 'x' + kz.y;
  if (steg !== _tSteg || (størrelse !== _tStegStr && steg !== 'ombord')) {
    _tSteg = steg; _tFart = null; _tStegStr = størrelse;
    const rr = stegRamme(steg, { du, stopp: på, plattform: på, neste, av });
    if (rr) { _tProg = true; try { ramme(_tMap, rr.pts, rr.maks); } finally { _tProg = false; } }
    return;
  }
  // Vognen ER deg når den er plassert av din egen GPS: da er `du` tom, og kartet fulgte ikke (v1.218.848).
  du = _tVist(du || (_tPosSrc === 'gps' ? hvorErDu().gps : null));
  if (steg !== 'ombord' || !du) return;
  _tFølger = true;
  _tFart = fartMedRo(_tFart, hvorErDu(now).fartMS, now);
  const pt = _tMap.latLngToContainerPoint([du.lat, du.lon]), sz = _tMap.getSize(), synlig = sz.y - reisekortBunn();   // kortet dekker nederste del
  const kant = pt.x < sz.x * 0.15 || pt.x > sz.x * 0.85 || pt.y < synlig * 0.15 || pt.y > synlig * 0.85;
  if (_tFart.zoom !== _tMap.getZoom() || kant) { _tProg = true; try { _tMap.setView([du.lat, du.lon], _tFart.zoom, { animate: false }); holdMidt(_tMap, du, reisekortBunn()); } finally { _tProg = false; } }
}

/* Spørsmålet og tallene bor i `src/overganger.js` nå: auto-reise stiller
 * samme spørsmål om neste stopp underveis. Én definisjon, eksportert videre. */
export { ARR_BOARD_LOOKBACK_MINS, ARR_BOARD_ASK, ARR_BOARD_PER_LINE, ARR_BOARD_HORIZON_MINS, arrBoardSpørsmål } from '../overganger.js';
import { ARR_BOARD_ASK, ARR_BOARD_HORIZON_MINS, arrBoardSpørsmål } from '../overganger.js';
import { hvorErDu } from '../geo.js';  // ett navn for «hvor du er» (v1.218.428)

/**
 * HVILKET STOPP «VIDERE MED KOLLEKTIVT» GJELDER (v1.218.120). Det sto
 * `config.dirs[state.dIdx]` her først — tavlas valgte rute — og reisens
 * avstigning bare når tavla ikke hadde noen. Funnet da proben ikke fikk
 * tavla til å laste: en reise startet fra auto-reise, eller med en overgang
 * lagt til, viste avgangene fra TAVLAS mål, ikke der du går av. Nå:
 * etappens egen stopp-id; tavlas rute bare når den ender der reisen ender;
 * ellers et søk på avstigningens navn. Ren.
 *
 * @returns {{stopId?:string, dir?:object, toGeo?:string}|null}
 */
export function ankomstOppslag(dir, sisteEtappe) {
  const av = sisteEtappe && sisteEtappe.toStation;
  if (sisteEtappe && sisteEtappe.toStopId) return { stopId: sisteEtappe.toStopId };
  if (dir && (dir.toStopId || dir.toGeo) && (!av || normStn(dir.to || dir.toGeo || '') === normStn(av))) return { dir };
  if (av) return { toGeo: av };
  return null;
}

/** Slå opp ankomststoppet og start tavla; feiler det, SIES det (delen legges inn uansett). */
function _startAnkomsttavle() {
  const legs = (state.jny && state.jny.legs) || [];
  const siste = legs[legs.length - 1];
  const navn = siste ? siste.toStation : '';
  const o = ankomstOppslag(config.dirs[state.dIdx], siste);
  const løfte = !o ? Promise.reject(new Error('no arrival stop'))
    : o.stopId ? Promise.resolve(o.stopId)
    : o.dir ? resolveToStop(o.dir)
    : resolveToStop({ toGeo: o.toGeo });
  _arrBoardStopFor = navn;
  løfte.then(id => {
    if (_arrBoardStopFor !== navn) return;   // målet ble byttet imens
    _arrBoardStopId = id;
    _addArrBoardSection(navn);
    _fetchArrBoardData();
  }).catch(() => {
    if (_arrBoardStopFor !== navn) return;
    // DELEN LEGGES INN FØRST: uten den hadde feilen ingen plass å stå, og
    // seksjonen var bare borte — den stillheten kommentaren over sa var rettet.
    _arrBoard = { _err: true };
    _addArrBoardSection(navn);
    _updateArrBoardSection();
  });
}
let _arrBoardStopFor = null;
/** Målet er byttet (overgang lagt til eller fjernet): ny tavle for det nye stoppet. */
export function byttAnkomsttavle() {
  _arrBoard = null; _arrBoardStopId = null; _arrÅpen = null;
  // «Fremme ved» skal si det nye målet; tavla legges inn igjen av panelet.
  document.getElementById('hn-arr-board') && document.getElementById('hn-arr-board').closest('.hn-section') && document.getElementById('hn-arr-board').closest('.hn-section').remove();
  renderNextPanel();
  _startAnkomsttavle();
  _updateArrBoardSection();
}

function _fetchArrBoardData() {
  if (!_arrBoardStopId) return;
  fetchArrBoard(_arrBoardStopId, ARR_BOARD_ASK, arrBoardSpørsmål(_arrivalDate().getTime())).then(res => {
    _arrBoard = res.departures;
    // Kept apart from state.serviceAlerts, which is the DEPARTURE stop's
    // banner — merging the two ends of the trip into one list would leave the
    // user unable to tell which end is disrupted.
    _destAlerts = res.situations || [];
    _updateArrBoardSection();
    _updateDestAlertsSection();
  }).catch(() => {
    // Sagt, ikke tiet: `seksjon` viser feilen når lista ikke har noe ennå.
    if (!Array.isArray(_arrBoard) || !_arrBoard.length) { _arrBoard = { _err: true }; _updateArrBoardSection(); }
  });
}

/**
 * Where the destination's disruptions go.
 *
 * An empty slot rather than markup, on purpose. The alerts are drawn by
 * `renderAlertsInto` — the same renderer as the board's banner — so «legg
 * bort» means the same thing on both screens, and the toggles are bound
 * rather than inert. Producing the markup here instead would be a second
 * implementation of the banner, and the comment below already promises there
 * is only one.
 *
 * This function did not exist. It was called from three places and defined
 * nowhere, so every render of the tracking screen threw a ReferenceError —
 * taking the destination disruptions, the arrival card and the arrived card
 * down with it, quietly, because a throw inside a render tick just ends that
 * tick. tests/trackDefined.test.js now fails on a `_helper(` that is neither
 * declared nor imported in the file that calls it.
 */
function _destAlertsHtml() {
  return '<div class="hn-dest-alerts-slot"></div>';
}

/** The leg whose line is taking you to the far end, or null. */
function _destCtxLeg() {
  const legs = (state.jny && state.jny.legs) || [];
  return legs.length ? legs[legs.length - 1] : null;
}

function _updateDestAlertsSection() {
  // Same renderer as the board's banner, so "put away" means the same thing
  // on both screens rather than two implementations drifting apart. Every
  // slot is filled: the panel keeps its own id, and the alight/arrived cards
  // carry a slot each, all showing the same far-end disruptions.
  const els = [
    document.getElementById('hn-dest-alerts'),
    ...document.querySelectorAll('.hn-dest-alerts-slot'),
  ].filter(Boolean);
  // THE FAR END'S OWN CONTEXT. This rendered with no ctx at all, so
  // splitSituations never ran and every message about the arrival stop —
  // including ones about lines you are not on — stood open as yours. The
  // rule has been there since v1.105.0; this screen simply never handed it
  // anything to judge by.
  const leg = _destCtxLeg();
  const ctx = {
    stopIds: [_arrBoardStopId].filter(Boolean),
    lineIds: [leg && leg.lineRef].filter(Boolean),
    journeyIds: [leg && leg.journeyId].filter(Boolean),
    otherWord: { one: 'melding om en annen linje', many: 'meldinger om andre linjer' },
  };
  els.forEach(el => renderAlertsInto(el, _destAlerts, _updateDestAlertsSection, ctx));
}

/**
 * How long it takes to change platform here, before any margin of yours.
 *
 * A floor, not a measurement. The arrival board asks for `quay{publicCode}`
 * only (queries.js), so there are no platform coordinates to measure between
 * — and a walk inside a station goes by stairs and tunnels, so a straight line
 * between two quays would not have been truer anyway.
 *
 * Same platform costs nothing: you are already standing on it.
 */
// PLATFORM_CHANGE_MINS bor i `bytte.js` fra v1.208.0; eksportert videre under.


/**
 * Minutes of slack between arriving and catching an onward departure.
 *
 * The list used to count from `Date.now()`, so it offered a departure leaving
 * «NÅ» to a reader still sitting on the train — reported from the screen at
 * Jernbanetorget. It is a departure board for someone already standing there,
 * shown to someone who is not.
 *
 * `extraMins` is the reader's own «ekstra tid» (t.walkBuf, 0/2/5/10 in
 * settings). It is the MARGIN, on top of the floor above — so choosing 0 still
 * does not promise a change of platform in no time at all.
 *
 * Negative means you cannot make it. Nothing is dropped for it; the row says
 * so instead, because you might choose to run and a line that vanishes without
 * trace is worse than one you can see you just missed.
 */
/* `transferMargin` bor i `bytte.js` fra v1.208.0, delt med avgangsdetaljene.
 * Eksportert videre her så underveis og testene leser den som før. */

/**
 * ONE VERDICT ABOUT THE CHANGE YOU ARE ABOUT TO MAKE.
 *
 * The screen gave two. The onward list went through `transferMargin` — the
 * platform floor, your own «ekstra tid», floored minutes — while the banner
 * eight hundred lines below computed `Math.round((depTs - arrTs) / 60000)` and
 * compared it against a bare `3`. So one transfer got two answers at once:
 *
 *   arriving 08:00, onward 08:02, different platform, «ekstra tid» 5 min
 *     the list    margin 2 − 3 − 5 = −6   ⇒  struck through, "you missed it"
 *     the banner  margin 2               ⇒  "3 venter · 2 min byttetid"
 *
 * Three separate disagreements in one expression: the floor was missing, the
 * reader's own setting was missing, and `round` against `floor` disagrees
 * about every half minute on top.
 *
 * WHETHER IT IS THE SAME PLATFORM CANNOT BE KNOWN HERE, and that is worth
 * saying rather than guessing. `trackGQL` asks each call for
 * `quay{latitude longitude stopPlace{…}}` and no `publicCode`, so the platform
 * a mid-journey leg ARRIVES on is not in the data at all — only the one it
 * departs from, via `saveJny`. So this assumes a platform change, which is the
 * conservative direction: it costs three minutes that may not be needed,
 * rather than promising a change that cannot be made. `arrRows` already
 * assumes exactly this whenever `arrQuay` is null.
 *
 * @param {object} curLeg  the leg being ridden
 * @param {object} nextLeg the leg after it
 * @param {number} extraMins the reader's «ekstra tid» (t.walkBuf)
 * @returns {{margin: number, rcls: string, kind: 'miss'|'tight'|null}|null}
 */
export function transferState(curLeg, nextLeg, extraMins) {
  if (!curLeg || !nextLeg || !curLeg.arrTime || !nextLeg.depTime) return null;
  // Du blir sittende: det er ikke et bytte du kan miste, og en margin om
  // det ville vært et svar på et spørsmål ingen stilte.
  if (curLeg.blisittende) return null;
  const arrTs = new Date(curLeg.arrTime.time).getTime();
  const depTs = new Date(nextLeg.depTime.time).getTime();
  if (!Number.isFinite(arrTs) || !Number.isFinite(depTs)) return null;

  // `gåEtter` er gangen etter denne etappen, satt av `legsFromTrip` fra
  // OTPs egne gangeetapper. Null når ingen gange står imellom.
  const margin = transferMargin(depTs, arrTs, false, extraMins, curLeg.gåEtter);
  // THE SAME BUCKETS THE LIST USES. The banner's own `<= 3` was a second,
  // unnamed copy of the platform floor's idea, applied to a different number —
  // so it could call a transfer comfortable while the row for the very same
  // departure was struck through.
  const rcls = reachCls(margin);
  const kind0 = rcls === 'missed' ? 'miss'
    : (rcls === 'r-now' || rcls === 'r-soon') ? 'tight'
    : null;
  /* GARANTERT: toget er lovet å vente. «Rekker ikke» om det er en løgn med
   * omvendt fortegn — den sender deg til et annet tog du ikke trengte. Bare
   * når marginen ellers ville vært et problem; et komfortabelt bytte
   * trenger ingen garanti. */
  const kind = curLeg.garantert && kind0 ? 'garantert' : kind0;
  return { margin, rcls, kind };
}

/**
 * The banner for that verdict, and the reading of the reader's own setting.
 *
 * THE SEAM, pulled out for the same reason `arrRows` was: the wiring is what
 * goes wrong, not the arithmetic. `transferState` is pure and was fully
 * tested, and two mutants still survived — one that stopped passing
 * `loadWalkBuffer()` and one that stopped printing the margin — because
 * nothing bound the renderer to the rule. track.js has written that lesson
 * down once already, about a renderer that fed `Date.now()` where an arrival
 * time belonged.
 *
 * @returns {string} the banner's HTML, or '' when there is nothing to warn about
 */
export function connAlertHtml(legs, i, extraMins) {
  const nextLeg = legs && legs[i + 1];
  if (!nextLeg) return '';
  // The reader's own setting is the DEFAULT, not something the caller has to
  // remember — forgetting it is exactly the mutant that survived a fully
  // tested pure function. A test binds the default to loadWalkBuffer() rather
  // than to a literal, so dropping the read cannot pass.
  const extra = extraMins == null ? loadWalkBuffer() : extraMins;
  const tx = transferState(legs[i], nextLeg, extra);
  if (!tx || !tx.kind) return '';
  // Egen klasse, ikke `-risk`: et garantert bytte er ikke en risiko, og å
  // farge det som en ville vært å advare om noe som er lovet å gå bra.
  if (tx.kind === 'garantert') {
    return '<div class="conn-alert conn-alert-garantert">'
      + esc(nextLeg.lineCode) + ' venter på deg · garantert overgang'
      + (nextLeg.quay ? ' · Spor ' + esc(nextLeg.quay) : '')
      + '</div>';
  }
  if (tx.kind === 'miss') {
    return '<div class="conn-alert conn-alert-miss">'
      + 'Neste ' + esc(nextLeg.lineCode) + ' går fra ' + esc(displayStn(nextLeg.fromStation))
      + (nextLeg.depTime ? ' · avg ' + esc(nextLeg.depTime.clk) : '')
      + '</div>';
  }
  // The margin SHOWN is the one the verdict was made on. It used to be a
  // different number from the one the decision used, so the banner could say
  // «2 min byttetid» about a change it had judged comfortable.
  return '<div class="conn-alert conn-alert-risk">'
    + esc(nextLeg.lineCode) + ' venter'
    + (tx.margin > 0 ? ' · ' + varighetTekst(tx.margin) + ' byttetid' : '')
    + (nextLeg.quay ? ' · Spor ' + esc(nextLeg.quay) : '')
    + '</div>';
}

/** How many onward departures are offered. */
export const ARR_BOARD_ROWS = 8;
/**
 * How many departures you have just missed are worth keeping.
 *
 * Seeing the one or two that went is context — it says the next one is five
 * minutes behind it. Seeing eight is noise, and worse: the list is capped at
 * eight, so a stop where the next eight all leave before you arrive would show
 * eight grey rows and NOTHING you could catch. Measured on the reported
 * screen, arriving in six minutes at Jernbanetorget: eight of ten rows dimmed,
 * and both catchable ones cut off below the fold.
 *
 * That is the difference between marking a list and curating one.
 */
export const ARR_BOARD_MISSED = 2;

/**
 * The onward rows, decided rather than drawn.
 *
 * Pulled out because the WIRING is what the report was about, not the
 * arithmetic. `transferMargin` was pure and testable on its own, and a
 * renderer that fed it `Date.now()` instead of the arrival time passed every
 * one of those tests — a mutant proved it. This is the seam where the basis
 * itself is checked.
 *
 * @param {Array} board fetchArrBoard rows
 * @param {number} arrivalTs when the reader gets there
 * @param {number} extraMins the reader's «ekstra tid»
 * @param {string|null} arrQuay the platform they arrive on
 */
export function arrRows(board, arrivalTs, extraMins, arrQuay) {
  const rows = (board || [])
    // Filtered BEFORE the cap. It used to cut to eight and then drop the far
    // ones, so a couple of departures an hour out could leave the list short —
    // or empty — while nearer ones waited behind them.
    .filter(c => Math.floor((c.depTs - arrivalTs) / 60000) <= ARR_BOARD_HORIZON_MINS)
    .map(c => {
      const sameQuay = !!(arrQuay && c.quay && String(c.quay) === String(arrQuay));
      const margin = transferMargin(c.depTs, arrivalTs, sameQuay, extraMins);
      return {
        c,
        mins: Math.floor((c.depTs - arrivalTs) / 60000),
        margin,
        sameQuay,
        rcls: reachCls(margin),
      };
    });

  // Keep the LAST few you missed — the ones nearest to catchable — and fill
  // the rest with departures you can make. Order is untouched: the kept
  // missed ones still sit above the ones that follow them.
  const missed = rows.filter(r => r.rcls === 'missed');
  const keep = new Set(missed.slice(-ARR_BOARD_MISSED));
  return rows
    .filter(r => r.rcls !== 'missed' || keep.has(r))
    .slice(0, ARR_BOARD_ROWS);
}

/**
 * Test seam: the onward list reads module state, and the ONE line that
 * chooses what to measure against is the thing the report was about. Two
 * mutants — Date.now() instead of the arrival, and dropping the arrival
 * platform — survived every test of the pure functions below it.
 */
export function _setArrBoard(rows) { _arrBoard = rows; }

export function _renderArrBoardHtml() {
  /* Samme dom her. Den tomme `catch`-en på stopp-oppslaget lot også DENNE
   * stå og laste i evig tid, og det er samme feil som de to andre. */
  const sA = seksjon('avganger', {
    spurt: _arrBoard !== null,
    feil: !!(_arrBoard && _arrBoard._err),
    data: Array.isArray(_arrBoard) ? _arrBoard : null,
  });
  // «Fjern overgangen» står også mens tavla henter eller er tom (v1.218.120).
  if (sA.label) return '<div class="hn-' + sA.kind + '">' + esc(sA.label) + '</div>' + _fjernOvergangHtml();
  if (!_arrBoard.length) return '<div class="hn-loading">ingen avganger</div>' + _fjernOvergangHtml();
  // WHEN YOU GET THERE, not now. _arrivalDate is kept live by every fetchTrack
  // poll and already feeds the weather and the places on this same screen.
  return arrRows(_arrBoard, _arrivalDate().getTime(), loadWalkBuffer(),
    (state.jny && state.jny.arrQuay) || null).map(({ c, mins, rcls }) => {
    const lc = (c.ln && c.ln.publicCode) || '?';
    const minsHtml = mins <= 0 ? 'NÅ' : mins + '<span>min</span>';
    // TRYKK FOR Å LEGGE TIL EN OVERGANG (v1.218.120). Innstilt: ikke trykkbar.
    const kan = !c.cancelled && !!c.journeyId;
    const åpen = kan && _arrÅpen === c.journeyId;
    return '<div class="hn-arr-row ' + rcls + (c.cancelled ? ' cancelled' : '') + (kan ? ' hn-arr-trykk' : '') + '"'
      + (kan ? ' role="button" tabindex="0" data-jid="' + esc(c.journeyId) + '" aria-expanded="' + åpen + '"'
        + ' aria-label="' + esc(lc + ' mot ' + c.dest + ' — legg til som overgang') + '"' : '') + '>'
      + '<div class="hn-arr-mins">' + minsHtml + '</div>'
      + '<div class="hn-arr-mid">'
      + linjemerke({ kode: lc, farge: c.ln && c.ln.presentation && c.ln.presentation.colour, tekst: c.ln && c.ln.presentation && c.ln.presentation.textColour, linjeId: c.ln && c.ln.id, modus: c.ln && c.ln.transportMode })
      + '<span class="hn-arr-dest">' + esc(c.dest) + '</span>'
      + (c.cancelled ? '<span class="dep-cancelled">innstilt</span>' : '')
      // Said, not hidden: you can choose to run.
      + (rcls === 'missed' && !c.cancelled
        ? '<span class="hn-arr-late">går før du er framme</span>' : '')
      + '</div>'
      + (c.quay && c.quay !== '?' ? '<div class="hn-arr-spor">spor ' + c.quay + '</div>' : '<div></div>')
      + '</div>'
      + (åpen ? _overgangStoppHtml(c.journeyId) : '');
  }).join('') + _fjernOvergangHtml();
}

/* ── OVERGANG LAGT TIL UNDERVEIS (v1.218.120) ─────────────────────────── */
let _arrÅpen = null;            // turen som er foldet ut
const _arrMeta = new Map();     // journeyId → meta | 'henter' | 'feil'
export const OVERGANG_STOPP_VIS = 8;
let _overgangAlle = false;

/** Hvor ankomststoppet ditt står i turens stoppliste. Ren. */
export function overgangFra(calls, ankomstNavn) {
  const k = normStn(ankomstNavn || '');
  return (calls || []).findIndex(c => normStn(c.name || '') === k);
}

function _overgangStoppHtml(jid) {
  const m = _arrMeta.get(jid);
  if (m === undefined || m === 'henter') return '<div class="hn-overgang">henter stopp …</div>';
  if (m === 'feil' || !m) return '<div class="hn-overgang">fikk ikke stoppene</div>';
  const fra = overgangFra(m.calls, state.jny && state.jny.dest);
  if (fra < 0) return '<div class="hn-overgang">fant ikke ' + esc((state.jny && state.jny.dest) || 'stoppet') + ' på denne turen</div>';
  const videre = m.calls.map((c, i) => ({ c, i })).slice(fra + 1);
  const vis = _overgangAlle ? videre : videre.slice(0, OVERGANG_STOPP_VIS);
  return '<div class="hn-overgang"><div class="hn-section-label">gå av ved …</div>'
    + vis.map(({ c, i }) => '<button type="button" class="hn-overgang-stopp" data-jid="' + esc(jid) + '" data-fra="' + fra + '" data-til="' + i + '">'
      + '<span>' + esc(c.name) + '</span><span>' + (c.expected || c.aimed ? clk(c.expected || c.aimed) : '') + '</span></button>').join('')
    + (videre.length > vis.length ? '<button type="button" class="hn-overgang-flere">flere stopp · ' + (videre.length - vis.length) + '</button>' : '')
    + '</div>';
}
function _fjernOvergangHtml() {
  const legs = (state.jny && state.jny.legs) || [];
  const siste = legs[legs.length - 1];
  return siste && siste._forrige
    ? '<button type="button" class="hn-overgang-fjern">fjern overgangen til ' + esc(siste.toStation) + '</button>' : '';
}
function _bindArrBoard(el) {
  if (!el || el._bundet) return;
  el._bundet = true;
  const åpne = jid => {
    _arrÅpen = _arrÅpen === jid ? null : jid;
    _overgangAlle = false;
    if (_arrÅpen && !_arrMeta.has(jid)) {
      _arrMeta.set(jid, 'henter');
      fetchJourneyMeta(jid).then(m => { _arrMeta.set(jid, m || 'feil'); _updateArrBoardSection(); },
        () => { _arrMeta.set(jid, 'feil'); _updateArrBoardSection(); });
    }
    _updateArrBoardSection();
  };
  el.addEventListener('click', e => {
    const stopp = e.target.closest('.hn-overgang-stopp');
    if (stopp) {
      const m = _arrMeta.get(stopp.dataset.jid);
      if (m && m.calls && leggTilOvergang(state.jny, m, Number(stopp.dataset.fra), Number(stopp.dataset.til))) {
        _arrÅpen = null; saveJny(); renderTrack(); byttAnkomsttavle();
      }
      return;
    }
    if (e.target.closest('.hn-overgang-flere')) { _overgangAlle = true; _updateArrBoardSection(); return; }
    if (e.target.closest('.hn-overgang-fjern')) {
      if (fjernOvergang(state.jny)) { saveJny(); renderTrack(); byttAnkomsttavle(); }
      return;
    }
    const rad = e.target.closest('.hn-arr-trykk');
    if (rad) åpne(rad.dataset.jid);
  });
  el.addEventListener('keydown', e => {
    const rad = e.target.closest && e.target.closest('.hn-arr-trykk');
    if (rad && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); åpne(rad.dataset.jid); }
  });
}

function _updateArrBoardSection() {
  const el = document.getElementById('hn-arr-board');
  if (el) el.innerHTML = _renderArrBoardHtml();
}

function _addArrBoardSection(arrStation) {
  if (document.getElementById('hn-arr-board')) return;
  const nb = document.getElementById('t-new-btn');
  if (!nb || !nb.parentNode) return;
  const div = document.createElement('div');
  div.className = 'hn-section';
  div.innerHTML = '<div class="hn-section-label">videre med kollektivt</div>'
    + '<div id="hn-arr-board">' + _renderArrBoardHtml() + '</div>';
  nb.parentNode.insertBefore(div, nb);
  _bindArrBoard(document.getElementById('hn-arr-board'));
}

function _updateUserMarker() {
  if (!_arrMap || !hvorErDu().gps) return;
  if (_userMarker) {
    _userMarker.setLatLng([hvorErDu().gps.lat, hvorErDu().gps.lon]);
  } else {
    // --map-you, the one colour reserved for «you». It used to be #60a5fa —
    // the SAME blue as the destination pin two functions below, and as Tier's
    // vendor colour — so the dot that means «you are here» was indistinguish-
    // able from the dot that means «that is where you are going». The token
    // exists precisely so this cannot happen; the board map already uses it.
    _userMarker = userDot(_arrMap, hvorErDu().gps);
  }
}

function _initArrMap(arrLL) {
  const el = document.getElementById('hn-map');
  if (!el || !arrLL) return;
  if (_arrMap) return; // already initialized — use _addBikeMarkers to update
  _arrLL = arrLL;
  _arrUserMoved = false;
  _arrMap = createMap(el, { expandable: true });
  // LAPPENES PLASS (v1.218.237, kartregler §10): samme rydding som de andre kartene.
  festLappRydding(_arrMap);
  _arrMap.on('dragstart', () => { _arrUserMoved = true; });
  // A FIFTH copy lived at the bottom of this function — the only one that
  // updated `title`, and the reason the others were found to be missing it.
  // Its button is built in markup this file writes, not in index.html, which
  // is why a grep of index.html made it look as though it had none.
  bindMapExpand(_arrMap, el, document.getElementById('hn-map-expand'));
  // Arrival station marker — last transit leg's line badge
  const jLegs = state.jny && state.jny.legs;
  const jLast = jLegs && jLegs[jLegs.length - 1];
  const arrCode = (jLast && jLast.lineCode) || '?';
  const arrBg   = (jLast && jLast.lineBg)   || '#7c2d12';
  const arrMode = (jLast && jLast.mode)      || 'metro';
  L.marker([arrLL.lat, arrLL.lon], { icon: _makeTransitStopIcon(arrCode, arrBg, arrMode, jLast && jLast.lineRef) }).addTo(_arrMap);
  _fitArrMap(arrLL);

}

/**
 * What the arrival map should frame.
 *
 * It framed YOU as well, always — and four minutes before Jernbanetorget you
 * are still eight kilometres east, so the map spanned 6.9 km and the place you
 * were arriving at was a clump against one edge. Measured on the reported
 * screen.
 *
 * The comment that added it was right about its own case: once you are there,
 * «du er her» must not sit off the map. That is true when you ARE there, and
 * only then. So your position joins the frame when it is at the arrival — and
 * while you are still riding, the map is about where you are going.
 */
export function arrMapPoints(arrLL, walkDestLL, homeLL) {
  if (!arrLL) return [];
  const pts = [[arrLL.lat, arrLL.lon]];
  // The onward walk you set yourself is always part of the picture: you asked
  // for it, and it is the one thing on this screen that is not near the stop.
  if (walkDestLL) pts.push([walkDestLL.lat, walkDestLL.lon]);
  if (homeLL && atPlace(homeLL, arrLL)) pts.push([homeLL.lat, homeLL.lon]);
  return pts;
}

/**
 * The onward destination to start from, or nothing.
 *
 * The panel prefilled this from the journey's destination whenever that
 * destination had coordinates. Right for a venue the vehicle does not reach —
 * «Aker brygge» — where the last stretch really is on foot. Wrong when the
 * destination IS the arrival stop, which is the ordinary case: the field then
 * held the name of the place you were standing, and the ranked answer beneath
 * it offered to walk you zero metres and to unlock a city bike for it.
 *
 * Nothing to walk to is not a small walk. It is no walk, and the section can
 * ask its question instead of answering it.
 */
export function onwardPrefill(dest, arrLL, arrName) {
  if (!dest || !Number.isFinite(dest.lat) || !Number.isFinite(dest.lon)) return null;
  // BY NAME FIRST, and that is not belt-and-braces. The coordinates come from
  // `leg.stops`, which only exist once fetchTrack has answered — and the panel
  // renders before that. Measured: with the distance test alone the field was
  // still prefilled with «Jernbanetorget», because on the render that set it
  // there was nothing to compare against. The name is in hand from the moment
  // the journey is stored.
  if (arrName && dest.label && stopKey(dest.label) === stopKey(arrName)) return null;
  if (arrLL && atPlace(dest, arrLL)) return null;
  return dest;
}

function _fitArrMap(arrLL) {
  if (!_arrMap || _arrUserMoved) return;
  const pts = arrMapPoints(arrLL, _walkDestLL, hvorErDu().gps);
  if (!pts.length) return;
  // 15, as it was. One point is «here is the place you are arriving», and at
  // 16 you see the platform and nothing around it — the question this screen
  // answers is which neighbourhood you are stepping into. Changing it to 16
  // was an unexplained number, which is the thing this session keeps removing.
  if (pts.length === 1) { ramme(_arrMap, pts, ZOOM.NÆRHET, { ettPunkt: ZOOM.REISE }); return; }
  // Padding by the shared rule rather than a number chosen for another map.
  const el = document.getElementById('hn-map');
  const pad = fitPadding(el ? el.clientHeight : 0);
  ramme(_arrMap, pts, ZOOM.NÆRHET, { pad });
}

function _drawMobilityMarkers(ranked) {
  if (!_arrMap || !_bikeLayer) return;
  _bikeLayer.clearLayers();
  _mobMarkers = {};
  const list = ranked || [];

  if (_cachedBikes) {
    _cachedBikes.forEach(s => {
      const count = s.bikes + (s.ebikes || 0);
      // A station is one place, so its own coordinate identifies it.
      const idx = list.findIndex(o => o.lat === s.lat && o.lon === s.lon);
      const rankBadge = idx >= 0 ? '<span class="mob-marker-rank">' + (idx + 1) + '</span>' : '';
      const picked = idx >= 0 && idx === _mobPicked;
      const icon = L.divIcon({
        className: '',
        html: '<div class="hn-map-bike' + (count === 0 ? ' empty' : '')
          + (picked ? ' picked' : '') + '">' + rankBadge + count + '</div>',
        iconAnchor: [14, 14],
      });
      const mk = L.marker([s.lat, s.lon], { icon })
        .bindTooltip(s.name + ' \u00b7 ' + count + ' sykler \u00b7 ' + s.dist + ' m',
          { direction: 'top', offset: [0, -20], className: 'map-label' })
        .addTo(_bikeLayer);
      if (idx >= 0) _mobMarkers[idx] = mk;
    });
  }
  if (_cachedScooters) {
    const groups = clusterByDistance(_cachedScooters, MOBILITY_CLUSTER_M, v => v.operator);
    // MEMBERSHIP, not coordinates. The badge used to be looked up by the raw
    // vehicle's lat/lon, which stopped matching the moment the marker moved to
    // the group's centroid — so a ranked scooter that was not first in its
    // group lost its number entirely. Shipped that way in v1.99.0.
    const rankOfGroup = new Map();
    list.forEach((o, idx) => {
      const gi = clusterIndexOf(groups, o);
      if (gi >= 0 && !rankOfGroup.has(gi)) rankOfGroup.set(gi, idx);
    });
    groups.forEach((group, gi) => {
      const g = mobilityCluster(group);
      const idx = rankOfGroup.has(gi) ? rankOfGroup.get(gi) : -1;
      const rankBadge = idx >= 0 ? '<span class="mob-marker-rank">' + (idx + 1) + '</span>' : '';
      const picked = idx >= 0 && idx === _mobPicked;
      const label = esc(String(g.operator).toUpperCase().slice(0, 4))
        + (g.count > 1 ? '<span class="mob-marker-n">\u00d7' + g.count + '</span>' : '');
      const icon = L.divIcon({
        className: '',
        html: '<div class="hn-map-scooter' + (picked ? ' picked' : '')
          + '" style="border-color:' + vendorColour(g.operator) + ';color:'
          + vendorColour(g.operator) + '">' + rankBadge + label + '</div>',
        iconAnchor: [22, 14],
      });
      const mk = L.marker([g.lat, g.lon], { icon })
        .bindTooltip(g.tooltip, { direction: 'top', offset: [0, -20], className: 'map-label' })
        .addTo(_bikeLayer);
      if (idx >= 0) _mobMarkers[idx] = mk;
    });
  }
  // «Gå» has no vehicle: its marker is the destination, which is already on
  // the map. Point the row at it so every row answers the same question.
  const walkIdx = list.findIndex(o => o.type === 'walk');
  if (walkIdx >= 0 && _arrWalkMarker) _mobMarkers[walkIdx] = _arrWalkMarker;
}

function _addBikeMarkers(arrLL) {
  /* VAKTEN SOM SØSKENET HAR HATT HELE TIDEN.
   *
   * `_addPlacesMarkers` begynner med `if (!_arrMap) return;` — denne gjorde
   * ikke det, og `L.layerGroup().addTo(null)` kaster. Ankomstkartet bygges
   * først når du er NÆR framme (v1.156.0, `_maybeInitArrMap`), så går du på
   * toget med mer enn fem minutter igjen — det vanlige tilfellet — er det
   * null. Kastet drepte kjeden det sto i, og vær og steder ble aldri spurt.
   *
   * MEN HENTINGEN SKAL SKJE UANSETT. Mobilitetslista under panelet leses
   * uten kart; det er bare LAGET som må vente på et kart å ligge på. Å
   * hoppe over hele funksjonen ville rettet feilen ved å kaste en evne. */
  if (_arrMap) {
    if (!_bikeLayer) { _bikeLayer = L.layerGroup().addTo(_arrMap); } else { _bikeLayer.clearLayers(); }
  }

  fetchBysykkel(arrLL.lat, arrLL.lon).then(stations => {
    _cachedBikes = stations;
    _updateMobilitySection();
  }).catch(() => {});

  fetchScooters(arrLL.lat, arrLL.lon).then(scooters => {
    _cachedScooters = scooters;
    _updateMobilitySection();
  }).catch(() => {});
}

function _updateArrMapWalkPin(arrLL) {
  if (!_arrMap || !_walkDestLL) return;
  if (_arrWalkMarker) _arrWalkMarker.remove();
  if (_arrRouteLine) { _arrRouteLine.remove(); _arrRouteLine = null; }
  _arrWalkMarker = L.circleMarker([_walkDestLL.lat, _walkDestLL.lon], { radius: 7, color: tokens().mapInk, fillColor: tokens().accent, fillOpacity: 0.9, weight: 2 }).addTo(_arrMap);
  if (arrLL) _fitArrMap(arrLL);
  // Fetch routed walking path from arrival station to typed destination
  fetchWalkRoute(arrLL, _walkDestLL).then(pts => {
    if (!_arrMap || !pts) return;
    if (_arrRouteLine) _arrRouteLine.remove();
    _arrRouteLine = drawWalk(_arrMap, pts);
    if (!_arrUserMoved) ramme(_arrMap, pts, ZOOM.NÆRHET);
  }).catch(() => {});
}

/* Ordene bor i bladmodulen `api/posSource.js` nå, fordi avgangsdetaljer ble
 * den andre leseren. Re-navngitt her under navnene denne fila alt kjenner —
 * samme grep `trainPosition.js` gjør med `SRC_LABEL`. */
const _VEHICLE_NOUN = VEHICLE_NOUN;
const _VEHICLE_WORD = VEHICLE_WORD;
const _MODE_PIN = MODE_PIN;

function _makeTransitStopIcon(code, bg, mode, linjeId) {
  // Anything unrecognised used to be labelled T-BANE, so a ferry pin said
  // metro. One table, and an unknown mode says nothing rather than a lie.
  const modeLabel = _MODE_PIN[mode] || '';
  const html = '<div style="text-align:center;line-height:1;white-space:nowrap;transform:translate(-50%,-50%)">'
    + linjemerke({ kode: code, farge: bg, linjeId, modus: mode, stil: 'font-size:13px;padding:4px 9px' })
    + '<div style="font-size:8px;color:#444;font-family:JetBrains Mono,monospace;letter-spacing:.08em;margin-top:3px">' + modeLabel + '</div>'
    + '</div>';
  return L.divIcon({ className: '', html, iconSize: [0, 0], iconAnchor: [0, 0] });
}

const normStn = stopKey;   // was a private copy of the same rule
/**
 * A stop name to PRINT. normStn beside it is a MATCHER — it is stopKey, so it
 * lowercases — and six places on this screen printed its output, which is why
 * the connection banner read «går fra hellerud». A name for comparing and a
 * name for reading are two jobs; this one keeps the capitals.
 */
const displayStn = visStopp;   // én definisjon, i stopId.js (v1.208.0)

function renderStopRow(r, isNext, hvor) {
  // «bytt» til en som skal bli sittende er et råd om å reise seg — sett i
  // nettleserprøven, der stopplista sa BYTT under «Bli sittende».
  const tag = r.sitt ? '<span class="stop-tag">linjeskifte</span>'
    : r.isTransfer ? '<span class="stop-tag bytt-tag">bytt</span>'
    : r.isDest ? '<span class="stop-tag">stå av</span>'
    : isNext ? '<span class="stop-tag">neste</span>' : '';
  const cls = r.isTransfer ? ' transfer' : r.isDest ? ' dest' : isNext ? ' next' : '';
  // VIS DET DU ALLEREDE VET. Avstanden er regnet ut for å avgjøre hvilken rad
  // som er neste; da skal den stå på skjermen og ikke bare i regnestykket.
  // Ikke når du STÅR der: «0 m» ved siden av «du er ved stoppet» er to
  // setninger om det samme, og den ene er et tall uten innhold.
  // 'gps', IKKE 'posisjon'. Kildene fikk navnene `gps`/`rutetid` i v1.154.0 —
  // de samme SRC_LABEL bruker — men denne sammenlikningen ble stående på det
  // gamle navnet. Avstanden har derfor ALDRI blitt vist, og prøven meldte
  // «avstand: (ingen)» som jeg forklarte bort som «undertrykt fordi du står
  // ved stoppet». Plausibelt, og galt.
  const nær = isNext && hvor && hvor.source === 'gps'
      && hvor.approaching !== 'staar' && hvor.distM != null
    ? '<span class="stop-near">' + (hvor.distM < 1000
        ? hvor.distM + ' m'
        : (hvor.distM / 1000).toFixed(1) + ' km') + '</span>'
    : '';
  return '<div class="stop' + cls + '">'
    + '<div class="stop-dot"></div>'
    + '<div class="stop-name">' + tag + r.nm + nær + '</div>'
    + '<div class="stop-clock">' + (r.arrT ? clk(r.arrT) : '—') + '</div>'
    + '<div class="stop-rel">' + r.relTxt + '</div>'
    + '</div>';
}

// DOM-safe walk result — avoids innerHTML XSS from external label strings
function _applyWalkResult() {
  const res = document.getElementById('t-walk-result');
  if (!res) return;
  while (res.firstChild) res.removeChild(res.firstChild);
  if (!_walkDestLL) return;
  // Without a position nothing can be ranked, and the ranking below renders
  // empty — so say nothing rather than "? min".
  const pos = _arrLL || hvorErDu().gps || hvorErDu().valgt;
  if (!pos) return;
  // Update map walk-destination pin and mobility rankings after dest changes
  _resolveArrivalLL().then(arrLL => _updateArrMapWalkPin(arrLL));
  _updateMobilitySection();
}

function _onWalkInput() {
  const q = (document.getElementById('t-walk-dest') || {}).value.trim();
  const sugg = document.getElementById('t-walk-sugg');
  if (!sugg) return;
  clearTimeout(_walkTimer);
  if (_walkAbort) { _walkAbort.abort(); _walkAbort = null; }
  if (q.length < 2) { sugg.hidden = true; sugg.innerHTML = ''; return; }
  _walkTimer = setTimeout(() => {
    const thisAbort = new AbortController();
    _walkAbort = thisAbort;
    geocodePlace(q).then(results => {
      if (thisAbort.signal.aborted) return;
      sugg.innerHTML = '';
      if (!results.length) { sugg.hidden = true; return; }
      results.slice(0, 5).forEach(r => {
        sugg.appendChild(makeSuggBtn(r.label, r.category || [], () => {
          _walkDestLL = { lat: r.lat, lon: r.lon, label: r.label };
          saveRecentDest(_walkDestLL);
          const inp = document.getElementById('t-walk-dest');
          if (inp) inp.value = r.label;
          sugg.hidden = true;
          sugg.innerHTML = '';
          _applyWalkResult();
        }));
      });
      sugg.hidden = false;
    }).catch(() => {});
  }, 250);
}

// Resolve arrival coordinates: use stored coords from settings if available, else geocode the
// destination name, else fall back to homeLL. Needed because homeLL holds the origin GPS position,
// not the destination.
function _resolveArrivalLL() {
  const dir = config.dirs[state.dIdx];
  if (dir._toLat && dir._toLon) return Promise.resolve({ lat: dir._toLat, lon: dir._toLon });
  if (state.jny && state.jny._toLat && state.jny._toLon) {
    return Promise.resolve({ lat: state.jny._toLat, lon: state.jny._toLon });
  }
  if (dir.to) {
    return geocodePlace(dir.to)
      .then(r => r[0] ? { lat: r[0].lat, lon: r[0].lon } : (hvorErDu().gps || null))
      .catch(() => hvorErDu().gps || null);
  }
  return Promise.resolve(hvorErDu().gps || null);
}

// The moment the user actually arrives — the correct basis for "will it still
// be open?" and for the arrival forecast. Falls back to now when unknown.
function _arrivalDate() {
  const arr = state.jny && state.jny.arrival;
  const t = arr && arr.time;
  const d = t ? new Date(t) : null;
  return d && !isNaN(d.getTime()) ? d : new Date();
}

function _placesSectionHtml() {
  /* «FEILET» OG «TOMT» ER IKKE SAMME SETNING, og før delte de ikke bare
   * ord — de delte klasse med «laster», så alle tre så like ut. */
  const sP = seksjon('steder', {
    spurt: _nearbyPlaces !== null,
    feil: !!(_nearbyPlaces && _nearbyPlaces._err),
    data: Array.isArray(_nearbyPlaces) ? _nearbyPlaces : null,
  });
  if (sP.label) return '<div class="hn-' + sP.kind + '">' + esc(sP.label) + '</div>';
  const at = _arrivalDate();
  return _nearbyPlaces.map((p, i) => {
    // Re-evaluate against arrival, not the cached departure-time result.
    const h = p.rawHours ? parseOpeningHours(p.rawHours, at) : p.hours;
    const hoursHtml = h
      ? '<span class="hn-place-hours' + (h.isOpen ? ' open' : ' closed') + '">' + esc(h.label) + '</span>'
      : '';
    // TRINN 3 (v1.218.719): trykk åpner samme lille ark som i Reisekort og avgangsdetaljene («Ved målet»).
    return '<div class="hn-place-row" role="button" tabindex="0" data-ved-sted="' + i + '">'
      + '<span class="hn-place-emoji">' + p.emoji + '</span>'
      + '<span class="hn-place-main">'
      + '<span class="hn-place-name">' + esc(p.name) + '</span>'
      + venueDetailHtml(p)
      + '</span>'
      + hoursHtml
      + '<span class="hn-place-dist">' + (p.dist < 1000 ? p.dist + ' m' : (p.dist / 1000).toFixed(1) + ' km') + '</span>'
      + '</div>';
  }).join('');
}

function _catPillsHtml(activeCatIdx) {
  return '<div class="hn-place-cats">'
    + PLACE_CATS.map((c, i) =>
        '<button class="hn-place-cat' + (i === activeCatIdx ? ' active' : '') + '"'
        + ' onclick="window._switchPlacesCat(' + i + ')">'
        + c.emoji + ' ' + c.label + '</button>'
      ).join('')
    + '</div>';
}

function _addPlacesMarkers(places) {
  if (!_arrMap) return;
  if (_placesLayer) { tømLag(_placesLayer); } else { _placesLayer = L.layerGroup().addTo(_arrMap); }
  if (!places || !places.length) return;
  places.forEach(p => {
    const icon = L.divIcon({
      className: '',
      html: '<div class="hn-map-place">' + p.emoji + '</div>',
      iconAnchor: [14, 14],
    });
    L.marker([p.lat, p.lon], { icon })
      .bindTooltip(p.name + ' · ' + (p.dist < 1000 ? p.dist + ' m' : (p.dist / 1000).toFixed(1) + ' km'),
        { direction: 'top', offset: [0, -20], className: 'map-label' })
      .addTo(_placesLayer);
  });
}

function _updatePlacesSection() {
  const el = document.getElementById('hn-places-content');
  if (el) el.innerHTML = _placesSectionHtml();
  _addPlacesMarkers(_nearbyPlaces);
}

function _weatherSectionHtml() {
  const sV = seksjon('vær', {
    spurt: _arrWeather !== null,
    feil: !!(_arrWeather && _arrWeather._err),
    data: _arrWeather && !_arrWeather._err ? _arrWeather : null,
  });
  if (sV.label) return '<div class="hn-' + sV.kind + '">' + esc(sV.label) + '</div>';
  const w = _arrWeather;
  const arrIso = state.jny && state.jny.arrival && state.jny.arrival.time;
  // No clothing advice here: the strip at the top of the tracking screen already carries it. Én definisjon med Reisekort («Ved målet»): ui/værLinje.js (v1.218.713).
  return '<div class="hn-weather-main">' + esc(værLinjeTekst(w, arrIso)) + '</div>';
}

// «Ved målet» i Underveis (v1.218.719): radene åpner samme ark som de andre to fasene. Slår opp i det som vises nå.
if (typeof document !== 'undefined') {
  const _åpneVedRad = e => {
    const rad = e.target && e.target.closest && e.target.closest('#hn-places-content [data-ved-sted]');
    if (!rad || !Array.isArray(_nearbyPlaces)) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    const pl = _nearbyPlaces[Number(rad.dataset.vedSted)]; if (!pl) return;
    e.preventDefault();
    åpneStedArk(document, { ...pl, gruppe: gruppeAv(pl.amenity) }, (state.jny && state.jny.dest) || 'målet', rad);
  };
  document.addEventListener('click', _åpneVedRad); document.addEventListener('keydown', _åpneVedRad);
}
// Called when user taps a category pill
window._switchPlacesCat = (catIdx) => {
  _placesCat = PLACE_CATS[catIdx];
  // Update pill highlights
  document.querySelectorAll('.hn-place-cat').forEach((b, i) => b.classList.toggle('active', i === catIdx));
  // Update section label
  const lbl = document.getElementById('hn-places-label');
  if (lbl) lbl.textContent = _placesCat.emoji + ' ' + _placesCat.label;
  // Re-fetch (cache handles deduplication)
  if (!_placesLL) return;
  _nearbyPlaces = null;
  const el = document.getElementById('hn-places-content');
  if (el) el.innerHTML = '<div class="hn-loading">laster steder…</div>';
  fetchNearbyPlaces(_placesLL.lat, _placesLL.lon, _placesCat.amenities)
    .then(p => { _nearbyPlaces = p; _updatePlacesSection(); })
    .catch(() => {});
};

function _trackWeatherHtml() {
  if (!_arrWeather || _arrWeather._err) return '';
  const w = _arrWeather;
  const nowParts = [w.icon + ' ' + w.temp + '°'];
  if (w.feels != null && Math.abs(w.feels - w.temp) >= 2) nowParts.push('føles som ' + w.feels + '°');
  if (w.wind >= 12) nowParts.push(w.wind + ' m/s');
  if (w.precip >= 0.3) nowParts.push(w.precip.toFixed(1) + ' mm');
  let html = '<span class="t-wx-now">' + nowParts.join(' · ') + '</span>';

  const arr = state.jny && state.jny.arrival;
  if (arr && w.forecast) {
    const arrTs = new Date(arr.time).getTime();
    if (arrTs > Date.now() + config.arrivalForecastMinMs) {
      const fc = forecastAt(w.forecast, arr.time);
      if (fc) {
        const fcAdv = weatherAdvice(fc.temp, fc.precip, fc.wind,
          { feels: fc.feels, precipProb: fc.precipProb });
        const fcParts = [fc.icon + ' ' + fc.temp + '°'];
        if (fc.feels != null && Math.abs(fc.feels - fc.temp) >= 2) fcParts.push('føles som ' + fc.feels + '°');
        if (fc.wind >= 12) fcParts.push(fc.wind + ' m/s');
        if (fc.precipProb != null && fc.precipProb >= 20) fcParts.push(fc.precipProb + '% regn');
        else if (fc.precip >= 0.3) fcParts.push(fc.precip.toFixed(1) + ' mm');
        html += '<span class="t-wx-arr"> → ank. ' + fcParts.join(' · ') + '</span>';
        if (fcAdv && fcAdv !== w.advice) {
          html += '<span class="t-wx-adv">' + fcAdv + '</span>';
        }
      }
    }
  }

  if (w.advice) html += '<span class="t-wx-adv">' + w.advice + '</span>';

  // FOLDET (v1.218.413): underveis er været ikke avgjørende. Oppsummeringen sier temperaturen; resten åpnes og huskes (ui/fold.js).
  return '<details class="t-wx-fold"' + foldAttr('vaer') + '><summary class="t-wx-sum">' + w.icon + ' ' + w.temp + '° <small>vær</small></summary><div class="t-weather-strip">' + html + '</div></details>';
}

function _updateWeatherSection() {
  const el = document.getElementById('hn-weather-content');
  if (el) el.innerHTML = _weatherSectionHtml();
  const tw = document.getElementById('t-weather');
  if (tw) tw.innerHTML = _trackWeatherHtml();
}

// Ride speeds in metres per minute (realistic street speeds including lights/stops)
const RIDE_MPM = { bike: 200, ebike: 250, scooter: 225 };
const ROUTE_FACTOR = 1.3; // straight-line to actual route distance

function _rankMobility(arrLL, destLL) {
  const walkSpd = SPEED_MPN[loadWalkSpeed()] || SPEED_MPN.middels;
  const options = [];

  // Walking is an option like any other and belongs in the same ranking. It
  // used to be measured in a separate section, so the user could not compare
  // "9 min on foot" against "6 min by bike" without doing it themselves.
  {
    const walkM = haver(arrLL.lat, arrLL.lon, destLL.lat, destLL.lon) * ROUTE_FACTOR;
    options.push({
      type: 'walk', label: 'Gå', sub: null,
      dist: Math.round(walkM),
      walkT: Math.max(1, Math.ceil(walkM / walkSpd)),
      rideT: 0,
    });
  }

  if (_cachedBikes) {
    _cachedBikes.forEach(s => {
      const walkM = haver(arrLL.lat, arrLL.lon, s.lat, s.lon);
      const walkT = Math.ceil(walkM / walkSpd);
      const rideM = haver(s.lat, s.lon, destLL.lat, destLL.lon) * ROUTE_FACTOR;
      // A dock-based ride also needs somewhere to LEAVE the bike. Report the
      // nearest station to the destination, not the one you pick up from.
      const ret = _nearestReturnStation(destLL);
      if (s.ebikes > 0) {
        options.push({ type: 'ebike', label: 'El-sykkel', sub: s.name, dist: Math.round(walkM),
          walkT, rideT: Math.ceil(rideM / RIDE_MPM.ebike), count: s.ebikes, lat: s.lat, lon: s.lon, ret });
      }
      if (s.bikes > 0) {
        options.push({ type: 'bike', label: 'Bysykkel', sub: s.name, dist: Math.round(walkM),
          walkT, rideT: Math.ceil(rideM / RIDE_MPM.bike), count: s.bikes, lat: s.lat, lon: s.lon, ret });
      }
    });
  }

  if (_cachedScooters) {
    _cachedScooters.forEach(v => {
      const walkM = haver(arrLL.lat, arrLL.lon, v.lat, v.lon);
      const walkT = Math.ceil(walkM / walkSpd);
      const rideM = haver(v.lat, v.lon, destLL.lat, destLL.lon) * ROUTE_FACTOR;
      // The range as the feed gave it. It used to be reconstructed from the
      // clamped percentage — battery * 0.25 — so «100 %» always came back out
      // as «25 km», and the check below never fired.
      const rangeKm = v.rangeM != null ? Math.round(v.rangeM / 100) / 10 : null;
      const rideKm  = Math.round(rideM / 1000 * 10) / 10;
      const tooLow  = rangeKm !== null && rangeKm < rideKm;
      if (!tooLow) {
        options.push({ type: 'scooter', label: v.operator, sub: 'sparkesykkel', dist: Math.round(walkM),
          walkT, rideT: Math.ceil(rideM / RIDE_MPM.scooter), pct: v.pct, rangeKm, lat: v.lat, lon: v.lon });
      }
    });
  }

  // One row per mode, each the best of its kind. Three operators' scooters
  // parked on the same corner are one option, not three, and a top-5 cut by
  // raw time could push walking — the baseline every other row is judged
  // against — off the list entirely.
  const bestPerMode = new Map();
  options
    .map(o => ({ ...o, total: o.walkT + o.rideT }))
    .forEach(o => {
      const cur = bestPerMode.get(o.type);
      if (!cur || o.total < cur.total) bestPerMode.set(o.type, o);
    });
  return Array.from(bestPerMode.values()).sort((a, b) => a.total - b.total);
}

// Nearest station to the ride's END that can actually accept a bike.
function _nearestReturnStation(destLL) {
  if (!_cachedBikes || !destLL) return null;
  const usable = _cachedBikes
    .filter(s => s.returning !== false && s.docks != null)
    .map(s => ({ ...s, d: haver(s.lat, s.lon, destLL.lat, destLL.lon) }))
    .sort((a, b) => a.d - b.d);
  const s = usable[0];
  return s ? { name: s.name, docks: s.docks, dist: Math.round(s.d) } : null;
}

function _mobilityIcon(type) {
  if (type === 'walk')    return '🚶';
  if (type === 'ebike')   return '⚡🚲';
  if (type === 'bike')    return '🚲';
  if (type === 'scooter') return '🛴';
  return '🚲';
}

function _mobilitySectionHtml() {
  // Nothing to rank until the user says where they are going. The prompt for
  // that lives directly above, so this stays silent rather than showing a
  // placeholder line that reads like a broken feature.
  if (!_walkDestLL) return '';
  const arrLL = _arrLL;
  if (!arrLL) return '';
  const ranked = _rankMobility(arrLL, _walkDestLL);
  if (!ranked.length) return '<div class="mob-loading">ingen tilgjengelige alternativer i nærheten</div>';

  return ranked.map((o, idx) => {
    const isBest = idx === 0;
    const rank = idx + 1;
    const meta = [];
    if (o.type === 'bike' || o.type === 'ebike') {
      meta.push(o.count + ' ledig');
      if (o.ret) {
        meta.push(o.ret.docks > 0
          ? o.ret.docks + ' plasser ved ' + esc(o.ret.name)
          : 'ingen ledige plasser ved ' + esc(o.ret.name));
      }
    }
    // A percentage only when the feed gave one; otherwise the range alone,
    // which is the thing the reader can act on and the thing we actually know.
    if (o.pct != null && o.rangeKm != null) meta.push(o.pct + '% · ca ' + o.rangeKm + ' km');
    else if (o.pct != null) meta.push(o.pct + '%');
    else if (o.rangeKm != null) meta.push('ca ' + o.rangeKm + ' km igjen');
    if (o.type === 'walk') meta.push(o.dist < 1000 ? o.dist + ' m' : (o.dist / 1000).toFixed(1) + ' km');
    else meta.push(o.dist + ' m unna');
    // A button, not a div: it does something now, and a screen reader should
    // be told so. data-i indexes back into the same ranking the markers use.
    return '<button type="button" class="mob-option' + (isBest ? ' mob-best' : '')
      + (_mobPicked === idx ? ' mob-picked' : '') + '" data-i="' + idx + '">'
      + '<span class="mob-rank">' + rank + '</span>'
      + '<span class="mob-icon">' + _mobilityIcon(o.type) + '</span>'
      + '<div class="mob-info">'
      + '<span class="mob-name">' + esc(o.label)
      + (o.sub && o.sub !== o.label ? ' <span class="mob-sub">· ' + esc(o.sub) + '</span>' : '') + '</span>'
      + '<span class="mob-meta">' + meta.join(' · ') + '</span>'
      + '</div>'
      + '<div class="mob-time' + (isBest ? ' mob-time-best' : '') + '">'
      + '<span class="mob-total">' + varighetTekst(o.total) + '</span>'
      + (o.rideT > 0 ? '<span class="mob-breakdown">' + o.walkT + 'g + ' + o.rideT + 'r</span>' : '')
      + '</div>'
      + '</button>';
  }).join('');
}

/**
 * Where a ranked row is, on the map.
 *
 * The list said «1 Bysykkel · The Hub, 30 m unna» and pointed at nothing —
 * the rows were plain divs. This is what a tap has to resolve to.
 *
 * A vehicle carries its own coordinate. «Gå» does not: it is not a place, it
 * is the whole way from here to there, so it resolves to the DESTINATION —
 * the far end of the walk that is already drawn on the map. That keeps every
 * row answering the same question: where is this?
 *
 * Pure, and exported, because it is the rule; the panning and the highlight
 * are just what the screen does with it.
 */
export function mobilityTarget(option, destLL) {
  if (!option) return null;
  if (option.lat != null && option.lon != null) {
    return { lat: option.lat, lon: option.lon, kind: option.type };
  }
  if (option.type === 'walk' && destLL && destLL.lat != null) {
    return { lat: destLL.lat, lon: destLL.lon, kind: 'walk' };
  }
  return null;
}

/**
 * Which cluster a ranked vehicle ended up in.
 *
 * The rank badge used to be looked up by `lat + ',' + lon` on the RAW vehicle,
 * which stopped working the moment scooters were clustered (v1.99.0): the
 * marker sits at the group's centroid, and the lookup only matched when the
 * ranked scooter happened to be first in its group. Anywhere else the badge
 * simply vanished — a bug shipped in the release before this one.
 *
 * Membership, not coordinates. Returns the index of the group containing the
 * option, or -1.
 */
export function clusterIndexOf(groups, option) {
  if (!option || option.lat == null) return -1;
  return (groups || []).findIndex(g => (g || []).some(v =>
    v.lat === option.lat && v.lon === option.lon
    && (!option.label || !v.operator || v.operator === option.label)));
}

/**
 * Which row the reader tapped, by index into the ranking.
 *
 * A module variable, not markup: #hn-mobility-content is rewritten by
 * innerHTML on every update, so a class on the row would be wiped before the
 * finger left the screen. Same rule the rest of this codebase keeps.
 */
let _mobPicked = null;
/** rank index → the Leaflet marker for it, rebuilt with the markers. */
let _mobMarkers = {};

function _pickMobility(idx) {
  if (!_arrLL || !_walkDestLL) return;
  const ranked = _rankMobility(_arrLL, _walkDestLL);
  const o = ranked[idx];
  const target = mobilityTarget(o, _walkDestLL);
  if (!target) return;
  _mobPicked = (_mobPicked === idx) ? null : idx;
  _updateMobilitySection();
  if (_mobPicked === null || !_arrMap) return;

  // The map sits ABOVE the list, so on a phone a highlight without this
  // points at something off the screen.
  const mapEl = document.getElementById('hn-map');
  if (mapEl && mapEl.scrollIntoView) mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  // Pan, do not zoom: the arrival stop and the destination are the context
  // the reader asked for, and zooming to one option throws both away.
  _arrUserMoved = true;
  _arrMap.panTo([target.lat, target.lon]);
  if (_mobMarkers[idx]) _mobMarkers[idx].openTooltip();
}

function _updateMobilitySection() {
  const el = document.getElementById('hn-mobility-content');
  if (el) {
    el.innerHTML = _mobilitySectionHtml();
    el.querySelectorAll('.mob-option').forEach(b => {
      b.addEventListener('click', () => _pickMobility(Number(b.dataset.i)));
    });
  }
  // Sync map markers with current ranking
  if (_arrLL && (_cachedBikes || _cachedScooters)) {
    const ranked = (_walkDestLL && _arrLL)
      ? _rankMobility(_arrLL, _walkDestLL)
      : [];
    _drawMobilityMarkers(ranked);
  }
}

function renderNextPanel() {
  const el = document.getElementById('t-next');
  if (!el) return;
  const last = state.jny && state.jny.legs && state.jny.legs[state.jny.legs.length - 1];
  const arrStation = last ? last.toStation : '';

  /* TO MÅL I ÉN PILLE, og derfor har pillen vokst.
   *
   * Chipen var én `<button>` på ~22 px. Nabobutikken `plan.css:233` skriver
   * ned regelen: «44 px trykkflate som ellers i appen (v1.138.0), vokst
   * utover med ::after så kortets egen layout ikke flytter seg».
   *
   * To slike mål får ikke plass i 22 px. Så pillen er nå en ramme med to
   * knapper i: én som velger stedet, én som fjerner det — og den er større
   * så de to flatene ikke overlapper hverandre.
   *
   * `<span>` og ikke `<button>` som ramme: nøstede knapper er ugyldig HTML,
   * og en nettleser river dem fra hverandre på måter ingen har bestemt. */
  const recents = loadRecentDests();
  const recentsHtml = recents.length
    ? '<div class="hn-recent-chips">'
      + recents.map(d => '<span class="hn-recent-chip">'
          + '<button class="hn-recent-pick" data-label="' + esc(d.label) + '">' + esc(d.label) + '</button>'
          + '<button class="hn-recent-del" data-label="' + esc(d.label) + '"'
          + ' aria-label="Fjern ' + esc(d.label) + '">\u00d7</button>'
        + '</span>').join('')
      + '</div>'
    : '';

  // Nearby places used to render only in weekend mode — a flag set invisibly
  // by opening Utforsk — so a weekday commute never saw them. "What's near
  // where I'm going" is not a weekend-only question.
  const activeCatIdx = _placesCat ? PLACE_CATS.indexOf(_placesCat) : -1;
  const _cat = _placesCat || timeCategory();

  el.innerHTML =
    '<div class="hn-panel' + (_nextOpen ? '' : ' folded') + '">'
    // One heading that says where you are, with the conditions folded into it
    // rather than given a section of their own.
    /* OVERSKRIFTEN ER FOLDEN.
     *
     * Panelet er 281 px mens du kjører, og ALT i det gjelder etter at du er
     * framme: været der, hvor du skal videre, mobilitet, steder i nærheten.
     * Underveis-skjermen skal være reisen du er på.
     *
     * Overskriften sier allerede «fremme ved <stedet>» — ord som forteller
     * hva som er bak folden. Det er regelen kartknappen brøt: den sa «⤢ kart»
     * i 11 px versaler og ble ikke sett. Denne er full bredde, over 44 px,
     * og har en synlig chevron.
     */
    + '<div class="hn-head' + (_nextOpen ? ' open' : '') + '" id="hn-head"'
    + ' role="button" tabindex="0"'
    + ' aria-expanded="' + (_nextOpen ? 'true' : 'false') + '"'
    + ' onclick="window._toggleNext&&window._toggleNext()"'
    + ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window._toggleNext&&window._toggleNext()}">'
    + '<div class="hn-head-eyebrow">fremme ved</div>'
    + '<div class="hn-head-stop">' + esc(displayStn(arrStation))
    + '<span class="hn-chevron" aria-hidden="true">' + (_nextOpen ? '⌃' : '⌄') + '</span>'
    + '</div>'
    + '<div id="hn-weather-content" class="hn-head-wx">' + _weatherSectionHtml() + '</div>'
    + '</div>'
    // Disruptions at the far end of the trip. Deliberately near the top:
    // if the destination stop is closed, nothing below it matters.
    + '<div id="hn-dest-alerts"></div>'
    + '<div class="map-wrap"><div id="hn-map" class="map-expandable"></div><button class="map-expand-btn" id="hn-map-expand" aria-label="Utvid kart" title="Utvid kart">⤢</button></div>'
    // The single question this screen exists to answer, and directly beneath
    // it the one ranked answer — walking, bike and scooter in the same list
    // and the same units, instead of a walk box and a separate vehicle table.
    + '<div class="hn-section hn-primary">'
    + '<div class="hn-section-label">hvor skal du videre?</div>'
    + recentsHtml
    + '<input class="hn-input" id="t-walk-dest" placeholder="sted eller adresse" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"'
    + (_walkDestLL ? ' value="' + esc(_walkDestLL.label) + '"' : '') + '>'
    + '<div id="t-walk-sugg" class="stop-sugg" hidden></div>'
    + '<div id="t-walk-result"></div>'
    + '<div id="hn-mobility-content">' + _mobilitySectionHtml() + '</div>'
    // THE SAME INTENT, SO THE SAME SECTION. «ny reise fra X» was a button at
    // the very bottom of the panel, a whole screen away from the field that
    // asks the same question — search here, or open the form. Two doors for
    // one intent, and the far one is the one a reader scrolls past.
    // «HERFRA», ikke stedsnavnet igjen. Knappen står inne i panelet hvis egen
    // overskrift er «fremme ved <stedet>», rett over. Issue #396.
    + '<button class="hn-alt-link" id="t-new-btn">\u2026 eller planlegg en hel reise '
    + 'herfra \u2192</button>'
    + '</div>'
    // Browsing is a different intent from getting somewhere, so it folds away.
    + '<details class="hn-details" id="hn-places-details">'
    + '<summary class="hn-summary"><span id="hn-places-label">'
    + (_cat ? _cat.emoji + ' ' + _cat.label : 'steder i nærheten') + '</span></summary>'
    + _catPillsHtml(activeCatIdx >= 0 ? activeCatIdx : PLACE_CATS.indexOf(_cat))
    + '<div id="hn-places-content">' + _placesSectionHtml() + '</div>'
    + '</details>'
    + '</div>';

  if (_walkDestLL) _applyWalkResult();

  // The panel was just rebuilt, so its alert container is empty again.
  _updateDestAlertsSection();

  const inp = document.getElementById('t-walk-dest');
  if (inp) {
    inp.addEventListener('input', _onWalkInput);
    inp.addEventListener('blur', () => {
      setTimeout(() => {
        const s = document.getElementById('t-walk-sugg');
        if (s) s.hidden = true;
      }, 150);
    });
  }
  document.querySelectorAll('.hn-recent-del').forEach(btn => {
    btn.addEventListener('click', () => {
      // På ETIKETT og ikke på indeks: to chips kan dele prefiks, og da
      // forsvinner feil sted uten at noen skjønner hvorfor.
      removeRecentDest(btn.dataset.label);
      // Bare raden tegnes om. Å bygge hele panelet på nytt ville lukket
      // folden og kastet det som står i søkefeltet — og «ro» er regelen.
      const chip = btn.closest('.hn-recent-chip');
      const rad = chip && chip.parentElement;
      if (chip) chip.remove();
      if (rad && !rad.querySelector('.hn-recent-chip')) rad.remove();
    });
  });
  document.querySelectorAll('.hn-recent-pick').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = loadRecentDests().find(r => r.label === btn.dataset.label);
      if (!d) return;
      _walkDestLL = d;
      const inp2 = document.getElementById('t-walk-dest');
      if (inp2) inp2.value = d.label;
      const sugg2 = document.getElementById('t-walk-sugg');
      if (sugg2) { sugg2.hidden = true; sugg2.innerHTML = ''; }
      _applyWalkResult();
    });
  });

  const nb = document.getElementById('t-new-btn');
  if (nb) nb.addEventListener('click', () => {
    window._showSettings && window._showSettings();
    const depEl = document.getElementById('set-dep');
    if (depEl && arrStation) {
      depEl.value = displayStn(arrStation);
      const clrEl = document.getElementById('set-dep-clear');
      if (clrEl) clrEl.style.display = 'flex';
    }
    show('v-settings');
  });
  // VIDERE MED KOLLEKTIVT LEGGES INN IGJEN (v1.218.120). Panelet bygges på nytt
  // hver gang «Fremme ved» åpnes eller lukkes — også når det åpner seg selv
  // når du nærmer deg — og tavla, lagt inn én gang ved start, forsvant med.
  // Funnet da proben åpnet panelet og tavla var borte.
  if (_arrBoardStopId || _arrBoard) _addArrBoardSection(arrStation);
}

// Returns { phase: 'riding'|'platform'|'arrived', i, next? } — den delte definisjonen ligger i reisefase.js (Reise bruker den også).
function computeState(now) {
  return faseFraLegs(state.jny && state.jny.legs, now);
}

/**
 * Ankomstkartet, når det faktisk gjelder.
 *
 * `NAER_FRAMME_MINS` — det samme tallet avstigningskortet og ankomstpanelet
 * leser, så de tre ikke kan bli uenige om hva «nærmer seg» betyr. Er du ikke der ennå, står
 * «hva nå?»-panelet uten kart, og de 220 pikslene er skjermplass du bruker
 * til reisen du faktisk er på.
 */
window._toggleNext = () => {
  _nextOpen = !_nextOpen;
  _nextAuto = _nextOpen;   // et manuelt valg overstyres ikke av automatikken
  renderNextPanel();
  _maybeInitArrMap();
};

/**
 * Folden åpner seg selv når du nærmer deg — og bare én gang.
 *
 * `_nextAuto` husker at automatikken alt har gjort sitt, så en leser som
 * lukker panelet igjen ikke får det opp i ansiktet ved neste tegning. Uten
 * den ville 1 Hz-tegningen kjempet mot fingeren.
 */
function _maybeOpenNext(cs, mLeft) {
  if (_nextAuto) return;
  const naer = cs.phase !== 'riding' || (mLeft != null && mLeft <= NAER_FRAMME_MINS);
  if (!naer) return;
  _nextAuto = true;
  _nextOpen = true;
  renderNextPanel();
}

function _maybeInitArrMap() {
  const wrap = document.querySelector('#t-next .map-wrap');
  if (!wrap) return;
  const legs = (state.jny && state.jny.legs) || [];
  const cs = computeState(Date.now());
  const leg = legs[cs.i];
  const arrTs = leg && leg.arrTime ? new Date(leg.arrTime.time).getTime() : null;
  const mLeft = minutterIgjen(arrTs, Date.now());
  const naer = cs.phase !== 'riding' || (mLeft != null && mLeft <= NAER_FRAMME_MINS);
  _maybeOpenNext(cs, mLeft);
  wrap.style.display = naer ? '' : 'none';
  if (naer && _arrLL && !_arrMap) _initArrMap(_arrLL);
}

export function renderTrack() {
  visValgtStedSpm(document.getElementById('t-valgt-sted-spm'), renderTrack);   // v1.218.431: samme spørsmål som i Auto
  if (!state.jny || !state.jny.legs || !state.jny.legs.length) {
    // NO JOURNEY IS NOT NO CONTEXT. `null` here meant splitSituations never
    // ran and the whole board list stood open — the very thing v1.105.0 was
    // written to stop. With no journey we know no line and no stop, so the
    // context is empty rather than absent: a message that names a line is
    // then someone else's, and an unscoped one is still shown.
    renderAlertsInto(document.getElementById('t-alerts'), state.serviceAlerts, renderTrack,
      { stopIds: [], lineIds: [], journeyIds: [] });
    return;
  }
  const now = Date.now();
  const legs = state.jny.legs;
  const cs = computeState(now);
  // THE LEG YOU ARE ACTUALLY ON. Reported: a bus from Bjørndal shown here
  // while the reader rode metro line 3 — the banner was the board's whole
  // list, gathered when the route was planned, rendered unchanged.
  const _leg = legs[cs.i] || legs[0];
  renderAlertsInto(document.getElementById('t-alerts'), state.serviceAlerts, renderTrack, {
    journeyIds: [_leg && _leg.journeyId].filter(Boolean),
    lineIds: [_leg && _leg.lineRef].filter(Boolean),
    stopIds: ((_leg && _leg.stops) || [])
      .map(st => (callPlace(st) || {}).id).filter(Boolean),
  });
  const { phase, i } = cs;

  // Auto-exit 5 min after final arrival — end the journey fully so the
  // chip, intervals and persisted state don't outlive the trip
  if (phase === 'arrived') {
    const lastLeg = legs[legs.length - 1];
    if (lastLeg.arrTime && now - new Date(lastLeg.arrTime.time).getTime() > 300000) {
      logMsg('reise fullført → ' + state.jny.dest, 'ok');
      window._clearJny && window._clearJny();
      etterReise(); return;   // menyens punkt 1 (v1.218.422)
    }
  }

  const nEl = document.getElementById('t-num');
  const lEl = document.getElementById('t-lbl');
  const cEl = document.getElementById('t-clock');
  const laEl = document.getElementById('t-label');

  if (phase === 'arrived') {
    nEl.textContent = 'ANKOMMET'; nEl.className = 'track-num arrived';
    lEl.textContent = state.jny.dest;
    cEl.textContent = ''; laEl.textContent = '';
  } else if (phase === 'riding') {
    const leg = legs[i];
    const isLastLeg = (i === legs.length - 1);
    const arrTs = leg.arrTime ? new Date(leg.arrTime.time).getTime() : null;
    // TO SPØRSMÅL, TO TALL, BEGGE MED NAVN. `visteMinutter` er tallet du
    // leser; `minutterIgjen` er tallet som utløser handling. Før dette var
    // begge anonyme `Math.floor`/`Math.round` spredt over fem linjer, og
    // skjermen viste «0 MIN TIL ANKOMST» over «om 1 min» om samme ankomst.
    const mLeft = minutterIgjen(arrTs, now);
    const vist = visteMinutter(arrTs, now);
    if (mLeft !== null) {
      const ml = Math.max(0, vist);
      nEl.innerHTML = (() => {
        if (ml < 60) return ml + '<span class="cnt-unit">min</span>';
        const h = Math.floor(ml / 60), rm = ml % 60;
        return h + ' t<span class="cnt-unit">' + (rm > 0 ? rm + ' min' : '') + '</span>';
      })();
      nEl.className = 'track-num' + (mLeft <= 2 ? ' urgent' : '');
      lEl.textContent = isLastLeg ? 'til ankomst'
        : leg.blisittende ? 'til linjeskifte'
        : (mLeft <= 0 ? 'gå av nå' : 'til bytte');
    } else {
      nEl.textContent = '—'; nEl.className = 'track-num'; lEl.textContent = 'venter på data';
    }
    if (leg.arrTime) {
      cEl.textContent = leg.arrTime.clk;
      laEl.textContent = isLastLeg
        ? ankomstTekst(leg, state.jny.dest, displayStn)
        : bytteTekst(leg, legs[i + 1], displayStn);
    } else { cEl.textContent = ''; laEl.textContent = ''; }
  } else { // platform
    const nextLeg = legs[cs.next];
    const depTs = nextLeg && nextLeg.depTime ? new Date(nextLeg.depTime.time).getTime() : null;
    const mToDep = depTs !== null ? Math.round((depTs - now) / 60000) : null;
    if (mToDep !== null) {
      const md = Math.max(0, mToDep);
      nEl.innerHTML = (() => {
        if (md < 60) return md + '<span class="cnt-unit">min</span>';
        const h = Math.floor(md / 60), rm = md % 60;
        return h + ' t<span class="cnt-unit">' + (rm > 0 ? rm + ' min' : '') + '</span>';
      })();
      nEl.className = 'track-num' + (mToDep <= 1 ? ' urgent' : '');
      lEl.textContent = 'til avgang';
    } else {
      nEl.textContent = '—'; nEl.className = 'track-num'; lEl.textContent = 'venter på data';
    }
    if (nextLeg && nextLeg.depTime) {
      cEl.textContent = nextLeg.depTime.clk;
      // Mellom to etapper der du BLIR SITTENDE er det ingen plattform å gå
      // til: «avgang fra Oslo S · spor 13» til en som sitter på toget er et
      // råd om å reise seg. Samme setning som før linjeskiftet.
      const forrige = legs[cs.next - 1];
      laEl.textContent = forrige && forrige.blisittende
        ? bytteTekst(forrige, nextLeg, displayStn)
        : 'avgang fra ' + displayStn(nextLeg.fromStation) + (nextLeg.quay ? ' · spor ' + nextLeg.quay : '');
    } else { cEl.textContent = ''; laEl.textContent = ''; }
  }

  // ── Inner helpers (close over now / legs) ────────────────────────────────

  /**
   * Hvor er jeg nå — og hvem svarte.
   *
   * `clockIdx` er nøyaktig den regelen skjermen brukte før: første rad som
   * verken er bytte eller avstigning. Den er fortsatt svaret når posisjonen
   * ikke kan brukes, så det som skjer her er at det kommer EN dommer over de
   * to — ikke at den gamle regelen byttes ut i det skjulte.
   */
  function _whereNow(rows) {
    let clockIdx = rows.findIndex(r => !r.isTransfer && !r.isDest);
    if (clockIdx < 0) clockIdx = 0;
    return whereAmI({
      stops: rows.map(r => r.place),
      clockIdx,
      trail: state.posTrail,
      pos: hvorErDu().ll,
      quality: posState(posNå()),
    });
  }

  /**
   * Skriv ned hvem som svarte — men bare når svaret ENDRER SEG.
   *
   * Dette er reiseloggens halvdel av v1.154.0: skjermen sier alt hvem som
   * svarte, men det forsvinner i samme øyeblikk. Uten en logg finnes det
   * ingen måte å svare på om posisjonen noensinne vant i en tunnel — og det
   * var hele forbeholdet den utgivelsen ble sendt med.
   */
  function _loggKilde(hvor, rows) {
    if (!hvor) return;
    const naa = Date.now();
    const nokkel = hvor.source + '|' + (hvor.why || '');
    if (!skalLogges({ key: _sisteKilde, at: _sisteKildeAt }, nokkel, naa, KILDE_MIN_MS)) return;
    _sisteKilde = nokkel;
    _sisteKildeAt = naa;
    const rad = rows && rows[hvor.idx];
    logEvent('kilde', {
      svarte: hvor.source,
      hvorfor: hvor.why || null,
      stopp: (rad && rad.nm) || null,
    }, hvorErDu().ll ? { ...hvorErDu().ll, acc: state.posAcc } : null);
  }

  function renderStopRows(rows, cardIdx) {
    const TAIL = 2;
    const hvor = _whereNow(rows);
    _loggKilde(hvor, rows);
    // Raden posisjonen (eller klokka) peker på. Bytte og avstigning har sine
    // egne merkelapper og skal ikke også hete «neste».
    const nextIdx = rows[hvor.idx] && !rows[hvor.idx].isTransfer && !rows[hvor.idx].isDest
      ? hvor.idx : -1;
    let out = '', firstRendered = false;
    const exp = expanded[cardIdx];
    if (!exp && rows.length > TAIL + 1) {
      [rows[0], { isCollapse: true, count: rows.length - 1 - TAIL }, ...rows.slice(-TAIL)].forEach(r => {
        if (r.isCollapse) {
          out += '<button class="stop-collapse" onclick="window._expandStops&&window._expandStops(' + cardIdx + ')">· ' + r.count + ' stopp ·</button>';
          return;
        }
        const isNext = rows.indexOf(r) === nextIdx;
        if (isNext) firstRendered = true;
        out += renderStopRow(r, isNext, hvor);
      });
    } else {
      rows.forEach(r => {
        const isNext = rows.indexOf(r) === nextIdx;
        if (isNext) firstRendered = true;
        out += renderStopRow(r, isNext, hvor);
      });
      if (rows.length > TAIL + 1)
        out += '<button class="stop-collapse" onclick="window._expandStops&&window._expandStops(' + cardIdx + ')">· vis færre ·</button>';
    }
    // SI HVEM SOM SVARTE. «ikke spurt», «leter», «avslått», «unøyaktig» og
    // «gammel» er ikke samme setning, og stillhet leses som «alt er i orden».
    return '<div class="tc-source">' + esc(whereAmILabel(hvor)) + '</div>' + out;
  }

  function buildCard(label, headerHtml, stopsHtml) {
    return '<div class="tog-card">'
      + '<div class="tc-head">'
      + (label ? '<span class="tc-label">' + label + '</span>' : '')
      + headerHtml
      + '</div>'
      + (stopsHtml ? '<div class="tc-stops">' + stopsHtml + '</div>' : '')
      + '</div>';
  }

  function collectLegStopRows(legIdx) {
    const leg = legs[legIdx];
    if (!leg || !leg.stops || !leg.stops.length) return [];
    const isLastLeg = legIdx === legs.length - 1;
    const from = normStn(leg.fromStation || '');
    const to = normStn(leg.toStation || '');
    const rows = [];
    let pastFrom = !leg.fromStation, pastTo = false;
    leg.stops.forEach(raw => {
      if (pastTo) return;
      // GJENNOM ÉTT NAVN. Lista kommer fra tre skrivere OG fra lagringen, og
      // `s.quay.stopPlace.name` kjenner bare den ene formen — en lagret liste
      // ville lest som en rad med «?» og ingen koordinater.
      const s = callPlace(raw) || {};
      const nm = s.name || '?';
      if (!pastFrom) {
        if (normStn(nm) === from) { pastFrom = true; return; }
        else return;
      }
      const isEnd = to && normStn(nm) === to;
      const depT = s.dep;
      const passed = depT && new Date(depT).getTime() < now - 10000;
      if (passed && !isEnd) return;
      const arrT = s.arr || depT;
      const arrTs = arrT ? new Date(arrT).getTime() : null;
      const ma = visteMinutter(arrTs, now);
      const relTxt = ma === null ? '—' : ma <= 0 ? 'nå' : 'om ' + fmtMins(ma);
      // STEDET BLIR MED. Sporingsspørringen henter alt
      // `quay{latitude longitude stopPlace{id name latitude longitude}}`, så
      // koordinatene har ligget her hele tiden — de ble bare aldri lest.
      rows.push({ nm, arrT, ma, relTxt, place: s,
        isTransfer: !isLastLeg && isEnd, isDest: isLastLeg && isEnd,
        // Enden av en etappe du blir sittende gjennom er et linjeskifte, ikke
        // et bytte. Raden er fortsatt etappens ende; bare ordet er et annet.
        sitt: !isLastLeg && isEnd && !!leg.blisittende });
      if (isEnd) pastTo = true;
    });
    return rows;
  }

  function buildPreBoardHtml(legIdx) {
    const leg = legs[legIdx];
    if (!leg || !leg.fromStation || !leg.stops || !leg.stops.length) return '';
    const fromNorm = normStn(leg.fromStation);
    let nextPreStop = null, stopsAway = 0;
    for (const s of leg.stops) {
      const c = callPlace(s) || {};
      const nm = c.name || '?';
      if (normStn(nm) === fromNorm) break;
      const depT = c.dep;
      if (depT && new Date(depT).getTime() < now - 10000) continue;
      if (!nextPreStop) nextPreStop = { nm, arrT: c.arr || depT };
      stopsAway++;
    }
    if (!nextPreStop) return '';
    const arrTs = nextPreStop.arrT ? new Date(nextPreStop.arrT).getTime() : null;
    const ma = visteMinutter(arrTs, now);
    const relTxt = ma !== null ? (ma <= 0 ? ' · nå' : ' · om ' + fmtMins(ma)) : '';
    const vm = (legs[legIdx] && legs[legIdx].mode) || null;
    const vehicleLabel = (_VEHICLE_NOUN[vm] || 'toget') + ' er nå ved';
    return '<div class="pre-board-info"><span class="pre-board-label">' + vehicleLabel + '</span> '
      + nextPreStop.nm.toLowerCase() + relTxt + ' · ' + stopsAway + ' stopp til avgang</div>';
  }

  function buildLegCard(legIdx, label, rideMode) {
    const leg = legs[legIdx];
    if (!leg) return '';
    const isLastLeg = legIdx === legs.length - 1;

    const rows = collectLegStopRows(legIdx);
    let headerHtml;
    if (rideMode) {
      const arrT = leg.arrTime;
      // `mToAction` bodde her og regnet ut «om N min» til raden under. Raden
      // er borte (issue #396) fordi helten to blokker over sier det samme
      // tallet større. Regnestykket forsvinner med sin eneste leser.
      // The count moved to api/alight.js, where it can be tested. It was
      // twenty-five lines inlined here, and its answer — the single most
      // decision-relevant number a rider has — was printed at twelve
      // pixels in a muted colour at the far right of the row below.
      const stopsLeft = stopsUntil(leg, now);
      /* ETT STED AVGJØR HVA ØYEBLIKKET ER.
       *
       * Rapportert fra en ekte tur: avstigningskortet sa «GÅ AV NÅ» mens
       * raden under sa «1 stopp igjen». Begge var riktige — det ene stoppet
       * som ligger foran ER ditt — men lest sammen er de en motsetning, og
       * «1 stopp igjen» leses som «ett til før mitt».
       *
       * `alightEyebrow` løste nøyaktig dette inne i kortet, der klokka med
       * vilje slår tellingen. Kortet under publiserte fortsatt sin egen dom.
       * Feilen overlevde ett lag ned. Nå leser begge den samme.
       *
       * `stopsUntil` røres ikke — tallet er riktig. Det er visningen som tier. */
      const avDom = alightEyebrow({
        stopsLeft,
        arriving: erFramme(leg.arrTime ? new Date(leg.arrTime.time).getTime() : null, now),
        transfer: !isLastLeg,
        blisittende: !isLastLeg && !!leg.blisittende,
      });
      const visStopp = stopsLeft > 0 && avDom.kind !== 'na';
      headerHtml = '<div class="ct-detail">'
        + linjemerke({ kode: leg.lineCode, farge: leg.lineBg, tekst: leg.lineFg, linjeId: leg.lineRef, modus: leg.mode })
        + '<span class="ct-dest">' + leg.frontText + '</span>'
        + '</div>'
        /* «N stopp igjen» FLYTTET HIT, opp på raden den hører til.
         *
         * Den var høyre halvdel av en to-delt rad: «ank. X 06:09 · om 9 min»
         * til venstre, «3 stopp» til høyre. Da venstre halvdel falt bort
         * (gjentakelsen), ble tallet stående alene og høyrestilt med et stort
         * tomrom foran seg — det leste som en strøtanke.
         *
         * Tallene i testene var grønne hele tiden. Det var skjermbildet som
         * viste det, og det er derfor arbeidsgangen sier «se på den ferdige
         * skjermen». */
        + '<div class="ct-detail ct-detail-2">'
        + '<span class="ct-from">fra <strong>' + esc(displayStn(leg.fromStation || '')) + '</strong>'
        + (leg.depTime ? ' · avg ' + leg.depTime.clk : '') + '</span>'
        + (arrT && visStopp
          ? '<span class="ct-stops">' + stopsLeft + ' stopp igjen</span>' : '')
        + '</div>'
        /* KORTET DU SITTER PÅ GJENTAR IKKE DET HELTEN ALT SIER.
         *
         * Issue #396. Denne raden sa «ank. Manglerud 06:09 · om 9 min» —
         * tre fakta, alle tre skrevet i `.track-center` to blokker over:
         * tallet, klokka og navnet. Målt på skjermen sto destinasjonen åtte
         * ganger, klokka fire og minuttallet to.
         *
         * OG DET GJELDER BARE DETTE KORTET. De framtidige etappene har ingen
         * helt over seg — der er kortet eneste sted opplysningen finnes, og
         * da er den ikke en gjentakelse. Issuets egen advarsel: to steder er
         * ikke støy hvis de leses i ulike situasjoner.
         *
         * `stopsLeft` blir igjen, og det er med vilje: den står ingen andre
         * steder, og kommentaren over kaller den «the single most
         * decision-relevant number a rider has». */
        + (!arrT
          ? '<div class="ct-detail ct-detail-2">'
            + '<span class="ct-time" style="color:#57534e">laster…</span>'
            + '</div>'
          : '');
    } else {
      const mToDep = leg.depTime
        ? Math.round((new Date(leg.depTime.time).getTime() - now) / 60000)
        : null;
      const depStatus = mToDep === null ? ''
        : mToDep > 0 ? 'om ' + fmtMins(mToDep)
        : mToDep === 0 ? 'nå' : 'avgått';
      const nextLegDelayMins = (() => {
        if (!leg._aimedDepTime || !leg.depTime) return 0;
        return Math.round((new Date(leg.depTime.time).getTime() - new Date(leg._aimedDepTime).getTime()) / 60000);
      })();
      headerHtml = '<div class="ct-detail">'
        + linjemerke({ kode: leg.lineCode, farge: leg.lineBg, tekst: leg.lineFg, linjeId: leg.lineRef, modus: leg.mode })
        + (leg.frontText ? '<span class="ct-dest">' + leg.frontText + '</span>' : '')
        + (nextLegDelayMins > 1 ? '<span class="ct-delay-tag">+' + varighetTekst(nextLegDelayMins) + '</span>' : '')
        + '</div>'
        + '<div class="ct-detail ct-detail-2">'
        + (leg.quay ? '<span class="ct-quay">spor ' + leg.quay + '</span>' : '')
        + (leg.depTime ? '<span class="ct-time">avg <strong>' + leg.depTime.clk + '</strong>' + (depStatus ? ' · ' + depStatus : '') + '</span>' : '')
        + (leg.arrTime ? '<span class="ct-arr">→ ank. ' + leg.arrTime.clk + '</span>' : '')
        + '</div>';
    }

    let stopsContent;
    if (rideMode) {
      const preBoardHtml = buildPreBoardHtml(legIdx);
      const rowsHtml = rows.length
        ? renderStopRows(rows, legIdx)
        : (!preBoardHtml ? '<div class="state-msg" style="padding:.75rem;font-size:11px">laster…</div>' : '');
      stopsContent = preBoardHtml + rowsHtml;
    } else {
      stopsContent = rows.length ? renderStopRows(rows, legIdx) : '';
    }

    return buildCard(label, headerHtml, stopsContent);
  }

  // ── Connection risk banner ────────────────────────────────────────────────
  const connAlertEl = document.getElementById('t-conn-alert');
  if (connAlertEl) {
    let alertHtml = '';
    if (phase === 'riding' && i < legs.length - 1) {
      alertHtml = connAlertHtml(legs, i);
    }
    if (alertHtml !== connAlertEl.innerHTML) connAlertEl.innerHTML = alertHtml;
  }

  // ── Alighting sequence card ───────────────────────────────────────────────
  // Two completely different use cases:
  //   Transfer  — time-critical execution. ≤ 2 min. Platform, line, seconds left.
  //   Final leg — open-ended arrival. ≤ 5 min. Weather, walk time, invitation to explore.
  function buildAlightCard() {
    if (phase !== 'riding') return '';
    const leg = legs[i];
    const arrTs = leg.arrTime ? new Date(leg.arrTime.time).getTime() : null;
    if (!arrTs) return '';
    const mLeft = minutterIgjen(arrTs, now);
    const isLastLeg = i === legs.length - 1;

    // ── Transfer: calm, factual, confidence-giving ────────────────────────
    if (!isLastLeg) {
      if (mLeft > 2) return '';
      const nextLeg = legs[i + 1];
      if (!nextLeg) return '';
      const delayMins = (() => {
        if (!nextLeg._aimedDepTime || !nextLeg.depTime) return 0;
        return Math.round((new Date(nextLeg.depTime.time).getTime() - new Date(nextLeg._aimedDepTime).getTime()) / 60000);
      })();
      // Show clock time for the connection — certainty beats countdown
      const depClk = nextLeg.depTime ? nextLeg.depTime.clk : null;
      // The eyebrow says the count when it knows it. Timing is untouched:
      // `mLeft > 2` above still decides whether this card exists at all.
      const eb = alightEyebrow({
        stopsLeft: leg.stops ? stopsUntil(leg, now) : null,
        arriving: erFramme(arrTs, now), transfer: true,
        blisittende: !!leg.blisittende,
      });
      return '<div class="alight-card alight-card-transfer">'
        + '<div class="alight-card-eyebrow">' + esc(eb.label) + '</div>'
        + '<div class="alight-card-stop">' + esc(displayStn(leg.toStation)) + '</div>'
        + '<div class="alight-card-next">'
        + linjemerke({ kode: nextLeg.lineCode, farge: nextLeg.lineBg, tekst: nextLeg.lineFg, linjeId: nextLeg.lineRef, modus: nextLeg.mode })
        + (nextLeg.frontText ? '<span class="alight-next-dest">' + nextLeg.frontText + '</span>' : '')
        + '</div>'
        + '<div class="alight-card-meta">'
        + (nextLeg.quay ? '<span class="alight-platform">Spor ' + nextLeg.quay + '</span>' : '')
        + (depClk ? '<span>avg ' + depClk + (delayMins > 1 ? ' <span class="alight-delayed">+' + varighetTekst(delayMins) + '</span>' : '') + '</span>' : '')
        + '</div>'
        + '</div>';
    }

    // ── Final leg: open-ended arrival ─────────────────────────────────────
    if (mLeft > NAER_FRAMME_MINS) return '';

    // Pre-arm walk destination silently so "Hva nå?" panel is instant — but
    // only when there is something to walk TO. See onwardPrefill.
    const lastStopLL = (() => {
      const st = leg.stops && leg.stops[leg.stops.length - 1];
      const ll = st && quayLatLon(st.quay);
      return ll || null;
    })();
    const isVenueDest = !!onwardPrefill(
      { lat: state.jny._toLat, lon: state.jny._toLon, label: state.jny.dest },
      lastStopLL, leg.toStation);
    if (isVenueDest && !_walkDestLL) {
      _walkDestLL = { lat: state.jny._toLat, lon: state.jny._toLon, label: state.jny.dest };
    }

    const walkMins = (() => {
      if (!isVenueDest) return null;
      const stopLL = (() => {
        if (!leg.stops || !leg.stops.length) return null;
        const last = leg.stops[leg.stops.length - 1];
        return placeLL(callPlace(last));
      })();
      if (!stopLL) return null;
      // Gangen fra avstigningsstoppet til stedet du faktisk skal.
      // `walkMinsTo` tar fra-punktet, nettopp fordi den ble delt i to for å
      // kunne svare om et ANNET stopp enn den aktive ruta sitt — og den
      // spør `getWalkDist` underveis, som formelen her aldri gjorde.
      const w = walkMinsTo({ lat: state.jny._toLat, lon: state.jny._toLon }, stopLL);
      return w ? w.mins : null;
    })();

    const weatherSnippet = (() => {
      if (!_arrWeather || _arrWeather._err) return '';
      const w = _arrWeather;
      return (w.icon ? w.icon + ' ' : '') + w.temp + '°'
        + (w.wind >= 12 ? ' · ' + w.wind + ' m/s' : '')
        + (w.advice ? ' · ' + w.advice : '');
    })();

    // «Snart fremme» sat directly above a strip reading «1 stopp igjen».
    // Same fact, two places, and only one of them useful. Timing is
    // untouched — `mLeft > NAER_FRAMME_MINS` above still decides whether
    // this appears.
    const eb = alightEyebrow({
      stopsLeft: leg.stops ? stopsUntil(leg, now) : null,
      arriving: erFramme(arrTs, now), transfer: false,
      // Siste etappe: det finnes ikke noe å bli sittende til.
      blisittende: false,
    });
    const arrQuay = state.jny.arrQuay;
    return '<div class="alight-card alight-card-dest">'
      + '<div class="alight-card-eyebrow">' + esc(eb.label) + '</div>'
      + '<div class="alight-card-dest-name">' + esc(displayStn(state.jny.dest)) + '</div>'
      + (arrQuay ? '<div class="alight-quay">spor ' + esc(arrQuay) + '</div>' : '')
      + (walkMins !== null
        ? '<div class="alight-walk">🚶 ' + varighetTekst(walkMins) + ' gangavstand</div>'
        : '')
      + (weatherSnippet
        ? '<div class="alight-weather">' + weatherSnippet + '</div>'
        : '')
      + _destAlertsHtml()
      + '<div class="alight-hvanaa-hint">Trykk Hva nå? etter avgang →</div>'
      + '</div>';
  }

  // ── Build cards ───────────────────────────────────────────────────────────

  function cardLabel(mode, isFirst, sittende) {
    // Etter et linjeskifte er det samme kjøretøy. «Byttetog» om det var
    // sett i nettleserprøven, under en linje som sa «bli sittende».
    if (sittende) return 'fortsetter som';
    const w = _VEHICLE_WORD[mode] || 'tog';
    return (isFirst ? 'bytte' : 'neste ') + w;
  }

  let cards = '';
  if (phase === 'arrived') {
    // The weather, disruptions and onward departures are all already loaded by
    // this point — the arrived state used to throw them away and show a single
    // grey line, at exactly the moment "what now?" is the only question left.
    const w = _arrWeather && !_arrWeather._err ? _arrWeather : null;
    const wx = w
      ? (w.icon ? w.icon + ' ' : '') + w.temp + '°'
        + (w.feels != null && Math.abs(w.feels - w.temp) >= 2 ? ' · føles som ' + w.feels + '°' : '')
        + (w.advice ? ' · ' + w.advice : '')
      : '';
    cards = '<div class="arrived-card">'
      + '<div class="arrived-eyebrow">ankommet</div>'
      + '<div class="arrived-dest">' + esc(displayStn(state.jny.dest)) + '</div>'
      + (wx ? '<div class="arrived-weather">' + wx + '</div>' : '')
      + _destAlertsHtml()
      + '</div>';
  } else if (phase === 'riding') {
    cards += buildAlightCard();
    cards += buildLegCard(i, 'underveis', true);
    for (let j = i + 1; j < legs.length; j++) {
      cards += buildLegCard(j, cardLabel(legs[j].mode, j === i + 1, !!(legs[j - 1] && legs[j - 1].blisittende)), false);
    }
    if (state.jny._toLat && state.jny._toLon) {
      // «utforsk X» lived here, above the divider, and opened the same browsing
    // the panel below already folds away under «steder i nærheten». One idea,
    // two doors, on one screen — and this one came first, before the reader
    // had been told where they were arriving. The section stays; the duplicate
    // link goes. _exploreDestination is untouched: it is the door that closes,
    // not the room.
    cards += '';
    }
  } else { // platform
    const nextIdx = cs.next;
    for (let j = nextIdx; j < legs.length; j++) {
      cards += buildLegCard(j, cardLabel(legs[j].mode, j === nextIdx, !!(legs[j - 1] && legs[j - 1].blisittende)), false);
    }
  }

  if (cards !== _tCardsHtml) {
    _tCardsHtml = cards;
    document.getElementById('t-cards').innerHTML = cards;
    // The rebuild just emptied whatever slots these cards carry.
    _updateDestAlertsSection();
    const explBtn = document.getElementById('t-explore-btn');
    if (explBtn) explBtn.addEventListener('click', () => {
      window._exploreDestination && window._exploreDestination(
        state.jny._toLat, state.jny._toLon, state.jny.dest
      );
    });
  }
  const newWeather = _trackWeatherHtml();
  if (newWeather !== _tWeatherHtml) {
    _tWeatherHtml = newWeather;
    const tw = document.getElementById('t-weather');
    if (tw) tw.innerHTML = newWeather;
  }
  _updateUserMarker();
  _renderTrackMap(now, cs, legs);
  _renderJourneyStrip(now, cs, legs);
  _maybeInitArrMap();
  _renderLive(now, cs, legs);
}

/**
 * The two things this screen never said.
 *
 * «Innstilt» goes ABOVE everything, in the same bar and the same words the
 * detail screen has used since v1.44 — a reader who saw it there and then
 * boarded should not have to learn a second vocabulary for the same fact.
 *
 * Freshness goes UNDER the progress strip, because that is where the claim it
 * qualifies is made: the strip's caption already names which sensor placed the
 * train, and this says how long ago it spoke. Placing it by the countdown
 * would have put the disclaimer three elements away from what it disclaims.
 *
 * NOTHING IS WRITTEN WHEN ALL IS WELL. A line reading «sanntid» under a strip
 * that already says «etter sanntid» is noise, and this app has removed that
 * shape twice before. The row appears exactly when there is something a reader
 * could act on.
 */
function _renderLive(now, cs, legs) {
  const leg = legs[cs.i] || legs[0];

  const cb = document.getElementById('t-cancel');
  if (cb) {
    // The leg you are on, or the one you are waiting on a platform for — the
    // same choice _fetchTrack makes about which leg to poll, so the banner and
    // the data behind it cannot be about different legs.
    const active = legs[cs.phase === 'platform' ? cs.next : cs.i];
    const on = !!(active && active.cancelled);
    cb.innerHTML = on
      ? '<div class="jny-status-bar jny-status-cancelled">'
        + esc('Avgangen er innstilt' + (active.cancelledAt ? ' \u2014 ' + active.cancelledAt : ''))
        + '</div>'
      : '';
    cb.style.display = on ? 'block' : 'none';

    // AND THE COUNTDOWN STOPS CLAIMING TO BE TRUE.
    //
    // The banner alone left a three-digit number counting down to an arrival
    // that will not happen, in the largest type on the screen — the one thing
    // a reader glancing at their phone actually reads. Struck through and
    // dimmed, in the same voice the onward list already uses for a cancelled
    // arrival (.hn-arr-row.cancelled), so it still says WHEN it would have
    // been without being read as a promise.
    const scr = document.getElementById('v-track');
    if (scr) scr.classList.toggle('track-cancelled', on);
  }

  const el = document.getElementById('t-live');
  if (!el) return;
  const lv = liveness({
    fetchedAt: _trackAt, now, failures: _trackFail,
    online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  });
  // 'fersk' says only «working», which the screen already implies.
  if (lv.kind === 'fersk' || cs.phase === 'arrived') { el.style.display = 'none'; return; }
  el.textContent = lv.label;
  el.className = 't-live t-live-' + lv.kind;
  el.style.display = 'block';
}

/**
 * One answer for both pictures.
 *
 * The map marker and the strip glyph are the same train. Letting each resolve
 * its own position would let them disagree — which is exactly the fault this
 * change exists to remove, since the map already drew the train twice.
 */
function _resolveTrainPos(now, cs, legs) {
  const leg = cs.phase === 'riding' ? legs[cs.i] : legs[cs.i];
  if (!leg) return null;
  return _trainPosition({
    calls: _legRouteStops(leg), routePts: _tRoutePts, snapDist: _tSnapDist,
    now, phase: cs.phase, livePos: livePosFeed(leg.lineRef), journeyId: leg.journeyId,
    userLL: hvorErDu().gps, posAt: state.posAt,
  });
}

/**
 * Where the train is on the leg being ridden, as stops rather than pixels.
 *
 * Only while riding, exactly like the map above it: during a platform wait
 * there is no train on this leg to track, and drawing one anyway would be the
 * false liveness this app keeps taking out. A leg whose calls have not arrived
 * yet — a journey restored from storage before the first fetchTrack returns —
 * simply has no strip, and the screen looks as it did before.
 */
function _renderJourneyStrip(now, cs, legs) {
  const el = document.getElementById('j-strip');
  if (!el) return;
  // HELE REISEN (v1.218.307): med bytte står alle etappene, også mens du venter på byttet.
  if (legs.length > 1) { renderReiseStrip(el, legs.map(l => ({ ...l, calls: _legRouteStops(l) })), cs, now, cs.phase === 'riding' ? _resolveTrainPos(now, cs, legs) : null); return; }
  const leg = cs.phase === 'riding' ? legs[cs.i] : null;
  if (!leg) { el.style.display = 'none'; return; }
  renderJourneyStrip(el, _legRouteStops(leg), now, _resolveTrainPos(now, cs, legs), { fra: leg.depTime && leg.depTime.clk, til: leg.arrTime && leg.arrTime.clk });
}

export function buildTrackBar() {
  const legs = (state.jny && state.jny.legs) || [];
  const badges = legs.map(leg =>
    linjemerke({ kode: leg.lineCode, farge: leg.lineBg, tekst: leg.lineFg, linjeId: leg.lineRef, modus: leg.mode })
  ).join('<span class="transfer-arrow" aria-hidden="true">→</span>');
  const firstDep = legs[0] && legs[0].depTime;
  document.getElementById('t-train-bar').classList.toggle('fler-ledd', legs.length > 1);   // flere ledd får brytes (v1.218.421)
  document.getElementById('t-train-bar').innerHTML =
    badges
    + '<span class="tb-dest">' + (state.jny.frontText || state.jny.dest) + '</span>'
    // SPORET (v1.218.87): reisen vet det; toppraden sier det, samme ord som tavla.
    + (legs[0] && legs[0].quay ? '<span class="tb-dep">' + plattformTekst(String(legs[0].quay), legs[0].mode) + '</span>' : '')
    + (firstDep ? '<span class="tb-dep">avg <span>' + firstDep.clk + '</span></span>' : '')
    + (state.jny.arrival ? '<span class="tb-dep">ank <span>' + state.jny.arrival.clk + '</span></span>' : '');

}


export function startTracking() {
  expanded = state.jny && state.jny.legs ? state.jny.legs.map(() => false) : [];
  _destroyArrMap();
  _destroyTrackMap();
  _tCardsHtml = '';
  _tWeatherHtml = '';
  _walkDestLL = null;
  _cachedBikes = null;
  _cachedScooters = null;
  if (intervals.track) clearInterval(intervals.track);
  renderTrack();
  _fetchTrack();
  intervals.track = setInterval(_fetchTrack, config.trackRefreshMs);
  if (intervals.board) { clearInterval(intervals.board); intervals.board = null; }

  // Show "Hva nå?" panel immediately so the user can plan ahead during the journey
  const nextEl = document.getElementById('t-next');
  if (nextEl) nextEl.style.display = 'block';
  renderNextPanel();

  // Resolve arrival stop ID and start the live departure board.
  // When the destination is a venue there is no toStopId/toGeo, and the board
  // used to be skipped entirely — exactly when "how do I carry on from here?"
  // matters most. Fall back to the stop the journey actually alights at.
  _startAnkomsttavle();
  _arrBoardInterval = setInterval(_fetchArrBoardData, 30000);

  /* DENNE KJEDEN HADDE INGEN `.catch`, OG DET KOSTET BEGGE SEKSJONENE.
   *
   * Et kast inne i den ble en svelget avvisning, og alt under kastet kjørte
   * aldri. Rapportert som «laster vær…» og «laster steder…» som sto for
   * alltid — mens nettverket aldri rakk å bli spurt. */
  _resolveArrivalLL()
    .then(ll => _arrivalSections(ll))
    .catch(err => logMsg('ankomstseksjoner \u2717 ' + (err && err.message ? err.message : err), 'err'));
}

/**
 * Starter de to seksjonene på ankomstpanelet: været og stedene.
 *
 * TRUKKET UT SOM EN NAVNGITT FUNKSJON fordi feilen bodde i rekkefølgen
 * inne i en anonym `.then`, og en anonym blokk kan ikke prøves. Nettverket
 * ble aldri spurt, så reproduksjonen trenger heller ikke nett — bare dette
 * kallet, med og uten kart.
 *
 * @param {{lat:number,lon:number}|null} ll
 * @param {{kart?:object|null}} [o] søm for prøven; `kart` overstyrer
 *   modulens eget `_arrMap` så begge tilfellene kan kjøres uten en skjerm.
 * @returns {Promise<{vær:string, steder:string}>} hva hver seksjon endte på.
 */
/* FORSØKENE, TELT PER SEKSJON.
 *
 * Nullstilles når ankomsten bygges på nytt (`_destroyArrMap`), så en ny
 * reise starter med blanke ark framfor å arve forrige turs oppgitthet. */
let _forsøk = { 'v\u00e6r': 0, steder: 0 };

/**
 * Prøv igjen, med en slutt.
 *
 * Et tidsavbrudd gjør at en hengende forespørsel SIER fra. Det gjør den ikke
 * besvart. Så et kort nettverksfall — en tunnel, et bytte av basestasjon —
 * skal leges av seg selv, uten at du trenger å ta opp telefonen.
 *
 * Stigen tar slutt etter tre: Overpass er en delt dugnadstjeneste, og en app
 * som maser blir utestengt. Da hjelper det ingen at den var ivrig.
 */
function _prøvIgjen(emne, ll) {
  const ms = nesteForsøk(_forsøk[emne] || 0);
  if (ms == null) return;
  _forsøk[emne] = (_forsøk[emne] || 0) + 1;
  setTimeout(() => {
    // Reisen kan ha endt, eller ankomsten flyttet seg, mens vi ventet.
    if (!_arrLL || _arrLL.lat !== ll.lat || _arrLL.lon !== ll.lon) return;
    _arrivalSections(ll);
  }, ms);
}

export function _arrivalSections(ll, o) {
  if (o && 'kart' in o) _arrMap = o.kart;

  if (!ll) {
    // Den ene grenen som alt var ærlig — men bare for været. Stedene ble
    // hoppet over og sto igjen på «laster …»: samme stillhet, annet sted.
    _arrWeather = { _err: true };
    _nearbyPlaces = { _err: true };
    _updateWeatherSection();
    _updatePlacesSection();
    return Promise.resolve({ 'v\u00e6r': 'feilet', steder: 'feilet' });
  }

  // ALDRI TO KART SAMTIDIG. Ankomstkartet hører til ankomsten; bygget her
  // sto det fra avgang, 220 px av en skjerm du bruker til noe annet.
  // Koordinatene huskes, og kartet bygges når avstigningen nærmer seg.
  _arrLL = ll;
  if (!(o && 'kart' in o)) _maybeInitArrMap();
  _addBikeMarkers(ll);

  const vær = fetchWeather(ll.lat, ll.lon)
    .then(w => { _arrWeather = w; _updateWeatherSection(); return 'ok'; })
    .catch(() => {
      _arrWeather = { _err: true }; _updateWeatherSection();
      _prøvIgjen('v\u00e6r', ll);
      return 'feilet';
    });

  _placesLL = ll;
  if (!_placesCat) _placesCat = timeCategory();
  // Update pill highlights in place — avoids destroying the already-initialized map
  const activeCatIdx = PLACE_CATS.indexOf(_placesCat);
  document.querySelectorAll('.hn-place-cat').forEach((b, i) => b.classList.toggle('active', i === activeCatIdx));
  const lbl = document.getElementById('hn-places-label');
  if (lbl) lbl.textContent = _placesCat.emoji + ' ' + _placesCat.label;

  /* `.catch(() => {})` STO HER, HELT TOM.
   *
   * `places.js` tar seg bryet med å skille en feil fra et tomt svar — den
   * kaster «all place sources failed» — og kallestedet kastet skillet. Selv
   * en ren avvisning ble til «laster steder…» for alltid. */
  const steder = fetchNearbyPlaces(ll.lat, ll.lon, _placesCat.amenities)
    .then(p => { _nearbyPlaces = p; _updatePlacesSection(); return 'ok'; })
    .catch(() => {
      _nearbyPlaces = { _err: true }; _updatePlacesSection();
      _prøvIgjen('steder', ll);
      return 'feilet';
    });

  return Promise.all([vær, steder]).then(([v, s]) => ({ 'v\u00e6r': v, steder: s }));
}

export function stopTracking() {
  if (intervals.track) { clearInterval(intervals.track); intervals.track = null; }
  if (_arrBoardInterval) { clearInterval(_arrBoardInterval); _arrBoardInterval = null; }
}

function _fetchTrack() {
  if (!state.jny || !state.jny.legs || !state.jny.legs.length) return;
  const now = Date.now();
  const cs = computeState(now);
  if (cs.phase === 'arrived') return;

  // During platform phase fetch the next leg; while riding fetch current leg
  const activeIdx = cs.phase === 'platform' ? cs.next : cs.i;
  const leg = state.jny.legs[activeIdx];
  if (!leg || !leg.journeyId) return;

  fetchTrack(leg.journeyId)
    .then(res => {
      // The answer arrived. That is the fact worth recording — it is true even
      // when the journey has no calls to give, and it is what separates «in
      // time» from «no news since 08:12».
      _trackAt = res.fetchedAt; _trackFail = 0;
      const calls = res.calls;
      if (!calls) { renderTrack(); return; }
      leg.stops = calls;
      // Is the run you are on still running? Asked of the two calls that are
      // yours, boarding and alighting — see legCancelled.
      const cx = legCancelled(calls, leg.fromStation, leg.toStation);
      leg.cancelled = cx.cancelled;
      leg.cancelledAt = cx.at;
      // Update arrival time for this leg
      const d = findArr(calls, leg.toStation, { etter: leg.fromStation, id: leg.toStopId, etterId: leg.fromStopId });
      if (d) {
        const t = d.expectedArrivalTime || d.aimedArrivalTime;
        if (t) {
          leg.arrTime = { time: t, clk: clk(t) };
          if (activeIdx === state.jny.legs.length - 1)
            state.jny.arrival = { time: t, clk: clk(t) };
          logMsg('leg' + activeIdx + ' ank ' + clk(t), 'ok');
        }
      }
      // During platform phase, refresh depTime from live calls
      if (cs.phase === 'platform' && leg.fromStation) {
        const depStop = findArr(calls, leg.fromStation);
        if (depStop) {
          const dt = depStop.expectedDepartureTime || depStop.aimedDepartureTime;
          if (dt) leg.depTime = { time: dt, clk: clk(dt) };
        }
      }
      renderTrack();
    })
    .catch(err => {
      // Counted, then rendered. Logging alone is what made this screen silent:
      // logMsg writes to a panel the reader has no way to open on a phone.
      _trackFail++;
      logMsg('track ✗ ' + err.message, 'err');
      renderTrack();
    });

  // Pre-fetch all remaining legs while riding so cards show stops immediately,
  // and refresh their dep/arr times from live data — without this, a delay on
  // the current leg leaves later legs showing their stale as-boarded times
  // (e.g. a transfer departure shown as earlier than the current leg's arrival).
  if (cs.phase === 'riding') {
    for (let j = cs.i + 1; j < state.jny.legs.length; j++) {
      const nxt = state.jny.legs[j];
      if (nxt && nxt.journeyId) {
        fetchTrack(nxt.journeyId)
          .then(res => {
            const calls = res.calls;
            if (!calls) return;
            nxt.stops = calls;
            // A later leg cancelled is news you can still act on — it is why
            // this prefetch exists at all.
            const cx = legCancelled(calls, nxt.fromStation, nxt.toStation);
            nxt.cancelled = cx.cancelled;
            nxt.cancelledAt = cx.at;
            if (nxt.fromStation) {
              const depStop = findArr(calls, nxt.fromStation);
              const dt = depStop && (depStop.expectedDepartureTime || depStop.aimedDepartureTime);
              if (dt) {
                nxt.depTime = { time: dt, clk: clk(dt) };
                if (!nxt._aimedDepTime && depStop.aimedDepartureTime) nxt._aimedDepTime = depStop.aimedDepartureTime;
              }
            }
            if (nxt.toStation) {
              const arrStop = findArr(calls, nxt.toStation, { etter: nxt.fromStation, id: nxt.toStopId, etterId: nxt.fromStopId });
              const at = arrStop && (arrStop.expectedArrivalTime || arrStop.aimedArrivalTime);
              if (at) {
                nxt.arrTime = { time: at, clk: clk(at) };
                if (j === state.jny.legs.length - 1) state.jny.arrival = { time: at, clk: clk(at) };
              }
            }
            renderTrack();
          })
          .catch(() => {});
      }
    }
  }
}

window._simBytt = function(minsFromNow) {
  if (!state.jny || !state.jny.legs || !state.jny.legs.length) return;
  const t = new Date(Date.now() + minsFromNow * 60000);
  const ts = { time: t.toISOString(), clk: pad(t.getHours()) + ':' + pad(t.getMinutes()) };
  state.jny.legs[0].arrTime = ts;
  if (minsFromNow <= 0) _fetchTrack();
  renderTrack();
};

window._simEtterBytt = function() {
  if (!state.jny || !state.jny.legs || state.jny.legs.length < 2) return;
  const t = new Date(Date.now() - 1000);
  const ts = { time: t.toISOString(), clk: pad(t.getHours()) + ':' + pad(t.getMinutes()) };
  state.jny.legs[0].arrTime = ts;
  // Also set leg 1 depTime to past so we skip platform-waiting
  state.jny.legs[1].depTime = ts;
  _fetchTrack();
  renderTrack();
};

/**
 * Kartet åpnes fra stripen, og da i full høyde.
 *
 * Hviletilstanden er ingen kart: reisestripen svarer på «hvor er jeg på
 * linja» på 61 px. Trenger du terrenget, skal du få det stort — ikke som en
 * 220 px stripe grå flate som verken orienterer eller lar seg lese.
 */
function _brukUnderveisFokus(allPts) {
  if (!_tMap) return;
  _tProg = true;
  try {
    // STEG (v1.218.228): kartet tar over igjen; neste tikk rammer inn steget.
    if (_tKartFokus === 'steg') { _tUserMoved = false; _tSteg = null; _tegnUnderveisFokus(); return; }
    if (_tKartFokus === 'oversikt') {
      _tUserMoved = false;
      if (allPts && allPts.length) ramme(_tMap, allPts, ZOOM.NÆRHET, { animer: true });
      _tegnUnderveisFokus(); return;
    }
    const legs = (state.jny && state.jny.legs) || [];
    const leg = legs.find(l => l && l.stops && l.stops.length) || null;
    const st = leg ? _legRouteStops(leg) : [];
    const sp = st.length ? placeLL(callPlace(st[st.length - 1])) || quayLatLon(st[st.length - 1].quay) : null;
    const r = fokusRamme(_tKartFokus, underveisFokusData(hvorErDu().ll, sp));
    _tegnUnderveisFokus(r && r.ukjent);
    if (!r) return;
    _tUserMoved = true;
    if (r.pts.length === 1) { _tMap.setView(r.pts[0], r.maksZoom); return; }
    const vf = verktøyFlate(_tMap);
    const side = vf && vf.r.width ? Math.round(vf.r.width + 24) : 40;
    const venstre = lastHånd() === 'venstre';
    _tMap.fitBounds(L.latLngBounds(r.pts), { paddingTopLeft: [venstre ? side : 40, 40], paddingBottomRight: [venstre ? 40 : side, 40], maxZoom: r.maksZoom });
  } finally { _tProg = false; }
}
function _tegnUnderveisFokus(ukjent) {
  if (!_tMap) return;
  settVerktøy(_tMap, 'fokus', { ikon: FOKUS_IKON[_tKartFokus], tekst: fokusTekst(_tKartFokus, false).replace(/^\S+\s/, '') + (ukjent ? ' · spor ukjent' : ''),
    merket: !!ukjent, aktiv: _tKartFokus !== 'oversikt' });
}
window._invalidateTrackMap = () => { try { if (_tMap) _tMap.invalidateSize(); } catch { /* */ } };
window._toggleTrackMap = () => {
  if (UNDERVEIS_KART_ALLTID) return;   // alltid synlig (v1.218.154)
  _tMapOpen = !_tMapOpen;
  // Q4 fra v1.156.0: er stripen nok, eller åpner du kartet likevel? Ett
  // trykk, ett svar — og det er leseren som svarer, ikke jeg.
  logEvent('kart', { handling: _tMapOpen ? 'åpnet' : 'lukket' });
  renderTrack();
  const el = document.getElementById('t-map');
  const wrap = document.getElementById('t-map-wrap');
  if (_tMapOpen && el && wrap) {
    wrap.style.display = 'block';
    el.classList.add('expanded');
    document.documentElement.classList.add('map-open');
    setTimeout(() => { if (_tMap) _tMap.invalidateSize(); }, 320);
  } else {
    if (el) el.classList.remove('expanded');
    document.documentElement.classList.remove('map-open');
  }
  // Hintet i stripen snus, så den sier hva et nytt trykk gjør.
  const hint = document.querySelector('#j-strip .js-map-hint');
  if (hint) hint.textContent = _tMapOpen ? '✕ lukk' : '⤢ kart';
  const strip = document.getElementById('j-strip');
  if (strip) strip.setAttribute('aria-label',
    _tMapOpen ? 'Lukk kartet over reisen' : 'Vis kartet over reisen');
};

window._expandStops = (idx) => { expanded[idx] = !expanded[idx]; renderTrack(); };
