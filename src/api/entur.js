import config from '../config.js';
import { enturFetch } from './http.js';
import { arrBoardGQL, boardGQL, boardTruncated, nextBoardAsk, NEXT_DEPARTURE_HORIZON_MINS, inflightGQL, journeyGQL, normJid, shapeGQL, SHAPE_RUNGS, trackGQL, tripGQL } from './queries.js';
import { quayLatLon } from './adapt.js';
import { medTjenestedato } from './tjenestedato.js';
import { decodePolyline } from '../ui/polyline.js';
import { addSituation, collectStopSituations } from './situations.js';
import { logMsg, setDot } from '../ui/log.js';
import { noteLookbackLost } from './diagnose.js';
import { loadWalkSpeed, focusParam } from '../geo.js';
import { tavlaModuser } from '../tavlaModuser.js';
import { SPEED_MPN } from '../walkSpeed.js';
import { viaKjede } from '../viaKjede.js';
import { matBasseng } from './kandidatBasseng.js';
/* AVLEDET, IKKE SKREVET OM IGJEN.
 *
 * Dette sto som `{ rolig: 41.67 / 60, … }` — de samme tre tallene som
 * `SPEED_MPN` alt er navnet på, tastet inn på nytt. Entur vil ha meter per
 * sekund og appen tenker i meter per minutt; det er en enhetsomregning, og
 * en omregning er noe man gjør med navnet, ikke med tallene bak det. */
const WALK_MPS = Object.fromEntries(
  Object.entries(SPEED_MPN).map(([k, mpm]) => [k, mpm / 60]));

let boardController = null;
let tripController = null;

// One list, in stopCats.js. This file used to keep its own, and the two
// disagreed: ferry quays and multimodal hubs were findable by typing their
// name and invisible when you stood next to them.
export { TRANSIT_CATS as TRANSIT_CAT } from './stopCats.js';
import { TRANSIT_CATS as TRANSIT_CAT } from './stopCats.js';
import { rankPlaces } from './rankPlaces.js';

export function resolveStop(dir, signal) {
  // Prefer the stop id. Passing coordinates instead makes OTP run a foot-access
  // search and add walking time to the platform, which silently drops departures
  // it judges unreachable — the user loses the very next one. This app already
  // computes and shows its own walk time and reachability, so letting OTP also
  // subtract it double-counts, and it hides options rather than flagging them.
  // Coordinates remain the fallback for origins that aren't transit stops.
  if (dir.stopId) return Promise.resolve(dir.stopId);
  if (dir._fromLat && dir._fromLon) return Promise.resolve({ lat: dir._fromLat, lon: dir._fromLon });
  if (!dir.geo) return Promise.reject(new Error('Mangler avgangssted'));
  return enturFetch(config.api.geocoder + '?text=' + encodeURIComponent(dir.geo) + '&size=10&layers=venue' + focusParam(), { signal })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(json => {
      const ff = ((json && json.features) || [])
        .filter(f => (f.properties.category || []).some(c => TRANSIT_CAT.includes(c)));
      const q = dir.geo.toLowerCase();
      const m = ff.find(f =>
        (f.properties.category || []).indexOf('metroStation') !== -1
        && (f.properties.label || '').toLowerCase().indexOf(q) !== -1
      ) || ff.find(f => (f.properties.label || '').toLowerCase().indexOf(q) !== -1);
      if (m) {
        dir.stopId = m.properties.id;
        dir._fromLat = m.geometry.coordinates[1];
        dir._fromLon = m.geometry.coordinates[0];
        logMsg('stop: ' + dir.from + ' = ' + dir.stopId, 'ok');
        return dir.stopId;
      }
      // Not a transit stop — fall back to a general place/address lookup so
      // trip planning can still start from these coordinates.
      return geocodePlace(dir.geo, signal).then(results => {
        if (!results.length) throw new Error('Fant ikke ' + dir.geo);
        dir._fromLat = results[0].lat;
        dir._fromLon = results[0].lon;
        logMsg('sted: ' + dir.from + ' = ' + dir._fromLat + ',' + dir._fromLon, 'ok');
        return { lat: dir._fromLat, lon: dir._fromLon };
      });
    });
}

export function resolveToStop(dir, signal) {
  if (dir.toStopId) return Promise.resolve(dir.toStopId);
  return enturFetch(config.api.geocoder + '?text=' + encodeURIComponent(dir.toGeo) + '&size=10&layers=venue' + focusParam(), { signal })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(json => {
      const ff = ((json && json.features) || [])
        .filter(f => (f.properties.category || []).some(c => TRANSIT_CAT.includes(c)));
      const q = dir.toGeo.toLowerCase();
      const m = ff.find(f =>
        (f.properties.category || []).indexOf('metroStation') !== -1
        && (f.properties.label || '').toLowerCase().indexOf(q) !== -1
      ) || ff.find(f =>
        ['busStation', 'onstreetBus'].some(c => (f.properties.category || []).indexOf(c) !== -1)
        && (f.properties.label || '').toLowerCase().indexOf(q) !== -1
      ) || ff.find(f => (f.properties.label || '').toLowerCase().indexOf(q) !== -1);
      if (!m) throw new Error('Fant ikke ' + dir.toGeo);
      dir.toStopId = m.properties.id;
      logMsg('stop: ' + dir.to + ' = ' + dir.toStopId, 'ok');
      return dir.toStopId;
    });
}

export function resolveViaStop(dir, signal) {
  if (dir.viaStopId) return Promise.resolve(dir.viaStopId);
  if (!dir.viaGeo) return Promise.resolve(null);
  return enturFetch(config.api.geocoder + '?text=' + encodeURIComponent(dir.viaGeo) + '&size=10&layers=venue' + focusParam(), { signal })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(json => {
      const ff = ((json && json.features) || [])
        .filter(f => (f.properties.category || []).some(c => TRANSIT_CAT.includes(c)));
      const q = dir.viaGeo.toLowerCase();
      const m = ff.find(f =>
        (f.properties.category || []).indexOf('metroStation') !== -1
        && (f.properties.label || '').toLowerCase().indexOf(q) !== -1
      ) || ff.find(f => (f.properties.label || '').toLowerCase().indexOf(q) !== -1);
      if (!m) throw new Error('Fant ikke via-stedet «' + dir.viaGeo + '» — velg et stopp fra forslagene');
      dir.viaStopId = m.properties.id;
      return dir.viaStopId;
    });
}

/**
 * @param {string} query
 * @param {object} [ctx] — {role, here, freq, now} for api/rankPlaces.js.
 *   Omitted, the order is exactly what it has always been: transit first,
 *   then Entur's own. So a caller that has no context costs nothing, and
 *   the ranking is opt-in per screen rather than a global behaviour change.
 */
export function geocodeDest(query, ctx) {
  return enturFetch(config.api.geocoder
    + '?text=' + encodeURIComponent(query)
    + '&size=10&layers=venue,address' + focusParam())
    .then(r => r.json())
    .then(json => {
      const mapped = ((json && json.features) || [])
        .filter(f => f.geometry && f.geometry.coordinates && f.geometry.coordinates[1])
        .map(f => {
          const isTransit = (f.properties.category || []).some(c => TRANSIT_CAT.includes(c));
          return {
            label:    f.properties.label || f.properties.name || '',
            id:       isTransit ? f.properties.id : null,
            lat:      f.geometry.coordinates[1],
            lon:      f.geometry.coordinates[0],
            category: f.properties.category || [],
          };
        });
      // Deduplicate by label: if a transit result (has id) and a venue result share
      // the same label, keep only the transit one. Transit results sort first.
      const seen = new Map();
      mapped.sort((a, b) => (b.id ? 1 : 0) - (a.id ? 1 : 0));
      const deduped = mapped.filter(r => {
        const key = r.label.toLowerCase();
        if (seen.has(key)) return false;
        seen.set(key, true);
        return true;
      });
      // Reordered, never filtered — the dedupe above is the only thing
      // allowed to drop a row.
      return ctx ? rankPlaces(deduped, { ...ctx, query }) : deduped;
    });
}

