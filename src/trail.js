/**
 * The last minute of where you have been — and what it says about where you
 * are going.
 *
 * A LEAF MODULE, like position.js and stopId.js: it imports nothing, so geo.js,
 * the views and the tests can all reach it without dragging the watch, the
 * geocoder and the logger along with them.
 *
 * ── Why this exists ─────────────────────────────────────────────────────
 *
 * Asked: «Hvordan kan Auto-reise utnytte en serie av etterfølgende gps
 * posisjoner … for å sannsynliggjøre hvilken linje vedkommende er interessert
 * i — og dermed veier tyngst når du skal sette verdien for «Du er ved»?»
 *
 * The honest starting point was that there was no series. `_handleFix` sees
 * every fix the device produces and keeps none of them: `state.homeLL` is one
 * EMA-smoothed point, `_stationAnchor` is one point, `posAcc` and `posAt` are
 * one number each. The previous reading does not exist when the next arrives.
 *
 * And `rankStops` ranks on three bands — inside CLOSE_M, used before, else
 * distance — with no notion of DIRECTION at all. A stop you are walking away
 * from and a stop you are walking towards look identical to it.
 *
 * ── What is kept, and what is not ───────────────────────────────────────
 *
 * NOTHING IS WRITTEN TO DISK AND NOTHING LEAVES THE PHONE. The trail lives in
 * memory for as long as the tab does. No new storage key, nothing in the event
 * log, no change to the published promise — a series of positions over time is
 * the most sensitive thing this app could hold, and it holds it for a minute
 * and forgets.
 *
 * A fix TOO NOISY FOR THE DOT IS STILL KEPT HERE, with its accuracy. ACC_GATE
 * discards anything worse than ±40 m for `homeLL` — routine indoors, in a
 * tunnel, in an urban canyon — and a series that inherited that rule would be
 * blind exactly where it is needed. The dot is unchanged; the gate still owns
 * `homeLL`.
 */

/** About a minute at one fix a second — long enough to see a walk turn. */
export const TRAIL_MAX = 12;

/**
 * The shortest span a rate may be computed over.
 *
 * Two fixes a second apart, each ±8 m, can differ by sixteen metres of noise
 * alone — which reads as 16 m/s of "approach". The span, not the count, is
 * what makes the difference real.
 */
export const TRAIL_MIN_MS = 4_000;

/** Below this, in m/s, you are not going anywhere. Slower than a slow walk. */
export const STILL_MS = 0.4;

/**
 * Meter mellom to punkter.
 *
 * Egen kopi sto her, med kommentaren «own copy so this module imports
 * nothing». Regelen står — modulen importerer fortsatt bare en bladmodul
 * uten importer, og en test binder det.
 */
import { metresBetween } from './haversine.js';

/**
 * Meter mellom to punkter.
 *
 * Egen kopi sto her, med kommentaren «own copy so this module imports
 * nothing». Regelen står — modulen importerer fortsatt bare en bladmodul
 * uten importer, og en test binder det.
 *
 * Et lokalt navn og ikke bare `export … from`: den formen bringer ingenting
 * inn i modulens eget skop, og `closingRate` og `approach` kaller den selv.
 */
export const metres = metresBetween;

const ok = (f) => !!f && Number.isFinite(f.lat) && Number.isFinite(f.lon)
  && Number.isFinite(f.at);

/**
 * Add one fix, oldest first, bounded.
 *
 * Pure: it returns a new list rather than pushing into the old one, so the
 * trail can be held in state and compared by identity when deciding whether
 * anything needs redrawing.
 */
/**
 * DET LANGE SPORET: hvor du har vært den siste timen, glissent.
 *
 * Bestilt: hvis det er uklart om neste stopp er T-bane eller buss, er det
 * trolig det ene eller det andre ut fra hvilke stopp du alt har passert.
 * En tur er sjelden over 30–60 min. Sporet over er ett minutt (TRAIL_MAX),
 * for kort til å huske hvilke stopp du passerte.
 *
 * Én fiks per LANG_STEG_MS, høyst LANG_MAKS_MS tilbake. Bare i minnet, aldri
 * lagret: det er posisjonen din, og det trengs bare mens appen er åpen.
 */
