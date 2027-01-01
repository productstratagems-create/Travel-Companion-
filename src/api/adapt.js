import { haver } from '../haversine.js';
import { varighetTekst } from '../ui/fmt.js';
import { decodePolyline } from '../ui/polyline.js';
import { normMode } from './stopCats.js';
// Quays carry their own coordinates (the actual platform), distinct from
// their stopPlace's centroid. Prefer the quay-level point when present so
// map markers land on the platform rather than the station's middle.
export function quayLatLon(quay) {
  if (!quay) return null;
  if (quay.latitude != null && quay.longitude != null) {
    return { lat: quay.latitude, lon: quay.longitude };
  }
  const sp = quay.stopPlace;
  if (sp && sp.latitude != null && sp.longitude != null) {
    return { lat: sp.latitude, lon: sp.longitude };
  }
  return null;
}

/**
 * A leg's real alignment, decoded once.
 *
 * Every transit line on every map was a chord between platform coordinates —
 * it cut across ridges, crossed water, and ignored every curve the train
 * actually takes. OTP hands back the true geometry on the leg; this decodes
 * it and caches the result on the leg object, because the render loop runs at
 * 1 Hz and a full metro alignment is a few thousand points.
 *
 * Returns null whenever there is nothing usable, which is the signal for
 * every caller to fall back to stop-to-stop points exactly as before.
 */
export function legShape(leg) {
  if (!leg) return null;
  if (leg._shape !== undefined) return leg._shape;
  // Two shapes of leg reach here: a raw OTP leg carrying pointsOnLink, and a
  // journey leg that persisted the encoded string as `shape`.
  const enc = (leg.pointsOnLink && leg.pointsOnLink.points) || leg.shape;
  const pts = enc ? decodePolyline(enc, 5) : [];
  // One point is not a line, and would draw nothing at all.
  leg._shape = pts.length >= 2 ? pts : null;
  return leg._shape;
}

/**
 * The three points a multi-leg journey is actually about.
 *
 * Reported with a screenshot of the board map: «Måten multi-stopps reiser
 * tegnes opp i kart er uklart og vanskelig å tyde. Både linjene og prikken.»
 *
 * The journey was Mortensrud → Ljan with one change, bus 73 onto bus 81. Both
 * are RUT buses, so both corridors were drawn in the same red with the same
 * dash pattern — one unbroken string across the map with NO VISIBLE SEAM. The
 * change, which is the one thing on a two-leg trip you can get wrong, was not
 * drawn at all. Neither was where you get on, nor where you get off.
 *
 * Six symbols were on that map and none of them said this. So this names the
 * three, from the legs the board already has:
 *
 *   board   where you get on, the first transit leg's origin
 *   change  every place you leave one vehicle or board the next
 *   alight  where you get off for good, the last transit leg's destination
 *
 * FOOT LEGS MAKE NO POINTS OF THEIR OWN. A walk between two buses is already
 * drawn as a walking line, and marking both its ends as well would put three
 * markers on one change. But when the walk moves you to a DIFFERENT place, the
 * two ends are two different facts — «get off here» and «get on there» — so
 * both are kept, and `NEAR_M` is what decides whether they are one place.
 *
 * Pure, so «which points, in which order» is testable without a map.
 *
 * @param {Array} legs  a journey's legs, walks included (`_allLegs`)
 * @returns {Array<{kind: 'board'|'change'|'alight', lat: number, lon: number,
 *                  name: string}>}
 */
/**
 * Hvor en etappe starter og slutter — det eneste stedet appen leser det.
 *
 * OTP oppgir det på etappen selv. `doBoard` satte det fra RUTA i stedet —
 * `dir.from`, `dir.to` og forrige byttes avstigning — og de er like bare når
 * ingen gangeetappe står imellom. Når én gjør det, er navnet et kjøretøyet
 * aldri kaller ved, og `track.js` slår opp nettopp disse navnene for å finne
 * ankomsten, innstillingen og «gå av nå». Se tests/flereEtapper.test.js.
 *
 * @returns {{fra:string|null, til:string|null}}
 */
export function legEnds(leg) {
  // Stoppestedets id når spørringen fikk lov å be om den (`ider`-trinnet i
  // `fetchTrip`), ellers null — og da matches det på navn som før.
  const id = p => (p && p.quay && p.quay.stopPlace && p.quay.stopPlace.id) || null;
  return {
    fra: (leg && leg.fromPlace && leg.fromPlace.name) || null,
    til: (leg && leg.toPlace && leg.toPlace.name) || null,
    fraId: id(leg && leg.fromPlace),
    tilId: id(leg && leg.toPlace),
  };
}