export function geocodePlace(query, signal) {
  return enturFetch(config.api.geocoder
    + '?text=' + encodeURIComponent(query)
    + '&size=8&layers=venue,address' + focusParam(), { signal })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(json => ((json && json.features) || [])
      .filter(f => f.geometry && f.geometry.coordinates && f.geometry.coordinates[1])
      .map(f => ({
        label:    f.properties.label || f.properties.name || '',
        lat:      f.geometry.coordinates[1],
        lon:      f.geometry.coordinates[0],
        category: f.properties.category || [],
      }))
    );
}

export function resolveToPlace(dir, signal) {
  if (dir.toStopId) return Promise.resolve(dir.toStopId);
  if (dir._toLat && dir._toLon) return Promise.resolve({ lat: dir._toLat, lon: dir._toLon });
  if (!dir.toGeo) return Promise.reject(new Error('Ingen destinasjon'));
  return resolveToStop(dir, signal).catch(() =>
    geocodePlace(dir.toGeo, signal).then(results => {
      if (!results.length) throw new Error('Fant ikke ' + dir.toGeo);
      dir._toLat = results[0].lat;
      dir._toLon = results[0].lon;
      return { lat: results[0].lat, lon: results[0].lon };
    })
  );
}

/**
 * @param {number} [atMs] Plan from this instant instead of now — the trip
 *   home, set hours earlier, wants the departures around when you actually
 *   leave rather than the ones going now.
 */
/**
 * Has Entur turned down the `coach` mode this session?
 *
 * Remembered like the per-line cap and the hub fields before it: an argument
 * the schema will not accept must cost one request, not one per poll for the
 * rest of the day.
 */
/**
 * Whether the schema refused `affects` on situations.
 *
 * The one field that can say WHICH LINE a traffic message is about. Reported:
 * a bus from Bjørndal shown to a reader riding metro line 3, because the
 * message hung on the destination stop and nothing could tell them apart.
 *
 * Its type names cannot be checked from here — the proxy reaches neither
 * api.entur.io nor Entur's docs — so it is a probe with the same ladder
 * `coach` and `searchWindow` already have. Refused once, dropped for the
 * session; the fallback is provenance alone, which is today's behaviour.
 */
let _affectsRejected = false;
export function _affectsRefused() { return _affectsRejected; }
export function _resetAffectsProbe() { _affectsRejected = false; }

let _coachRejected = false;

/** Test seam. */
export function _coachRefused() { return _coachRejected; }
export function _resetCoachProbe() { _coachRejected = false; }

/**
 * …and the same for the search window. Shed FIRST of the three optional
 * arguments, because it is the newest, the most likely to be the one refused,
 * and the cheapest to lose: without it the app is exactly where it was
 * yesterday.
 */
/**
 * Har Entur avvist flaggene for innstilte avganger i denne økten?
 *
 * ÉN DOM FOR ALLE SPØRRINGENE. Ingen spørring i appen ba om innstilte
 * avganger (`includeCancelledTrips`, `includeRealtimeCancellations`), og
 * Journey Planner utelater dem trolig da: et innstilt tog forsvinner bare.
 * Navnene og standardverdiene kan ikke prøves herfra.
 *
 * Fire spørringer bruker `boardGQL`, og tre av dem har ingen stige —
 * blant dem `fetchStopBoardSummary`, som auto-reise henter avganger med. Et
 * avvist flagg der ville gitt en tom skjerm. Så: hver spør med flagget til
 * én av dem får nei, og da spør ingen med det resten av økten. Ny økt,
 * ny probe — den dagen Entur støtter det, virker det uten kodeendring.
 *
 * Droppes FØRST av alt i trip-stigen: tapet er nøyaktig dagens oppførsel.
 */
let _innstilteRejected = false;
export function _innstilteRefused() { return _innstilteRejected; }
/** `avvist = true` lar tester av stigen UNDER dette trinnet beskrive den som før. */
export function _resetInnstilteProbe(avvist = false) { _innstilteRejected = !!avvist; }

/**
 * Spør med flagget, og uten om det avvises — for spørringer uten egen stige.
 * `spør(flagg)` gir et løfte om tolket JSON (eller null).
 */
function _medInnstilte(spør) {
  if (_innstilteRejected) return spør(false);
  return spør(true).then(j => {
    if (j && !j.data && j.errors) {
      _innstilteRejected = true;
      const why = j.errors[0] && j.errors[0].message
        ? ' — ' + String(j.errors[0].message).slice(0, 160) : '';
      logMsg('innstilte avganger: avvist, spør uten' + why, 'err');
      return spør(false);
    }
    return j;
  });
}

/* To trinn til, rett under de innstilte: «bli sittende»-bytter og
 * stoppestedenes id. Hver sitt, fordi et nei ikke sier hvilket felt som ble
 * avvist — et trinn med begge ville mistet begge for ett. Tapet ved hvert er
 * nøyaktig dagens oppførsel. */
let _bytteRejected = false;
export function _bytteRefused() { return _bytteRejected; }
export function _resetBytteProbe(avvist = false) { _bytteRejected = !!avvist; }
let _iderRejected = false;
export function _iderRefused() { return _iderRejected; }
export function _resetIderProbe(avvist = false) { _iderRejected = !!avvist; }

let _windowRejected = false;
export function _windowRefused() { return _windowRejected; }
export function _resetWindowProbe() { _windowRejected = false; }

/**
 * Hvilket valgfritt felt en avvisning fra Entur gjelder, eller null.
 *
 * Trappen under dropper ett felt om gangen. Før gjorde den det i fast
 * rekkefølge, fordi det ikke var kjent hva feilen sa. Det er kjent nå: målt
 * 2026-11-03 sa Entur `Validation error (UnknownType@[stopPlace/situations/
 * affects]) : Unknown type 'AffectedQuay'`. Den faste rekkefølgen kastet da
 * innstilte, bytte og ider, som alle virker, før den kom til affects.
 *
 * Rekkefølgen her betyr noe: «affects» før «quay», fordi feilen over også
 * inneholder «Quay». Uten treff svarer den null, og trappen bruker den
 * faste rekkefølgen som før.
 */
const _AVVIST = [
  ['affects', /affects|Affected/],
  ['innstilte', /includeRealtimeCancellations/],
  ['bytte', /interchangeTo|staySeated|guaranteed/],
  ['ider', /(fromPlace|toPlace)\/quay/],
  ['window', /searchWindow/],
  ['coach', /\bcoach\b/],
  ['lookback', /dateTime/],
];
export function avvistFlagg(feil) {
  const tekst = (feil || []).map(e => (e && e.message) || '').join(' ');
  const hit = _AVVIST.find(([, re]) => re.test(tekst));
  return hit ? hit[0] : null;
}

/**
 * To svar fra «også via» til ett. Reiser fra via-svaret merkes `_via` (navnet
 * på via-stoppet), og like reiser (samme linjer med samme avgang per etappe)
 * telles én gang, med via-svarets først så merket står. Ett svar gis
 * uendret tilbake.
 */
export function reiseNøkkel(tp) {
  return ((tp && tp.legs) || []).filter(l => l && l.mode !== 'foot')
    .map(l => ((l.serviceJourney && l.serviceJourney.id) || (l.line && l.line.publicCode) || l.mode)
      + '@' + (l.expectedStartTime || l.aimedStartTime || '')).join('>');
}
export function slåSammenSvar(js, vias, viaNavn) {
  if (!js || js.length < 2) return js && js[0];
  const medData = js.filter(j => j && j.data);
  // Ingen med data: gi tilbake det siste (spørringen uten via), så feilen
  // derfra er den som vises.
  if (!medData.length) return js[js.length - 1];
  const sett = new Set();
  const mønstre = [];
  js.forEach((j, i) => {
    const tps = (j && j.data && j.data.trip && j.data.trip.tripPatterns) || [];
    tps.forEach(tp => {
      const k = reiseNøkkel(tp);
      if (k && sett.has(k)) return;
      sett.add(k);
      mønstre.push(vias[i] ? { ...tp, _via: viaNavn || vias[i] } : tp);
    });
  });
  const base = medData[0];
  return { ...base, data: { ...base.data, trip: { ...(base.data.trip || {}), tripPatterns: mønstre } } };
}