export const LANG_STEG_MS = 20_000;
export const LANG_MAKS_MS = 60 * 60_000;

export function pushLang(lang, fix) {
  if (!ok(fix)) return lang || [];
  const l = lang || [];
  const siste = l[l.length - 1];
  if (siste && fix.at - siste.at < LANG_STEG_MS) return l;
  return l.concat({ lat: fix.lat, lon: fix.lon, at: fix.at, acc: Number.isFinite(fix.acc) ? fix.acc : null })
    .filter(f => fix.at - f.at <= LANG_MAKS_MS);
}

/**
 * OBSERVASJONSSPORET (operativ brukerkontekst): tidsavgrenset, bare i minnet, til bevegelses- og ferdselsinferensen.
 * posTrail (12 fikser) er for kort og posTrailLang (20 s steg) for glissent for dem. Utløp = OBS_VINDU_MS bakover;
 * OBS_MAKS er en hard grense ved uvanlig tett fikstakt. Fikser uten gyldig posisjon kastes (som pushFix).
 */
export const OBS_VINDU_MS = 60_000;
export const OBS_MAKS = 90;
export function pushObs(spor, fix) {
  if (!ok(fix)) return spor || [];
  const out = (spor || []).concat({ lat: fix.lat, lon: fix.lon, at: fix.at, acc: Number.isFinite(fix.acc) ? fix.acc : null })
    .filter(f => fix.at - f.at <= OBS_VINDU_MS);
  return out.length > OBS_MAKS ? out.slice(out.length - OBS_MAKS) : out;
}

/**
 * SPORET FOR «HVILKEN TUR ER DU OM BORD PÅ»: de siste minuttene, ikke bare de siste sekundene.
 *
 * `posTrail` holder 12 fikser (≈ 11 s ved 1 Hz) – kortere enn `ombord()` sitt krav om ≥ 20 s spenn (OMBORD_MIN_SPENN_MS), så ved tett fikstakt
 * ga dommen «kort-spor» uansett hvor tydelig du satt på bussen. `posTrailLang` har glissent (20 s steg) men dekker en time. Her slås de sammen: alle
 * fikser de siste SPOR_VINDU_MS (de nyeste tette fra `trail`, resten glisset fra `lang`), tidsordnet, uten duplikater, uten fikser fra «fremtiden».
 * Ren. `nå` mangler → siste fikses tid.
 */
export const SPOR_VINDU_MS = 150_000;
export function sporVindu(trail, lang, nå, vinduMs = SPOR_VINDU_MS) {
  const alle = [...(Array.isArray(lang) ? lang : []), ...(Array.isArray(trail) ? trail : [])].filter(f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon) && Number.isFinite(f.at));
  if (!alle.length) return [];
  const slutt = Number.isFinite(nå) ? nå : Math.max(...alle.map(f => f.at)), sett = new Set(), ut = [];
  for (const f of alle.sort((a, b) => a.at - b.at)) {
    if (f.at > slutt || slutt - f.at > vinduMs || sett.has(f.at)) continue;
    sett.add(f.at); ut.push(f);
  }
  return ut;
}

export function pushFix(trail, fix) {
  if (!ok(fix)) return trail || [];
  const out = (trail || []).concat({
    lat: fix.lat, lon: fix.lon, at: fix.at,
    acc: Number.isFinite(fix.acc) ? fix.acc : null,
  });
  return out.length > TRAIL_MAX ? out.slice(out.length - TRAIL_MAX) : out;
}