/** Minutter mellom to ISO-tider, avrundet; null når en mangler. */
function _min(a, b) {
  if (!a || !b) return null;
  return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));
}

/**
 * Gangen mellom hver kjøretøyetappe, i minutter — null der det ikke går noen.
 *
 * Fra `_allLegs`, der gangeetappene står; `legs` har dem filtrert bort. Samme
 * regel som `_alightWalkMins`: OTP har alt brukt leserens gangfart.
 */
function _gangMellom(alle) {
  const ut = [];
  let gang = null;
  let sett = false;
  for (const l of alle) {
    if (!l) continue;
    if (l.mode === 'foot') {
      // Gange FØR første kjøretøy telles her også — men `gang` nullstilles
      // ved første kjøretøyetappe, før noe legges i `ut`, så den blir aldri
      // et bytte. En egen vakt for det ble prøvd og var død kode: mutanten
      // som fjernet den kunne ikke endre ett eneste svar.
      const m = _min(l.expectedStartTime || l.aimedStartTime, l.expectedEndTime || l.aimedEndTime);
      gang = (gang || 0) + (m || 0);
      continue;
    }
    if (sett) ut.push(gang);
    sett = true;
    gang = null;
  }
  return ut;
}

const NEAR_M = 60;

export function journeyPoints(legs) {
  const transit = (legs || []).filter(l => l && l.mode !== 'foot');
  if (!transit.length) return [];

  const at = (place, kind) => {
    if (!place || place.latitude == null || place.longitude == null) return null;
    return { kind, lat: place.latitude, lon: place.longitude, name: place.name || '' };
  };

  const out = [];
  const push = (p) => {
    if (!p) return;
    const last = out[out.length - 1];
    // Two names for one place: getting off and getting on at the same
    // interchange is ONE marker, not two stacked on each other.
    if (last && _closeM(last.lat, last.lon, p.lat, p.lon) < NEAR_M) {
      // The later kind wins, so a change is never demoted back to a board.
      if (last.kind === 'board' && p.kind === 'change') return;
      last.name = last.name || p.name;
      return;
    }
    out.push(p);
  };

  push(at(transit[0].fromPlace, 'board'));
  for (let i = 1; i < transit.length; i++) {
    push(at(transit[i - 1].toPlace, 'change'));
    push(at(transit[i].fromPlace, 'change'));
  }
  push(at(transit[transit.length - 1].toPlace, 'alight'));
  return out;
}

/**
 * Meter mellom to punkter.
 *
 * DEN FJERDE KOPIEN. Kommentaren her sa «its own little haversine so adapt.js
 * stays a leaf … geo.js imports state and the net» — samme begrunnelse som de
 * tre andre hadde, hver for seg. Fire steder med samme gode grunn er fortsatt
 * fire steder. `haversine.js` importerer ingenting, så grunnen holder uten
 * kopien.
 *
 * Issuet sa tre. Testen fant den fjerde.
 */
const _closeM = haver;

/**
 * Why the last batch of patterns was dropped.
 *
 * Six paths return null here, and the board reported only a count — so a
 * discarded journey was invisible except as a number. Each one now says which
 * rule rejected it, which is the difference between "1 forkastet" and "1
 * forkastet: bytte uten navn".
 */
let _reasons = [];
export function takeDropReasons() {
  const out = _reasons;
  _reasons = [];
  return out;
}
function drop(reason) {
  _reasons.push(reason);
  if (_reasons.length > 40) _reasons.shift();
  return null;
}

/**
 * What the row says under the line badge, and whether to admit a walk.
 *
 * Reported: a board with destination "Aker brygge, Oslo" — a place, not a
 * stop — showed a metro line 3 row reading "Aker brygge". Line 3 does not go
 * there; you ride to Nationaltheatret and walk. The row was printing
 * `frontText`, which `adaptTripPattern` sets from the last leg INCLUDING the
 * final walk.
 *
 * The heading above the list already names the destination, so repeating it
 * on every row was both wrong and redundant. What differs BETWEEN rows — and
 * what you need while sitting on the train — is which stop you get off at.
 * In the reported case that is exactly what separated the metro row from the
 * bus 74 → tram 12 row: the tram runs all the way, the metro does not, and
 * the two rows looked identical.
 *
 * No minute threshold. The rule is structural: if the journey ends on foot
 * somewhere with another name, we name the stop. A threshold would have let
 * a two-minute walk go on lying.
 */