/**
 * De valgfrie feltene tavla spør om, slik økta har lært dem: coach, window,
 * affects, innstilte, bytte, ider. ÉN liste for første henting og for neste
 * side. Neste side spurte uten dem, også uten `searchWindow`, og fra 00:34
 * svarte Entur bare med 00:33 én gang til. Lista sa da «det er alt Entur har
 * herfra», mens 03:59 og 04:29 fantes.
 */
/**
 * BÅDE BUSS OG BANE. Med alle transportmidler på fyller T-banen (og toget) alle
 * tolv svar mellom Mortensrud og Helsfyr, og bussen er huket av uten å vises.
 * Er bane valgt sammen med noe annet, spørres det i tillegg uten bane, og
 * svarene slås sammen. Feiler tillegget, vises hovedsvaret.
 *
 * `spørMed(moduser)` gir et løfte om et GraphQL-svar.
 */
export const BANE_MODI = ['metro', 'rail'];
export function modusSøk(valgt) {
  const uten = valgt.filter(m => !BANE_MODI.includes(m));
  return (uten.length && uten.length < valgt.length) ? [valgt, uten] : [valgt];
}
/** Svaret er fylt opp av bane alene: minst ett mønster, og alle reiser med bane. */
export function bareBane(j) {
  const tps = (j && j.data && j.data.trip && j.data.trip.tripPatterns) || [];
  return tps.length > 0 && tps.every(tp => {
    const kjør = (tp.legs || []).filter(l => l.mode && l.mode !== 'foot');
    return kjør.length > 0 && kjør.every(l => BANE_MODI.includes(l.mode));
  });
}
export function medModusSøk(spørMed, logg) {
  const [hoved, ...ekstra] = modusSøk(tavlaModuser());
  // Tillegget spørres bare når hovedsvaret er bane alene. Har det allerede
  // en buss med, er det ingenting å hente fram.
  return spørMed(hoved).then(j => {
    if (!ekstra.length || !bareBane(j)) return j;
    return Promise.all(ekstra.map(m => spørMed(m).catch(e => {
      if (e && e.name === 'AbortError') throw e;
      if (logg) logg('uten bane: tilleggsspørringen feilet — ' + (e && e.message), 'err');
      return null;
    }))).then(js => slåSammenSvar([j, ...js.map(x => x || {})], [j, ...js].map(() => null), null));
  });
}

export function _tripFlagg() {
  return [!_coachRejected, !_windowRejected, !_affectsRejected, !_innstilteRejected,
    !_bytteRejected, !_iderRejected];
}

/** Entur svarte ikke-ok: les kroppen (JSON eller tekst) og bygg en feil med `.status` og `.melding`. Meldingen er fortsatt «HTTP <status>» (board.js leser den). */
export async function enturFeil(r) {
  let tekst = '';
  try { tekst = typeof r.text === 'function' ? await r.text() : (typeof r.json === 'function' ? JSON.stringify(await r.json()) : ''); } catch { tekst = ''; }
  let melding = tekst;
  try { const j = JSON.parse(tekst); melding = (j.errors && j.errors[0] && j.errors[0].message) || j.message || j.error || tekst; } catch { /* ikke JSON */ }
  const e = new Error('HTTP ' + r.status);
  e.status = r.status; e.melding = String(melding || '').replace(/\s+/g, ' ').slice(0, 200);
  return e;
}
/** Via-søk Entur avviser som for tungt/ugyldig (400, 413, 422) får ett lettere forsøk; 429 og nettverksfeil gjør ikke. */
export const erViaAvvist = e => !!e && [400, 413, 422].includes(e.status);
const venter = (ms, signal) => new Promise((ok, no) => {
  const t = setTimeout(ok, ms);
  if (signal) signal.addEventListener('abort', () => { clearTimeout(t); no(Object.assign(new Error('aborted'), { name: 'AbortError' })); }, { once: true });
});
export const RETRY_429_MS = 1500;