/**
 * How fast the distance to `target` is changing, in m/s.
 *
 * NEGATIVE MEANS YOU ARE GETTING CLOSER — the sign of a distance's derivative,
 * not of an opinion about it.
 *
 * `null` when the series cannot say: fewer than two fixes, or a span shorter
 * than TRAIL_MIN_MS. That is a real answer and the caller must treat it as
 * one; a screen with no series must look exactly like today's.
 *
 * Endpoints rather than a least-squares fit: two ends four seconds apart carry
 * the same signal here, and a fit would need weights, an intercept and a story
 * about which of them the reader is being shown. When this turns out to be too
 * jittery on a real city walk, THAT is the measurement that justifies a fit.
 */
export function closingRate(trail, target) {
  const t = trail || [];
  if (t.length < 2 || !target
    || !Number.isFinite(target.lat) || !Number.isFinite(target.lon)) return null;
  const a = t[0];
  const b = t[t.length - 1];
  const span = b.at - a.at;
  if (!(span >= TRAIL_MIN_MS)) return null;
  return (metres(b, target) - metres(a, target)) / (span / 1000);
}

/**
 * What the series says about this stop, as a word the screen can print.
 *
 * `kind` is one of:
 *   'mot'       the distance is shrinking faster than standing still
 *   'fra'       it is growing
 *   'staar'     it is barely changing — you are waiting, not passing
 *   'vet-ikke'  the series has nothing to say
 *
 * 'vet-ikke' IS NOT 'fra'. The first must leave the screen alone; the second
 * pushes a stop down the list. A new reader, a fresh tab and a phone on a
 * table are all in the first state, and it is the commonest of the four.
 *
 * `etaS` is given only for 'mot' — an arrival time for a stop you are walking
 * away from would be a number with no meaning, and this app has shipped one of
 * those before.
 */
/**
 * Så mye avstanden må ha vokst fra bunnen før det er en passering, i meter.
 *
 * Over to fikser på ±10 m kan avstanden gå opp og ned med 20 m av støy alene.
 * 25 m er over det, og under det en buss tilbakelegger på tre sekunder. Ikke
 * målt på en ekte tur; samme forbehold som tallene i `api/ombord.js`.
 */
export const PASSERT_M = 25;

/**
 * Har sporet passert målet — bunnet ut og begynt å øke igjen?
 *
 * Endepunktene alene kan ikke se det. I 10 m/s spenner sporet 600 m, og et
 * stopp passert midt i det gir lavere avstand ved slutten enn ved starten —
 * «du nærmer deg den» om et stopp bak deg. Rapportert slik.
 *
 * Fiksenes egen usikkerhet legges til marginen, så to grove fikser ikke
 * leses som en passering.
 */
function _passert(trail, target) {
  let minI = -1, minD = Infinity;
  const d = trail.map(f => metres(f, target));
  d.forEach((x, i) => { if (x < minD) { minD = x; minI = i; } });
  const sist = d.length - 1;
  // Ligger bunnen på siste punkt, er differansen 0 og aldri over marginen —
  // en egen vakt for det ble prøvd og var død kode (en ekvivalent mutant).
  if (minI < 0) return false;
  const acc = f => (f && Number.isFinite(f.acc) ? f.acc : 0);
  const margin = Math.max(PASSERT_M, acc(trail[minI]) + acc(trail[sist]));
  return d[sist] - minD > margin;
}

export function approach(trail, target) {
  // Passert går foran endepunktsraten: den ser bare de to endene, og en
  // passering midt i sporet er nettopp det de to endene skjuler.
  if (Array.isArray(trail) && trail.length >= 2 && target
    && Number.isFinite(target.lat) && Number.isFinite(target.lon)
    && _passert(trail, target)) {
    return { kind: 'fra', rate: closingRate(trail, target), etaS: null };
  }
  const rate = closingRate(trail, target);
  if (rate == null) return { kind: 'vet-ikke', rate: null, etaS: null };
  if (Math.abs(rate) < STILL_MS) return { kind: 'staar', rate, etaS: null };
  if (rate > 0) return { kind: 'fra', rate, etaS: null };
  const t = trail[trail.length - 1];
  return { kind: 'mot', rate, etaS: Math.round(metres(t, target) / -rate) };
}