export function _rowDest(c) {
  const front = (c && c.destinationDisplay && c.destinationDisplay.frontText) || '';
  const alight = (c && c._alightName) || '';
  // null means "does not end on foot"; 0 means "it does, but briefly".
  const walk = c ? c._alightWalkMins : null;
  const endsOnFoot = walk !== null && walk !== undefined;
  const offEarlier = endsOnFoot && !!alight && alight !== front;
  return { text: offEarlier ? alight : front, walkMins: offEarlier ? walk : 0 };
}

export function adaptTripPattern(tp) {
  try {
    if (!tp || !tp.legs) return drop('uten bein');
    // Normalised once, at the door. `leg.mode === 'bus'` is compared for in
    // eleven places downstream — snapping distance, vehicle labels, mode
    // pills — and every one of them means "a bus" in the sense a person
    // means it. An express coach is a bus; Transmodel is the only party that
    // disagrees. A shallow copy, because tp.legs belongs to the response.
    const all = tp.legs.map(l => (l && l.mode === 'coach' ? { ...l, mode: 'bus' } : l));
    tp = { ...tp, legs: all };
    const legs = all.filter(l => l.mode !== 'foot');
    // OTP routinely offers a walk-only itinerary when the destination is
    // close. It is not a departure, but it does consume one of the twelve
    // slots we asked for — worth seeing in the record.
    if (!legs.length) return drop('kun gange');
    const first = legs[0], last = legs[legs.length - 1];
    const firstDepTime = first.fromEstimatedCall
      ? (first.fromEstimatedCall.expectedDepartureTime || first.fromEstimatedCall.aimedDepartureTime)
      : (first.expectedStartTime || first.aimedStartTime);
    if (!firstDepTime) return drop('uten avgangstid');
    if (!last.toPlace || !last.toPlace.name) return drop('siste bein uten navn');
    const lastAny = tp.legs[tp.legs.length - 1];
    if (lastAny.mode !== 'foot' && (!lastAny.toPlace || !lastAny.toPlace.name)) return drop('siste bein uten navn');
    const gangMellom = _gangMellom(all);
    const transfers = legs.slice(0, -1).map((leg, i) => ({
      /* TO STEDER, IKKE ETT. `at` var der du går AV, mens `platform` og
       * `frontText` under er fra etappen du går PÅ. Ved et bytte med gange
       * imellom er det to stoppesteder — og raden sa «bytt på
       * Jernbanetorget · spor 13», der spor 13 står på Oslo S. */
      av:        legEnds(leg).til,
      på:        legEnds(legs[i + 1]).fra,
      /* BLI SITTENDE, OG GARANTERT. Fra `interchangeTo` på etappen du går
       * AV — byttet hører til den. `false` både når OTP sier nei og når
       * feltet ikke ble spurt om; skjermen skal da oppføre seg som før. */
      blisittende: !!(leg.interchangeTo && leg.interchangeTo.staySeated),
      garantert:   !!(leg.interchangeTo && leg.interchangeTo.guaranteed),
      gåMin:     gangMellom[i] == null ? null : gangMellom[i],
      // Alias for `av`. Lesere fra før denne utgaven bruker navnet, og det
      // betyr fortsatt det samme: der du går av.
      at:        legEnds(leg).til,
      platform:  (legs[i+1].fromEstimatedCall && legs[i+1].fromEstimatedCall.quay && legs[i+1].fromEstimatedCall.quay.publicCode) || null,
      frontText: (legs[i+1].fromEstimatedCall && legs[i+1].fromEstimatedCall.destinationDisplay && legs[i+1].fromEstimatedCall.destinationDisplay.frontText) || null,
      depTime:   (legs[i+1].fromEstimatedCall && (legs[i+1].fromEstimatedCall.expectedDepartureTime || legs[i+1].fromEstimatedCall.aimedDepartureTime))
                 || legs[i+1].expectedStartTime || legs[i+1].aimedStartTime || null,
    }));
    if (transfers.some(t => !t.at)) return drop('bytte uten navn');
    return {
      expectedDepartureTime: firstDepTime,
      aimedDepartureTime:    first.fromEstimatedCall ? first.fromEstimatedCall.aimedDepartureTime : (first.aimedStartTime || firstDepTime),
      realtime:              first.fromEstimatedCall ? first.fromEstimatedCall.realtime : false,
      // NOT a hardcoded false any more.
      //
      // It was one, from the first version of this adapter, because nothing in
      // the trip query ever asked — so every trip-search result claimed to be
      // running, including the ones that are not. A departure the board shows
      // as innstilt was shown here as ordinary. v1.106.0 asks for it on
      // `fromEstimatedCall` and reads the answer: the call you BOARD at is the
      // one whose cancellation makes this row useless to you.
      cancellation:          !!(first.fromEstimatedCall && first.fromEstimatedCall.cancellation),
      /* OG OM REISEN HENGER SAMMEN.
       *
       * `cancellation` over er påstigningen din, og tavla stryker raden på
       * den. Men `fromEstimatedCall{cancellation}` hentes for HVER etappe,
       * og bare den første ble lest: en innstilt videreforbindelse sto i
       * svaret og nådde aldri skjermen.
       *
       * Et eget felt og ikke en utvidelse av `cancellation`, fordi det er et
       * annet faktum: avgangen du går på GÅR. Å stryke den ville vært like
       * usant som å tie om bruddet. `{etappe, sted}` — hvilken etappe, og
       * hvor den ryker — så skjermen kan si det med navn. */
      _brudd:                (() => {
        for (let i = 0; i < legs.length; i++) {
          const l = legs[i];
          if (i > 0 && l.fromEstimatedCall && l.fromEstimatedCall.cancellation) {
            return { etappe: i, sted: legEnds(l).fra };
          }
          if (l.toEstimatedCall && l.toEstimatedCall.cancellation) {
            return { etappe: i, sted: legEnds(l).til };
          }
        }
        return null;
      })(),
      destinationDisplay:    { frontText: lastAny.toPlace.name || last.toPlace.name },
      // LINJAS RETNING (v1.218.35): skiltet på kjøretøyet, «Kolsås» — ikke
      // målet ditt. Avgangsdetaljene viste «3 Jernbanetorget», som ingen
      // T-bane har på fronten. Hentet allerede (queries.js), aldri tatt vare på.
      _retning:              (first.fromEstimatedCall && first.fromEstimatedCall.destinationDisplay
                              && first.fromEstimatedCall.destinationDisplay.frontText) || null,
      // Belegg fra Entur for avgangen du går på, når det finnes.
      _belegg:               (first.fromEstimatedCall && first.fromEstimatedCall.occupancyStatus) || null,
      quay:                  { publicCode: (first.fromEstimatedCall && first.fromEstimatedCall.quay && first.fromEstimatedCall.quay.publicCode) || '?' },
      serviceJourney: {
        id:   first.serviceJourney && first.serviceJourney.id,
        line: first.serviceJourney && first.serviceJourney.line,
        estimatedCalls: (first.serviceJourney && first.serviceJourney.estimatedCalls) || [],
      },
      // Where you get OFF. The app has always shown the boarding platform and
      // never this one, even though it rides along in the same response.
      _arrQuay:          (last.toEstimatedCall && last.toEstimatedCall.quay
                          && last.toEstimatedCall.quay.publicCode) || null,
      // Og NÅR du er av (v1.218.820): ankomsten på siste kjøretøyetappe, ikke sluttiden etter en gåtur (`_finalArrival`).
      _alightArrival:    (last.toEstimatedCall && (last.toEstimatedCall.expectedArrivalTime || last.toEstimatedCall.aimedArrivalTime)) || null,

      // Where you get off, BY NAME — and how long you then walk.
      //
      // `frontText` above is where the JOURNEY ends, walk included. When the
      // destination is a place rather than a stop ("Aker brygge") that is
      // somewhere the vehicle does not go, and the board printed it beside
      // the line badge: metro 3 → Aker brygge, which the metro does not do.
      //
      // The honest name was already here, one variable away: `last` is the
      // final TRANSIT leg, so `last.toPlace.name` is the platform you step
      // onto. It is added beside `frontText` rather than replacing it,
      // because the live stop-board path uses that same field for the real
      // front text of the vehicle, and adapt.test.js pins today's value.
      //
      // `_alightWalkMins` is null when the journey does not end on foot —
      // distinct from 0, which means "it does, but it rounds to nothing".
      // The reader of this decides what to show; the adapter only reports.
      _alightName:       last.toPlace.name,
      /* OG GANGEN I STARTEN (v1.218.16). Rapportert: «Olasrudveien er ikke en
       * holdeplass på denne ruten, men appen later som om den er det.» OTP
       * svarte gange 429 m til Mortensrud, så 74 fra spor E — og gangen ble
       * filtrert bort over, så raden sto under Olasrudveien med Mortensruds
       * spor. Samme form som gangen på slutten: stedet og minuttene (OTP har
       * brukt din ganghastighet), og når du må gå. null når du går på der du er. */
      _gåTil:            (() => {
        const f = all[0];
        // Bare navnet avgjør. Er første etappe ikke gange, er den selve
        // kjøretøyet og navnene like — en egen sjekk av `mode` kunne aldri
        // utgjøre en forskjell (mutasjonstesten viste det).
        if (!f) return null;
        const navn = first.fromPlace && first.fromPlace.name;
        const fra = f.fromPlace && f.fromPlace.name;
        if (!navn || navn === fra) return null;
        const a = f.expectedStartTime || f.aimedStartTime;
        const b = f.expectedEndTime || f.aimedEndTime;
        const min = a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)) : null;
        return { navn, min, startTid: a || null };
      })(),
      _alightWalkMins:   (() => {
        if (lastAny.mode !== 'foot') return null;
        const a = lastAny.expectedStartTime || lastAny.aimedStartTime;
        const b = lastAny.expectedEndTime || lastAny.aimedEndTime;
        if (!a || !b) return null;
        // OTP has already applied the reader's own walking speed to this leg
        // (walkSpeed goes out with every trip query), so the minutes are
        // theirs, not a second guess at them.
        return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));
      })(),
      _toLat:            last.toPlace && last.toPlace.latitude,
      _toLon:            last.toPlace && last.toPlace.longitude,
      _allLegs:          tp.legs,
      _legs:             legs,
      _isTransfer:       legs.length > 1 || lastAny.mode === 'foot',
      _transfers:        transfers,
      _transferAt:       transfers.length ? transfers[0].at : null,
      _transferPlatform: transfers.length ? transfers[0].platform : null,
      _transferFrontText: transfers.length ? transfers[0].frontText : null,
      // «Også via»: reisen kom fra via-spørringen (navnet på stoppet), ellers null.
      _via:              tp._via || null,
      _finalArrival:     (() => {
        if (lastAny.toEstimatedCall) {
          return lastAny.toEstimatedCall.expectedArrivalTime || lastAny.toEstimatedCall.aimedArrivalTime;
        }
        if (lastAny.expectedEndTime || lastAny.aimedEndTime) {
          return lastAny.expectedEndTime || lastAny.aimedEndTime;
        }
        if (last.toEstimatedCall) {
          return last.toEstimatedCall.expectedArrivalTime || last.toEstimatedCall.aimedArrivalTime;
        }
        return firstDepTime ? new Date(new Date(firstDepTime).getTime() + tp.duration * 1000).toISOString() : null;
      })(),
      _durationMins:     Math.round(tp.duration / 60),
    };
  } catch (err) {
    // Dropping a pattern silently made a whole class of "missing departure"
    // bugs invisible; surface it in the debug log at least.
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('adaptTripPattern dropped a pattern:', err && err.message);
    }
    return drop('feil: ' + ((err && err.message) || 'ukjent'));
  }
}

/**
 * NÅR DU MÅ GÅ fra stoppet ditt (v1.218.16, flyttet hit i v1.218.17 så Tavla
 * og avgangsdetaljene leser ÉN definisjon). Starter reisen med gange til et
 * annet stopp, er det fotetappens start — ikke kjøretøyets avgang.
 */
export function påstigningTs(c) {
  const t = c && c._gåTil && c._gåTil.startTid;
  return t ? new Date(t).getTime() : new Date(c.expectedDepartureTime).getTime();
}

/** «gå 5 min til Mortensrud», eller null når du går på der du er. */
export function gåTilTekst(c) {
  const g = c && c._gåTil;
  if (!g || !g.navn) return null;
  return 'gå ' + (g.min != null ? varighetTekst(g.min) + ' ' : '') + 'til ' + g.navn;
}