export function fetchTrip(dir, onSuccess, onError, atMs) {
  if (tripController) tripController.abort();
  if (boardController) boardController.abort();
  tripController = new AbortController();
  const signal = tripController.signal;

  setDot('loading');
  // The two named stop places, held where the SECOND .then can see them: the
  // situations that arrive attached to those stops have to be labelled with
  // which stop they came from, and the destructured ids below are scoped to
  // the first callback only. Missing them threw a ReferenceError that .catch
  // swallowed into onError — the board simply never arrived.
  let namedFrom = null, namedTo = null;
  const mitt = { viaFeilet: null };   // satt når via-søket ble avvist og reisene vises uten via
  Promise.all([resolveStop(dir, signal), resolveToPlace(dir, signal), resolveViaStop(dir, signal)])
    .then(([fromId, toId, viaId]) => {
      if (signal.aborted) return;
      namedFrom = typeof fromId === 'string' ? fromId : null;
      namedTo = typeof toId === 'string' ? toId : null;
      const walkSpeedMs = WALK_MPS[loadWalkSpeed()] || WALK_MPS.middels;
      const label = p => (p && typeof p === 'object') ? p.lat + ',' + p.lon : p;
      logMsg('trip → ' + label(fromId) + (viaId ? ' via ' + viaId : '') + ' → ' + label(toId));
      // Rekkefølgen på argumentene er rekkefølgen trinnene ble lagt til i,
      // ikke rekkefølgen de droppes i. Den står i `if`-ene under.
      // Én trapp per via-stopp (null = uten). Med `viaOgså` kjøres to.
      const spør = (v, mod) => {
      const ask = (withLookback, withCoach, withWindow, withAffects, withInnstilte, withBytte, withIder) => enturFetch(config.api.journeyPlanner, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: withLookback
            ? tripGQL(fromId, toId, v || null, 12, walkSpeedMs, atMs == null ? undefined : atMs,
              false, false, withCoach, withWindow, withAffects, withInnstilte, withBytte, withIder, mod)
            // The retry deliberately drops dateTime: it is the argument that
            // could never be verified against the live API, so it is the one
            // the fallback exists to shed. The cost is real — this poll loses
            // the two-minute lookback, and with it a train standing at the
            // platform a minute late — so the diagnostic records that it
            // happened rather than trading a silent loss for a silent outage.
            : tripGQL(fromId, toId, v || null, 12, walkSpeedMs, atMs == null ? null : atMs, true, atMs != null, withCoach, withWindow, withAffects, withInnstilte, withBytte, withIder, mod),
        }),
        signal,
      })
        .then(r => {
          if (!r || signal.aborted) return null;
          logMsg('← ' + r.status);
          if (!r.ok) return enturFeil(r).then(f => { logMsg('← ' + f.status + (f.melding ? ' — ' + f.melding : ''), 'err'); throw f; });
          return r.json();
        })
        .then(j => {
          if (!j || signal.aborted) return j;
          // What Entur actually said. The ladder below sheds arguments one
          // at a time without knowing which was refused, and the log said only
          // that something was — so a refused searchWindow could not be told
          // from a wrong unit, a wrong name, or a value out of range. The
          // answer was in hand and thrown away.
          const why = (j.errors && j.errors[0] && j.errors[0].message)
            ? ' — ' + String(j.errors[0].message).slice(0, 160) : '';
          // The whole board rides on this one request. v1.12.0 put the
          // in-flight window in its own query precisely so a misspelt
          // argument could not take the departure list down; asking for
          // dateTime here gives that isolation up, so buy it back — one
          // retry without the lookback rather than an empty screen.
          // Coach first, because it is the argument that has never been
          // checked against the live schema and this one request carries
          // every journey. Shedding it costs the express services; shedding
          // the lookback costs a train standing at the platform. Neither is
          // worth an empty screen, and the cheaper loss goes first.
          // Cheapest first. The error does not say which argument was
          // refused, so they are shed one at a time in order of what their
          // loss costs the reader: the wider window (rural journeys we never
          // had), then the coaches, then the two-minute lookback.
          // Affects goes first of all. Shedding it costs only how well the
          // messages are sorted; shedding any of the others costs departures.
          // The cheapest loss leads, as the comment above says.
          // DET FEILEN PEKER PÅ, når den peker på noe. Ellers den faste
          // rekkefølgen under, som før. `gjelder(x)` er sann for x når
          // feilen nevner x, eller når den ikke nevner noe kjent.
          const pekt = (!j.data && j.errors) ? avvistFlagg(j.errors) : null;
          const gjelder = x => pekt === null || pekt === x;
          // Innstilte reiser FØRST av alt: tapet er nøyaktig dagens oppførsel.
          if (withInnstilte && !j.data && j.errors && gjelder('innstilte')) {
            _innstilteRejected = true;
            logMsg('innstilte reiser: avvist, spør uten' + why, 'err');
            return ask(withLookback, withCoach, withWindow, withAffects, false, withBytte, withIder);
          }
          if (withBytte && !j.data && j.errors && gjelder('bytte')) {
            _bytteRejected = true;
            logMsg('bli sittende: interchangeTo avvist, spør uten' + why, 'err');
            return ask(withLookback, withCoach, withWindow, withAffects, withInnstilte, false, withIder);
          }
          if (withIder && !j.data && j.errors && gjelder('ider')) {
            _iderRejected = true;
            logMsg('stoppested-id: Place.quay avvist, matcher på navn' + why, 'err');
            return ask(withLookback, withCoach, withWindow, withAffects, withInnstilte, withBytte, false);
          }
          if (withAffects && !j.data && j.errors && gjelder('affects')) {
            _affectsRejected = true;
            logMsg('situasjoner: affects avvist, sorteres på herkomst' + why, 'err');
            return ask(withLookback, withCoach, withWindow, false, withInnstilte, withBytte, withIder);
          }
          if (withWindow && !j.data && j.errors && gjelder('window')) {
            _windowRejected = true;
            logMsg('søkevindu: searchWindow avvist' + why, 'err');
            return ask(withLookback, withCoach, false, withAffects, withInnstilte, withBytte, withIder);
          }
          if (withCoach && !j.data && j.errors && gjelder('coach')) {
            _coachRejected = true;
            logMsg('ekspressbuss: coach avvist' + why, 'err');
            return ask(withLookback, false, withWindow, withAffects, withInnstilte, withBytte, withIder);
          }
          if (withLookback && !j.data && j.errors && gjelder('lookback')) {
            logMsg('trip: dateTime avvist, tilbakeblikket tapt denne pollen' + why, 'err');
            noteLookbackLost();
            return ask(false, withCoach, withWindow, withAffects, withInnstilte, withBytte, withIder);
          }
          return j;
        });
      return ask(true, ..._tripFlagg());
      };
      /* «OGSÅ VIA»: via som et ønske, ikke et krav. Rapportert: 3 → Hellerud
       * → 2 → Tveita → 69 kom aldri fram, fordi Entur foretrekker reisen med
       * færre bytter når ankomsten er lik. Spurt via Hellerud finnes den.
       * Med `dir.viaOgså` spørres begge, og svarene slås sammen. */
      // 429: ett nytt forsøk etter en kort pause (ikke via-fallback).
      const medRetry429 = fn => fn().catch(e => (e && e.status === 429
        ? (logMsg('429: for mange forsøk mot Entur — venter og prøver én gang til', 'err'), venter(RETRY_429_MS, signal).then(fn))
        : Promise.reject(e)));
      const spørModi = (v) => medModusSøk(m => medRetry429(() => spør(v, m)), logMsg);
      /* LETT VIA-SØK (v1.218.338). Entur svarer 422 på via-søket med full last (målt: ~15 s, så 422). Ett nytt forsøk med tung last
       * skrellet bort: minimal (uten pointsOnLink/steps/situasjoner), 5 reiser, uten searchWindow og de valgfrie feltene. */
      const spørLett = (v, mod) => enturFetch(config.api.journeyPlanner, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
        body: JSON.stringify({ query: tripGQL(fromId, toId, v, 5, walkSpeedMs, atMs == null ? null : atMs, true, atMs != null, false, false, false, false, false, false, mod) }),
      }).then(r => {
        if (!r || signal.aborted) return null;
        logMsg('← ' + r.status + ' (lett via-søk)');
        if (!r.ok) return enturFeil(r).then(f => { logMsg('← ' + f.status + (f.melding ? ' — ' + f.melding : '') + ' (lett via-søk)', 'err'); throw f; });
        return r.json().then(j => {
          if (j && !j.data && j.errors) { const f = new Error('Entur: ' + String((j.errors[0] && j.errors[0].message) || '').slice(0, 160)); f.status = 200; throw f; }
          return j;
        });
      });
      /* VIA-KJEDEN (v1.218.501): reserve når Enturs via-søk er tomt eller avvist. fra → via og via → til som to vanlige søk, kjedet på via-stedet. */
      const tomtSvar = j => !!j && !!j.data && !((j.data.trip && j.data.trip.tripPatterns) || []).length;
      const kjedeSvar = (v, basis) => {
        const tid = atMs == null ? Date.now() : atMs;
        return viaKjede(t => fetchTripFra(fromId, v, t, 6), t => fetchTripFra(v, toId, t, 6), tid, { viaNavn: dir.via || null })
          .then(r => {
            if (!r.reiser.length) return null;
            const b = basis || { data: { trip: { tripPatterns: [] } } };
            return { ...b, data: { ...b.data, trip: { ...(b.data.trip || {}), tripPatterns: r.reiser } } };
          }).catch(e => { if (e && e.name === 'AbortError') throw e; return null; });
      };
      const viaTrapp = (v) => spørModi(v).then(j => {
        if (!v || !tomtSvar(j)) return j;
        // Tomt svar (HTTP 200 uten reiser) er ikke «ingen reiser»: Enturs via-søk kan svare tomt. Lett via-søk, så kjeden, så en ærlig beskjed.
        logMsg('via-søket ga ingen reiser — prøver et lettere søk', 'err');
        return medModusSøk(m => spørLett(v, m), logMsg).catch(() => null).then(l => {
          if (l && !tomtSvar(l)) return l;
          logMsg('lett via-søk tomt — setter sammen fra → via → til selv', 'err');
          return kjedeSvar(v, j).then(k => {
            mitt.viaFeilet = { via: dir.via || String(v), status: 200, slag: k ? 'kjede' : 'tom' };
            return k || j;
          });
        });
      }).catch(e => {
        if (!v || !erViaAvvist(e)) throw e;                      // uten via, 429, nettverk, avbrudd: som før
        logMsg('via-søket avvist (HTTP ' + e.status + (e.melding ? ': ' + e.melding : '') + ') — prøver et lettere søk', 'err');
        return medModusSøk(m => spørLett(v, m), logMsg).catch(e2 => {
          if (e2 && e2.name === 'AbortError') throw e2;
          logMsg('lett via-søk feilet også — setter sammen fra → via → til selv', 'err');
          const status = (e2 && e2.status) || e.status;
          return kjedeSvar(v, null).then(k => {
            if (k) { mitt.viaFeilet = { via: dir.via || String(v), status, slag: 'kjede' }; return k; }
            mitt.viaFeilet = { via: dir.via || String(v), status, slag: 'avvist' };
            return spørModi(null);
          });
        });
      });
      const vias = (dir.viaOgså && viaId) ? [viaId, null] : [viaId];
      /* VIA-HALVDELEN ER ET TILLEGG, og den kan ikke ta tavla med seg.
       * Målt i nettleseren kl. 23: Entur svarte 422 på via-spørringen (for
       * tungt søk), og hele tavla sa «Ruta kunne ikke hentes» enda
       * spørringen uten via hadde svart. Feiler via-halvdelen, vises resten. */
      const tillegg = (v) => spørModi(v).catch(e => {
        if (e && e.name === 'AbortError') throw e;
        logMsg('også via: via-spørringen feilet, viser reisene uten via — ' + (e && e.message), 'err');
        return null;
      });
      return Promise.all(vias.map((v, i) => (vias.length > 1 && i === 0 ? tillegg(v) : viaTrapp(v))))
        .then(js => slåSammenSvar(js, vias, dir.via || null));
    })
    .then(j => {
      if (!j || signal.aborted) return;
      if (!j.data) throw new Error((j.errors && j.errors[0] && j.errors[0].message) || 'No data');
      const patterns = (j.data.trip && j.data.trip.tripPatterns) || [];
      // WHERE EACH MESSAGE HUNG IS KEPT.
      //
      // This was `sitMap.set(s.id, s)`: the last hit won, and the only handle
      // this app has on relevance was thrown away on the very line that had
      // it. A situation carries no line or stop of its own, so the fact that
      // it arrived attached to the DESTINATION rather than to your leg is the
      // difference between «Skullerud er stengt» and a bus from Bjørndal.
      const sitMap = new Map();
      const addSits = (arr, from) => (arr || []).forEach(s => addSituation(sitMap, s, from));
      // Both ends the reader named…
      // Null when the route was given as raw coordinates: there is no id to
      // attribute the message to, so it stays unscoped — shown, not buried.
      addSits((j.data.stopPlace || {}).situations, { stop: namedFrom });
      addSits((j.data.dest || {}).situations, { stop: namedTo });
      // …and the journeys they would actually ride. This used to come from
      // the origin's next five departures instead, whatever line those ran.
      patterns.forEach(tp => (tp.legs || []).forEach(leg => {
        const sj = leg.serviceJourney;
        const from = {
          line: (leg.line && leg.line.id) || (sj && sj.line && sj.line.id) || null,
          journey: (sj && sj.id) || null,
        };
        addSits(leg.situations, from);
        if (sj) addSits(sj.situations, from);
      }));
      setDot('ok');
      onSuccess(patterns, Array.from(sitMap.values()), mitt.viaFeilet ? { viaFeilet: mitt.viaFeilet } : null);
    })
    .catch(err => {
      if (err.name === 'AbortError') return;
      logMsg('✗ trip ' + err.message, 'err');
      setDot('error');
      if (onError) onError(err.message);
    });
}

// Paging has its own controller, and touches neither of the other two.
//
// fetchTrip and fetchBoard each abort BOTH of the others, and swallow
// AbortError silently — so a "load more" sent through them would be killed by
// the next 20-second poll, and would kill that poll in return, with nothing
// on screen to say so.
let pageController = null;

/**
 * One page of departures beyond what the board already has.
 *
 * @param {number} atMs Plan from this instant — the horizon, since OTP has no
 *   page cursor and `dateTime` is the only handle there is.
 */
/**
 * Reiser mellom to stopp fra et tidspunkt, med samme felt som tavla
 * (`_tripFlagg`). For «raskere hvis du går av her» (src/raskere.js): ett
 * søk fra neste stopp, ett fra stoppet etter. Et løfte, uten egen
 * avbryter: svaret leses bare om det fortsatt gjelder.
 */
export function fetchTripFra(fraId, tilId, atMs, n) {
  const walkSpeedMs = WALK_MPS[loadWalkSpeed()] || WALK_MPS.middels;
  return enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: tripGQL(fraId, tilId, null, n || 4, walkSpeedMs, atMs, false, true, ..._tripFlagg()) }),
  })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => (j && j.data && j.data.trip && j.data.trip.tripPatterns) || []);
}

/**
 * Reisesøket med bare disse linjene (v1.218.306): hele reisen for én bestemt
 * avgang. Hjemsøket gir de beste reisene; en avgang utenfor dem hentes slik,
 * med radens linje og linjene du bytter til.
 */
export function tripMedLinjerGQL(fraId, tilId, atMs, n, linjer, utenTurer = []) {
  const walkSpeedMs = WALK_MPS[loadWalkSpeed()] || WALK_MPS.middels;
  return tripGQL(fraId, tilId, null, n, walkSpeedMs, atMs, false, true, ..._tripFlagg())
    // DE ANDRE AVGANGENE PÅ LINJA UTELATES. Ellers velger Entur en raskere avgang
    // på samme linje (sett: 5 Vestli 18:49 fra Nydalen ble forbigått av 5 Ringen
    // 18:55), og avgangen du trykket på er ikke med. Et smalt søkevindu holdt
    // ikke: Entur svarte utenfor det, eller ingenting.
    .replace('trip(', 'trip(whiteListed:{lines:' + JSON.stringify(linjer) + '} '
      + (utenTurer.length ? 'banned:{serviceJourneys:' + JSON.stringify(utenTurer) + '} ' : ''));
}
export function fetchTripMedLinjer(fraId, tilId, atMs, n, linjer, utenTurer) {
  return enturFetch(config.api.journeyPlanner, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: tripMedLinjerGQL(fraId, tilId, atMs, n, linjer, utenTurer) }) })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => (j && j.data && j.data.trip && j.data.trip.tripPatterns) || []);
}

/** Samme søk fra der du står (v1.218.143, «gå hit for å komme dit»). */
export function fetchTripFraPos(pos, tilId, atMs, n) {
  return fetchTripFra({ lat: pos.lat, lon: pos.lon }, tilId, atMs, n);
}

export function fetchTripPage(dir, atMs, n, onSuccess, onError) {
  if (pageController) pageController.abort();
  pageController = new AbortController();
  const signal = pageController.signal;
  Promise.all([resolveStop(dir, signal), resolveToPlace(dir, signal), resolveViaStop(dir, signal)])
    .then(([fromId, toId, viaId]) => {
      if (signal.aborted) return null;
      const walkSpeedMs = WALK_MPS[loadWalkSpeed()] || WALK_MPS.middels;
      // Samme felt som første henting (`_tripFlagg`), og med «også via» begge
      // spørsmålene, så side to ikke mister den ene halvdelen.
      const side = (v) => medModusSøk(mod => sideEn(v, mod), logMsg);
      const sideEn = (v, mod) => enturFetch(config.api.journeyPlanner, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: tripGQL(fromId, toId, v || null, n || 12, walkSpeedMs, atMs,
          false, true, ..._tripFlagg(), mod) }),
        signal,
      }).then(r => {
        if (!r || signal.aborted) return null;
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
      const vias = (dir.viaOgså && viaId) ? [viaId, null] : [viaId];
      return Promise.all(vias.map(side)).then(js => (js.some(j => !j) ? null : slåSammenSvar(js, vias, dir.via || null)));
    })
    .then(j => {
      if (!j || signal.aborted) return;
      if (!j.data) throw new Error((j.errors && j.errors[0] && j.errors[0].message) || 'No data');
      onSuccess(((j.data.trip && j.data.trip.tripPatterns) || []));
    })
    .catch(err => {
      if (err.name === 'AbortError') return;
      logMsg('✗ side: ' + err.message, 'err');
      if (onError) onError(err.message);
    });
}

/** The same, for a board with no destination set. */
export function fetchBoardPage(dir, atMs, n, onSuccess, onError) {
  if (pageController) pageController.abort();
  pageController = new AbortController();
  const signal = pageController.signal;
  resolveStop(dir, signal)
    .then(id => {
      if (signal.aborted) return null;
      // The window has to move with the horizon, not just the row count.
      // Med innstilte avganger, som `fetchBoard`: en side som la til rader
      // tavla selv ikke hadde, ville vært to svar om samme stopp.
      return _medInnstilte(innstilte => enturFetch(config.api.journeyPlanner, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: boardGQL(id, n || 12, atMs, false, 180, null, undefined, innstilte) }),
        signal,
      }).then(r => {
        if (!r || signal.aborted) return null;
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }));
    })
    .then(j => {
      if (!j || signal.aborted) return;
      const stop = j.data && j.data.stopPlace;
      if (!stop) throw new Error('Ingen data');
      matBasseng(stop.estimatedCalls);   // delt kandidatbasseng: alle visninger, ikke bare den som viser stoppet
      onSuccess(stop.estimatedCalls || []);
    })
    .catch(err => {
      if (err.name === 'AbortError') return;
      logMsg('✗ side: ' + err.message, 'err');
      if (onError) onError(err.message);
    });
}

/**
 * What the STOP BOARD itself is showing — the same question Ruter answers,
 * asked so the two can be compared.
 *
 * Its own request, unguarded by the shared controllers: a diagnostic must not
 * be able to cancel the board it is diagnosing.
 *
 * Reported: "det ser ut som du kun viser avganger fra ett av sporene". The app
 * asks the trip planner for JOURNEYS A→B, and the platform each one boards at
 * is whatever OTP picked. Nothing in the app filters by platform — but the
 * only way to tell "Entur only offers this one" from "we drop the others" is
 * to ask the stop and compare, which is what the platform tally is for.
 *
 * Twenty rather than five: five departures on a trunk stop is one platform's
 * worth, which would make the comparison useless on precisely the stops where
 * the question comes up.
 *
 * @returns {Promise<{earliest:number|null, n:number, quays:Object}|null>}
 */
export function fetchStopBoardSummary(stopId, modes) {
  /* UTEN innstilte avganger, med vilje. Dette er et SAMMENDRAG — `best` er
   * tidligste avgang — og spørsmålet er «når går noe herfra». Et innstilt
   * tog er ikke et svar på det, og med flagget ville det blitt `best`. */
  return enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: boardGQL(stopId, 20, null, true, null, modes) }),
  })
    .then(r => (r && r.ok ? r.json() : null))
    .then(j => {
      const calls = (j && j.data && j.data.stopPlace && j.data.stopPlace.estimatedCalls) || [];
      let best = null;
      const quays = {};
      const byJourney = {};
      const modes = {};
      // Which mode is seen at each platform, so a caller can compare like
      // with like. Without it the tally sets bus bays against a metro-only
      // board and reports platforms we are "missing" that carry buses the
      // reader has switched off. First seen wins; a bay serving two modes is
      // rare enough that naming one of them beats naming none.
      const quayModes = {};
      calls.forEach(c => {
        const t = new Date(c.expectedDepartureTime || c.aimedDepartureTime || NaN).getTime();
        if (!isNaN(t) && (best == null || t < best)) best = t;
        const q = (c.quay && c.quay.publicCode) || '?';
        quays[q] = (quays[q] || 0) + 1;
        const sj = c.serviceJourney;
        const ln = sj && sj.line;
        if (ln && ln.transportMode && !quayModes[q]) quayModes[q] = ln.transportMode;
        // Normalised, because the realtime feed hands back a lowercase
        // codespace ("rut:ServiceJourney:…") where the trip planner uses the
        // NeTEx one ("RUT:…"). Match on the raw strings and NOTHING lines up,
        // which reads as "these two never agree" rather than as a bug.
        if (sj && sj.id) {
          const id = normJid(sj.id);
          byJourney[id] = q;
          modes[id] = (ln && ln.transportMode) || null;
        }
      });
      return { earliest: best, n: calls.length, quays, quayModes, byJourney, modes, calls };
    });
}

/**
 * The same answer, at most once a minute per stop.
 *
 * The platform cross-check needs this on every board render, and the board
 * polls every 20 s — three times the requests for an answer that changes when
 * a dispatcher reassigns a platform, not three times a minute. The debug
 * panel shares the same cache rather than making its own call, so opening it
 * now costs nothing.
 */
const _sbCache = new Map();
const SB_TTL_MS = 60_000;

/**
 * Drop it, for an explicit refresh.
 *
 * The 60-second life is right for a board that polls itself — a dispatcher
 * reassigns a platform, not three times a minute. It is wrong when someone
 * has just TAPPED refresh: a cache that answers instantly with the same thing
 * makes the button look broken, which is exactly what it would be.
 */
export function _resetStopBoardCache() {
  _sbCache.clear();
}

export function stopBoardSummary(stopId, modes) {
  if (!stopId) return Promise.resolve(null);
  // The modes are part of the identity: asking for metro and asking for
  // everything give different boards, and a cache that ignored that would
  // serve one as the other.
  const key = stopId + '|' + (Array.isArray(modes) ? modes.slice().sort().join(',') : '');
  const hit = _sbCache.get(key);
  if (hit && Date.now() - hit.ts < SB_TTL_MS) return hit.p;
  const p = fetchStopBoardSummary(stopId, modes).catch(() => null);
  _sbCache.set(key, { ts: Date.now(), p });
  return p;
}

/**
 * @param {number} [want] how many departures to ask for. `numberOfDepartures`
 *   caps the WHOLE board — every line and mode share the budget — so a screen
 *   that needs several departures per direction has to say so. Measured on a
 *   Tveita-shaped stop (five directions, 4–20 min headways): at 12 only three
 *   of five directions had three departures to show; at 30, all five did.
 */
/**
 * Has the per-line cap been turned down in this session?
 *
 * In memory only. A page load probes again, which is what makes this a probe
 * rather than a permanent surrender — and what keeps the cost at one extra
 * request per session instead of one per poll.
 */
let _perLineRejected = false;

/** Test seam. */
export function _resetPerLineProbe() { _perLineRejected = false; }

/**
 * The next departure from here, whenever that is.
 *
 * Asked ONLY when the ordinary board came back empty, and asked for ONE row:
 * this is not a board, it is a sentence — «neste herfra: mandag 07:05». The
 * ninety-minute window the board uses cannot see Monday, and widening the
 * board itself would pay for two days of departures on every stop in the
 * country to serve the handful that need it.
 *
 * `boardGQL` already takes `now` and `fwdMins`; nothing new is asked of the
 * API. Whether Entur answers a two-day window the same way it answers ninety
 * minutes cannot be checked from a sandbox that does not reach api.entur.io —
 * so a failure here resolves to null and the screen falls back to what it says
 * today. The fallback is today's behaviour, not something worse.
 *
 * @returns {Promise<number|null>} the departure time in ms, or null
 */
export function fetchNextDeparture(dir, horizonMins) {
  /* UTEN innstilte avganger, med vilje. Den ber om ÉN avgang og tar
   * `calls[0]`; med flagget kunne «neste avgang 08:12» vært et tog som ikke
   * går. Samme grunn som `fetchStopBoardSummary`. */
  return resolveStop(dir)
    .then(id => enturFetch(config.api.journeyPlanner, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: boardGQL(id, 1, null, true,
          horizonMins || NEXT_DEPARTURE_HORIZON_MINS),
      }),
    }))
    .then(r => (r && r.ok ? r.json() : null))
    .then(j => {
      const calls = (j && j.data && j.data.stopPlace
        && j.data.stopPlace.estimatedCalls) || [];
      const c = calls[0];
      if (!c) return null;
      const t = new Date(c.expectedDepartureTime || c.aimedDepartureTime).getTime();
      return Number.isFinite(t) ? t : null;
    })
    .catch(() => null);
}

/**
 * Avgangene ved ett stoppested, uten egen avbryter (v1.218.119): for
 * nabostoppene i et knutepunkt, som hentes ved siden av hovedstoppet.
 * `fetchBoard` avbryter forrige kall og kan ikke kjøres i parallell.
 * Ett forsøk med innstilte-trinnet, ellers enkel tekst. Gir stopPlace eller null.
 */
/**
 * NABOSTOPPENE I KNUTEPUNKTET (v1.218.627). Mortensrud T: 20 avganger totalt
 * var 3 t-bane og 17 buss fra plattformene A–F, ca. 10–15 min trafikk. FB10 (49 min fram) kom
 * aldri med, og tavla sendte brukeren 14 min til Mortensrudkrysset (samme buss, 2 min senere,
 * lik ankomst) i stedet for den korte gangen til T. Hovedstoppet har hatt per-linje-tak siden
 * stigen i fetchBoard; naboene fikk det aldri. Samme tre per linje og retning, flere totalt.
 * Tallene er IKKE målt mot ekte Entur (sandkassen når ikke api.entur.io).
 */
export const NABO_AVGANGER = 60;
export const NABO_PER_LINJE = 3;

export function hentStoppAvganger(stopId, n = 20, fraMs = null, fwdMins = null, perLinje = 0) {
  if (!stopId) return Promise.resolve(null);
  // `fraMs` (v1.218.130): avgangene etter et valgt tidspunkt, ikke fra nå.
  // `perLinje` (v1.218.627): N per linje og retning; avvist argument = ett nytt forsøk uten (samme regel som fetchBoard; `_perLineRejected` deles).
  const spør = (basic, pl) => _medInnstilte(innstilte => enturFetch(config.api.journeyPlanner, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: boardGQL(stopId, n, Number.isFinite(fraMs) ? fraMs : null, basic, fwdMins, null, pl || undefined, innstilte) }),
  }).then(r => (r && r.ok ? r.json() : null)));
  const treffer = j => !!(j && !j.data && j.errors);
  const nårPerLinje = j => treffer(j) && /PerLine|numberOfDeparturesPerLineAndDestinationDisplay/.test(j.errors.map(e => e && e.message).join(' '));
  const pl0 = _perLineRejected ? 0 : perLinje;
  return spør(false, pl0)
    .then(j => {
      if (pl0 && nårPerLinje(j)) { _perLineRejected = true; logMsg('nabostopp: per-linje-tak avvist, prøver uten', 'err'); return spør(false, 0); }
      return j;
    })
    .then(j => (treffer(j) ? spør(true, _perLineRejected ? 0 : perLinje) : j))
    .then(j => {
      const sp = (j && j.data && j.data.stopPlace) || null;
      if (sp) {
        matBasseng(sp.estimatedCalls);
        if (perLinje && boardTruncated((sp.estimatedCalls || []).length, n)) logMsg('nabostopp ' + (sp.name || stopId) + ': svaret kom på taket (' + n + ') — flere avganger kan finnes', 'err');
      }
      return sp;
    })
    .catch(() => null);
}

export function fetchBoard(dir, onSuccess, onError, want, perLine) {
  if (boardController) boardController.abort();
  if (tripController) tripController.abort();
  boardController = new AbortController();
  const signal = boardController.signal;
  const count = want || (dir.key === 'in' ? 35 : 12);

  setDot('loading');
  resolveStop(dir, signal)
    .then(id => {
      if (signal.aborted) return;
      logMsg('board → ' + id);
      // The whole departure list rides on this one request, and it has never
      // had a way back from a rejected field — unlike fetchTrip, which has
      // retried without its optional extras since v1.22.0. The situation
      // text fields are unverifiable from here, so buy the same insurance:
      // one retry with the basic fragment rather than an empty board.
      //
      // Three rungs now, not two, because the per-line cap is a SECOND
      // unverifiable argument. The order is deliberate: the newest and least
      // proven thing falls first, so a rejected per-line cap does not also
      // cost the reader the message text.
      //
      //   1. per-line cap + full text
      //   2. no cap + full text
      //   3. no cap + basic text   (what this did before)
      const ask = (wantPerLine, basic, innstilte = !_innstilteRejected) => enturFetch(config.api.journeyPlanner, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: boardGQL(id, count, null, basic, null, null, wantPerLine || undefined, innstilte),
        }),
        signal,
      })
        .then(r => {
          if (!r || signal.aborted) return null;
          logMsg('← ' + r.status);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(j => {
          if (!j || signal.aborted) return j;
          if (!j.data && j.errors) {
            // Det nyeste og minst beviste faller først — samme regel som
            // stigen alltid har fulgt. Tapet er dagens tavle.
            if (innstilte) {
              _innstilteRejected = true;
              logMsg('board: innstilte avganger avvist, prøver uten', 'err');
              return ask(wantPerLine, basic, false);
            }
            if (wantPerLine) {
              // Remembered for the session, not for ever: a new load probes
              // again, so the day Entur supports it this starts working
              // without anyone touching the code. Remembering matters —
              // without it the board would pay two requests every 20 seconds
              // for the rest of the day.
              _perLineRejected = true;
              logMsg('board: per-linje-tak avvist, prøver uten', 'err');
              return ask(0, basic, innstilte);
            }
            if (!basic) {
              logMsg('board: meldingstekst avvist, prøver uten', 'err');
              return ask(0, true, innstilte);
            }
          }
          return j;
        });
      // ONE MORE RUNG, AND ONLY AT A HUB. An answer that comes back exactly at
      // the cap was cut by it, and at Jernbanetorget 30 departures is about
      // ninety seconds of traffic — line 3 toward Mortensrud was never in it.
      // A small stop never trips this and keeps the cheap request it has
      // always made; a hub pays one extra. Same shape as the per-line ladder
      // above, for the same reason: the right number cannot be known before
      // asking.
      const askedCount = count;
      return ask(_perLineRejected ? 0 : perLine, false).then(j => {
        const got = ((j && j.data && j.data.stopPlace
          && j.data.stopPlace.estimatedCalls) || []).length;
        if (!boardTruncated(got, askedCount)) return j;
        const more = nextBoardAsk(askedCount);
        if (!more) return j;
        logMsg('board: ' + got + ' av ' + askedCount + ' — spør om ' + more);
        return enturFetch(config.api.journeyPlanner, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: boardGQL(id, more, null, false, null, null,
              _perLineRejected ? undefined : (perLine || undefined), !_innstilteRejected),
          }),
          signal,
        })
          .then(r => (r && r.ok && !signal.aborted ? r.json() : j))
          // A hub that answers once and fails the second time keeps the first
          // answer — a short list beats none, and the notice will say it is
          // short.
          .then(j2 => ((j2 && j2.data && j2.data.stopPlace) ? Object.assign(j2, { _asked: more }) : j))
          .catch(() => j);
      }).then(j => (j && !j._asked ? Object.assign(j, { _asked: askedCount }) : j));
    })
    .then(j => {
      if (!j || signal.aborted) return;
      if (j.errors && !j.data) throw new Error(j.errors[0].message);
      const stop = j.data && j.data.stopPlace;
      if (!stop) throw new Error('Ingen data');
      // WHAT THE LIST DOES NOT SHOW travels with it. The screen cannot say
      // «there may be more» unless something tells it, and this is the only
      // place that knows both halves.
      stop._asked = j._asked || count;
      stop._truncated = boardTruncated((stop.estimatedCalls || []).length, stop._asked);
      onSuccess(stop);
    })
    .catch(err => {
      if (err.name === 'AbortError') return;
      logMsg('✗ ' + err.message, 'err');
      setDot('error');
      if (onError) onError(err.message);
    });
}

/**
 * Resolves to { stop, departures, situations } — the arrival stop's onward
 * departures AND its disruptions, which no other call in the app fetches.
 */
/**
 * @param {{fraMs?:number, perLinje?:number, vinduMin?:number}} [o] spør fra
 *   et tidspunkt (ankomsten) med tak per linje. Per linje deler probe med
 *   `fetchBoard` (`_perLineRejected`): avvist der er avvist her.
 */
export function fetchArrBoard(stopId, n, o) {
  const opt = o || {};
  const ask = (perLinje) => enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: arrBoardGQL(stopId, n, false, opt.fraMs, perLinje, opt.vinduMin) }),
  })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => {
      /* BARE NÅR FEILEN GJELDER ARGUMENTET. Funnet av funksjonsrutene
       * (v1.216.2): enhver feil, også et tidsavbrudd, slo av per linje for
       * hele økta. Feilen må nevne argumentet, som `avvistFlagg` krever av
       * reisesøket. */
      if (perLinje && j && !j.data && j.errors
        && /PerLine|numberOfDeparturesPerLineAndDestinationDisplay/.test(j.errors.map(e => e && e.message).join(' '))) {
        _perLineRejected = true; return ask(0);
      }
      return j;
    });
  return ask(_perLineRejected ? 0 : opt.perLinje)
    .then(j => {
      // En feil er en feil, ikke «ingen avganger». Uten dette ble et
      // tidsavbrudd vist som en tom liste.
      if (j && !j.data && j.errors) throw new Error((j.errors[0] && j.errors[0].message) || 'Entur svarte med feil');
      const stop = (j && j.data && j.data.stopPlace) || null;
      const calls = (stop && stop.estimatedCalls) || [];
      const now = Date.now();

      // Deduplicated across the three levels the API reports them at, AND
      // carrying where each one hung. This kept only the id, so the
      // destination panel judged every message «yours» whatever it was about
      // — the same list, fetched another way, sorted correctly.
      const sits = collectStopSituations(stop, stopId);
      // Cancelled departures stay in the list — hiding them sends the user
      // to a platform for a service that isn't coming.
      const departures = calls
        .map(c => ({
          ln:      c.serviceJourney && c.serviceJourney.line,
          journeyId: c.serviceJourney && c.serviceJourney.id,
          dest:    (c.destinationDisplay && c.destinationDisplay.frontText) || '',
          depTs:   new Date(c.expectedDepartureTime || c.aimedDepartureTime).getTime(),
          realtime: c.realtime || false,
          cancelled: !!c.cancellation,
          quay:    c.quay && c.quay.publicCode,
        }))
        .filter(c => c.depTs > now - 30000);

      return {
        stop: stop ? { name: stop.name, lat: stop.latitude, lon: stop.longitude } : null,
        departures,
        situations: sits,
      };
    });
}

/**
 * The stops of one journey, and WHEN THE ANSWER ARRIVED.
 *
 * Returned as `{ calls, fetchedAt }` rather than a bare array from v1.106.0.
 * The timestamp is the whole point: without it the tracking screen could not
 * tell a fetch that just succeeded from twenty that failed in a row, because
 * both leave the same stop list in place. It is stamped HERE, at the moment
 * the response is parsed, because that is the only place that knows — a caller
 * stamping `Date.now()` after its own `.then` would be timing itself.
 *
 * A GraphQL error is thrown rather than swallowed. It used to return null
 * indistinguishably from «no such journey», and the caller logged both to a
 * console the reader has no way to open.
 */
export function fetchTrack(journeyId) {
  // Tjenestedøgnet (v1.218.424): etter midnatt hører en nattur til går­sdagens døgn; se api/tjenestedato.js.
  const hent = dato => enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: trackGQL(journeyId, dato) }),
  })
    .then(r => r.json())
    .then(j => {
      if (j && j.errors && j.errors.length) throw new Error(j.errors[0].message);
      const sj = j && j.data && j.data.serviceJourney;
      return (sj && sj.estimatedCalls) || null;
    });
  return medTjenestedato(hent, Date.now(), d => { try { logMsg('tjenestedato rettet til ' + d + ' (' + journeyId + ')', 'ok'); } catch { /* */ } })
    .then(calls => ({ calls, fetchedAt: Date.now() }));
}

/**
 * Fetch normalised real-time metadata for a locked journey.
 *
 * Returns JourneyMeta:
 *   { journeyId, calls[], cancelled, delayMins, quay, realtime, fetchedAt }
 *
 * calls[] items: { name, lat, lon, quay, aimed, expected, cancelled, realtime }
 *
 * This is the canonical way to query a specific serviceJourney by ID.
 * state.lockedJourneyMeta is kept in sync with the latest result.
 */
export function fetchJourneyMeta(journeyId) {
  // Tjenestedøgnet (v1.218.424): se fetchTrack og api/tjenestedato.js.
  const hent = dato => enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: journeyGQL(journeyId, dato) }),
  })
    .then(r => r.json())
    .then(j => {
      if (j && j.errors) throw new Error(j.errors[0].message);
      const sj = j && j.data && j.data.serviceJourney;
      if (!sj || !sj.estimatedCalls) return null;
      const t = sj.estimatedCalls.slice(); t._sj = sj; return t;
    });
  return medTjenestedato(hent, Date.now(), d => { try { logMsg('tjenestedato rettet til ' + d + ' (' + journeyId + ')', 'ok'); } catch { /* */ } })
    .then(rå => {
      if (!rå) return null;
      const sj = rå._sj;
      const calls = sj.estimatedCalls.map(c => {
        const sp = c.quay && c.quay.stopPlace;
        const ll = quayLatLon(c.quay);
        return {
          name:      (sp && sp.name) || '',
          lat:       ll ? ll.lat : null,
          lon:       ll ? ll.lon : null,
          quay:      (c.quay && c.quay.publicCode) || null,
          aimed:     c.aimedDepartureTime    || c.aimedArrivalTime    || null,
          expected:  c.expectedDepartureTime || c.expectedArrivalTime || null,
          cancelled: c.cancellation || false,
          realtime:  c.realtime || false,
          dest:      (c.destinationDisplay && c.destinationDisplay.frontText) || '',
        };
      });
      const first = calls[0] || null;
      const delayMs = first && first.aimed && first.expected
        ? new Date(first.expected).getTime() - new Date(first.aimed).getTime()
        : 0;
      return {
        journeyId,
        calls,
        cancelled: calls.length > 0 && calls.every(c => c.cancelled),
        delayMins: Math.round(delayMs / 60000),
        quay:      first ? first.quay : null,
        realtime:  first ? first.realtime : false,
        fetchedAt: Date.now(),
        lineCode:  (sj.line && sj.line.publicCode) || '',
        lineBg:    (sj.line && sj.line.presentation && sj.line.presentation.colour) ? '#' + sj.line.presentation.colour : '',
        mode:      (sj.line && sj.line.transportMode) || 'metro',
        dest:      first ? first.dest : '',
      };
    });
}

/**
 * Trains that have already left the origin — see inflightGQL.
 *
 * Never rejects and never disturbs the board: this is extra context, and a
 * board that works is worth more than a strip that is complete.
 *
 * @returns {Promise<Array>} the raw estimatedCalls, or [] on any failure.
 */
export function fetchInflight(stopId, backMins, fwdMins) {
  if (!stopId) return Promise.resolve([]);
  return enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: inflightGQL(stopId, backMins, fwdMins) }),
  })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => {
      const sp = j && j.data && j.data.stopPlace;
      return (sp && sp.estimatedCalls) || [];
    })
    .catch(() => []);
}

/* ── A LINE'S ALIGNMENT, WHEN THE TRIP SEARCH DID NOT BRING IT ───────────────
 *
 * Asked at most once per service journey and then remembered, including the
 * misses: a corridor is redrawn on every render tick, and a per-tick request
 * is the storm v1.69.0 removed from exactly this code path.
 *
 * `null` is a real answer — «asked, and there is none» — and is cached as
 * such. The map then draws stop chords, says so in the log, and spends less
 * ink on them, which is what `corridorStyle({ exact: false })` is for.
 */
const _shapeCache = new Map();   // jid → Array<[lat, lon]> | null
const _shapeInFlight = new Map();  // jid → Promise

/**
 * Which rung the schema answered on, remembered for the session.
 *
 * Not for ever: a reload probes again, so the day Entur adds the field this
 * starts working without anyone touching the code. Same shape, and the same
 * reason, as `_perLineRejected` in fetchBoard.
 */
let _shapeRung = 0;
/** Set once every rung has been refused, so no line pays for the ladder twice. */
let _shapeUnsupported = false;

/** The cached answer for a journey, or undefined if it has never been asked. */
export function journeyShapeCached(jid) {
  return _shapeCache.get(normJid(jid));
}

/** For tests: forget everything learned, including the rung. */
export function _resetShapeCache() {
  _shapeCache.clear();
  _shapeInFlight.clear();
  _shapeRung = 0;
  _shapeUnsupported = false;
}

/**
 * @param {string} jid
 * @returns {Promise<Array|null>} decoded points, or null when there are none
 */
export function fetchJourneyShape(jid) {
  const id = normJid(jid);
  if (!id) return Promise.resolve(null);
  if (_shapeCache.has(id)) return Promise.resolve(_shapeCache.get(id));
  if (_shapeInFlight.has(id)) return _shapeInFlight.get(id);
  if (_shapeUnsupported) return Promise.resolve(null);

  const ask = (rung) => enturFetch(config.api.journeyPlanner, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: shapeGQL(id, rung) }),
  })
    .then(r => (r && r.ok ? r.json() : null))
    .then(j => {
      // An unknown field fails the whole document, so an error here means
      // «this rung does not exist», not «this journey has no shape».
      if (!j || (!j.data && j.errors)) {
        if (rung + 1 < SHAPE_RUNGS) {
          logMsg('trasé: felt avvist, prøver neste vei (' + (rung + 2) + '/' + SHAPE_RUNGS + ')', 'err');
          return ask(rung + 1);
        }
        _shapeUnsupported = true;
        logMsg('trasé: Entur gir ingen linjegeometri her — tegner rette strek', 'err');
        return null;
      }
      const sj = j.data && j.data.serviceJourney;
      const pol = sj && ((sj.pointsOnLink && sj.pointsOnLink.points)
        || (sj.journeyPattern && sj.journeyPattern.pointsOnLink
            && sj.journeyPattern.pointsOnLink.points));
      if (!pol) return null;
      // Same precision as every other pointsOnLink in this app (adapt.js:37).
      const pts = decodePolyline(pol, 5);
      if (pts.length < 2) return null;
      if (_shapeRung !== rung) {
        _shapeRung = rung;
        logMsg('trasé: ' + pts.length + ' punkter (vei ' + (rung + 1) + ')', 'ok');
      }
      return pts;
    })
    .catch(() => null);

  const p = ask(_shapeRung)
    .then(pts => { _shapeCache.set(id, pts); return pts; })
    .finally(() => _shapeInFlight.delete(id));
  _shapeInFlight.set(id, p);
  return p;
}
