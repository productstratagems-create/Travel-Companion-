/**
 * BESTE STOPP (v1.218.482) — den ENE rangeringen av stoppene nær brukeren, lest av alle flater.
 * Flyttet hit fra views/auto.js (som re-eksporterer) slik at også Velg rute, Utflukt, Utforsk, Fritid og tavla kan bruke den uten å dra inn auto.js.
 * Rekkefølge: avstandsbånd → hvilken vei du går → vane → viktighet innen gangavstand (antall reiser og retninger fremfor nærhet, api/stops.js `sammenlignViktighet`).
 */
import { usesOf } from './api/usage.js';
import { approach } from './trail.js';
import * as brukerKontekst from './kontekst.js';
import { nærViktigFørst, båndFor, stoppInfo, retningsViktig, fetchStoppLinjer, stoppInfoUtdatert } from './api/stops.js';
import { depUses } from './api/usage.js';
import { fastFørst } from './fasteStopp.js';
import { lesSagt } from './profil.js';
import { KOMBI_MIN_GEVINST_MIN } from './anbefaling.js';
import { state } from './state.js';

/**
 * How close counts as "you are standing there".
 *
 * A claim about GPS ACCURACY, not about transit: geo.js already refuses fixes
 * noisier than ACC_GATE = 40 m, so a stop within a hundred metres of an
 * accepted fix is somewhere the reader can see. Inside that band the app does
 * not argue with them, whatever the history says.
 */
export const CLOSE_M = 100;

/**
 * The nearby stops, best suggestion first.
 *
 * Asked for: "Rangér «du er ved» basert på bruk. Steder ofte i bruk kan
 * foreslås foran steder som er nærmere." That reverses v1.76.0's "nearest
 * wins, always" — which was right then, when the app preferred metro stations
 * and hid kerbside bus stops entirely. Now that every stop is in the list,
 * the nearest is often one the reader has never used: reported from
 * Mortensrud, where the stop they take every day sat fifth at 649 m behind
 * four they have never boarded.
 *
 * Three bands, in order:
 *
 *   1. within CLOSE_M   nearest first. You are standing there.
 *   2. used before      most used first, then distance.
 *   3. everything else  distance, exactly as before.
 *
 * Band 1 is the half that is easy to lose: without it, standing at a bus stop
 * you have never used would have the app name somewhere six hundred metres
 * away.
 *
 * With no history at all every stop falls to band 3, so a new reader sees
 * precisely today's list.
 */
/**
 * Which band a stop falls in — the one definition, read by both the ranking
 * and the margin that decides whether the heading may change.
 *
 * It was inline in `rankStops`, and `pickStop`'s margin was therefore written
 * in METRES while the ranking was not about metres. The browser probe caught
 * it: walking north, the ranking put the stop ahead of you first and the
 * margin kept the heading on the one behind you, because the one behind was
 * still the nearer of the two. The margin was guarding against the wrong
 * thing. One name, both callers.
 */
export function stopBand(s, uses, trail) {
  if (!s) return 2;
  // BAND 0 IS UNTOUCHED. You are standing there; the app does not argue with
  // you about where you are, whatever direction the series reads.
  if (s.distM != null && s.distM <= CLOSE_M) return 0;
  if (usesOf(s, uses) > 0) return 1;
  // A stop you are walking towards is worth as much as one you have used
  // before — it is the best evidence available about where you are going.
  return stopWay(s, trail) === 'mot' ? 1 : 2;
}

/**
 * What the series says about one stop, or 'vet-ikke'.
 *
 * 'vet-ikke' whenever the series cannot say — a fresh tab, a phone on a table,
 * two fixes a moment apart, a stop the geocoder gave without coordinates. That
 * is the commonest state of all, and in it the ranking is exactly what it was.
 */
export function stopWay(s, trail, nå = Date.now()) {
  // Felles brukerkontekst først (ukjent/utløpt → null → dagens logikk uendret).
  const k = (s && s.lat != null) ? brukerKontekst.retningTil({ id: s.id, lat: s.lat, lon: s.lon }, nå) : null;
  if (k) return k;
  return (trail && trail.length && s && s.lat != null)
    ? approach(trail, { lat: s.lat, lon: s.lon }).kind : 'vet-ikke';
}

/* LIK AVSTAND (v1.218.10): to stopp der avstanden skiller mindre enn dette,
 * står likt på avstand — da avgjør viktigheten. Skrittene er faste (0–59,
 * 60–119 …) så rekkefølgen er transitiv; prisen er at 59 og 61 m havner i
 * hvert sitt skritt. 60 m er under ett minutts gange. */
export const LIK_AVSTAND_M = 60;  // Brukes ikke fra v1.218.11 — erstattet av VIKTIG_GANG_M (api/stops.js). Står igjen, foldet.

/**
 * ÉN «MOT STOPPET» (v1.218.450, del A): ordet fra `stopWay` (kontekst først, så approach) og, bare når det er «mot», ETA fra approach. Rangeringen, setningen «du går mot den»
 * og «bak deg»-sorteringen leser alle dette; ingen kaller `approach` rått lenger. Ren.
 */
export function stoppRetning(s, trail, nå = Date.now()) {
  const kind = stopWay(s, trail, nå);
  const a = kind === 'mot' && trail && trail.length && s && s.lat != null ? approach(trail, { lat: s.lat, lon: s.lon }) : null;
  return { kind, etaS: a && a.kind === 'mot' ? a.etaS : null };
}

export function rankStops(list, uses, trail, viktigAv) {
  // WHICH WAY YOU ARE WALKING, which this function had no notion of at all: a
  // stop you are walking away from and one you are walking towards were both
  // just a number of metres to it.
  const way = (s) => stopWay(s, trail);
  const band = (s) => stopBand(s, uses, trail);
  const d = (s) => (s.distM == null ? Infinity : s.distM);
  // Approaching beats standing beats walking away, inside a band.
  const dir = (s) => ({ mot: 0, 'vet-ikke': 1, staar: 1, fra: 2 }[way(s)]);
  // Båndet følger stedet (v1.218.253): på bygda avgjør tilbudet også over 400 m.
  const viktigRekkefølge = nærViktigFørst(viktigAv, undefined, båndFor(Math.min(...(list || []).map(d))));
  return (list || []).slice().sort((a, b) =>
    (band(a) - band(b))
    // DIRECTION BEFORE HISTORY, and never above band 0: at the platform the
    // question is settled and the metres answer it.
    //
    // Walking away from a stop is live evidence about this trip; history is a
    // prior about trips in general. So your daily stop, being walked away
    // from, yields to one you are walking towards — which is the whole of
    // «hvilken linje vedkommende er interessert i». With no series every stop
    // reads 'vet-ikke', this comparison is always zero, and the order below is
    // exactly what it was before.
    || (band(a) === 0 ? 0 : dir(a) - dir(b))
    // Then count, and distance breaks the tie — so two equally used stops
    // still order predictably rather than by whatever the geocoder returned.
    || (band(a) === 1 ? usesOf(b, uses) - usesOf(a, uses) : 0)
    // VIKTIGHET SOM TIEBREAK, aldri i band 0: der står du.
    // NÆR OG VIKTIG (v1.218.11), aldri i band 0: der står du. Innen gangavstand
    // avgjør viktigheten, ellers avstanden. Gangruten går til det som vinner.
    || (band(a) === 0 ? d(a) - d(b) : viktigRekkefølge(a, b)));
}

/**
 * Which stop the heading names, given the list we have right now.
 *
 * Exported and pure, because the bug it fixes is invisible to any test that
 * renders once. Reported by screenshot: the heading read "Mortensrud 649 m"
 * while every one of the seven alternatives under it was NEARER, down to
 * 369 m. Reproduced in the browser, where it was worse than it looked — the
 * heading said "Mortensrud T · 20 m" beside alternatives at 446 m, so the
 * DISTANCE was stale too, not only the choice.
 *
 * The cause is a one-line guard, `if (!_stop && list.length)`. locateUser
 * resolves stops from the REMEMBERED position first so the screen has
 * something before GPS warms up (geo.js), then resolves again once you have
 * moved 200 m. The second, better answer never reached the heading: _stop was
 * no longer null, so the whole frozen object — name and metres — stayed.
 *
 * Two cases, and they are genuinely different:
 *
 *   not pinned  the app chose this stop, so a better answer replaces it.
 *   pinned      the READER chose it by tapping an alternative. That choice
 *               survives a new fix — but its distance is refreshed from the
 *               new list, because the reader picked a place, not a number.
 *
 * @returns {{stop: object|null, changed: boolean}} changed = a different stop
 */
export function pickStop(list, current, pinned, bandOf, nå = Date.now()) {
  const l = list || [];
  if (!current) return { stop: l.length ? l[0] : null, changed: !!l.length };
  if (pinned) {
    // Same place, current metres. Falls back to what we have when the reader's
    // stop drops out of range — losing their choice because they walked is
    // worse than a distance going briefly stale.
    const fresh = l.find(s => s.id === current.id);
    return { stop: fresh || current, changed: false };
  }
  if (!l.length) return { stop: current, changed: false };
  const top = l[0];
  if (top.id === current.id) { _utfordrer = null; return { stop: top, changed: false }; }
  // A MARGIN, SO THE HEADING DOES NOT FLUTTER.
  //
  // Direction entered the ranking in v1.141.0, and with it two stops you are
  // walking BETWEEN can take turns winning: every time you pass the midpoint
  // the closing rate changes sign and the name over the screen swaps. Nothing
  // on this screen is allowed to flicker.
  //
  // So a challenger has to be clearly better than the incumbent, and only
  // while the incumbent is still on offer at all — once it drops out of the
  // list it is not a close race any more, it is gone. `pinned` still outranks
  // everything, above; this is only about the choice the app makes itself.
  const held = l.find(x => x.id === current.id);
  // A BETTER BAND IS A REASON, and the margin does not apply to it: the
  // challenger is not merely a few metres nearer, it is a different kind of
  // candidate — the one you are walking towards rather than the one behind
  // you. The margin exists for the case where metres are the only difference.
  const better = bandOf ? bandOf(top) < bandOf(held || current) : false;
  // MARGINEN GJELDER BARE METER (v1.218.495). `top` er rangert FØRST: er den lenger unna enn det gamle stoppet, vant den på tilbud/retning/vane, ikke på meter — og «held.distM − top.distM < 40»
  // var da alltid sant (negativ differanse), så et bedre, lenger unna stopp kunne aldri overta det nærmeste som ble valgt før tilbudet var hentet (Stenbråten fast mens Mortensrud — T-bane — var best).
  // Nærmere utfordrer innen margin: hold (flimmervern for to like stopp). Lenger unna / samme avstand: bytt først når samme utfordrer har ligget først i PICK_HYSTERESE_MS.
  // BEDRE BAND ER OGSÅ BARE EN PÅSTAND OM RETNING, OG RETNING SVINGER MED GPS-STØY (MÅLT I EKTE APP (v1.218.562), «Kartet hopper frem og tilbake»): står du mellom to stopp, veksler hvem du «går mot» fra tikk til tikk;
  // med umiddelbart bytte ved «bedre band» byttet overskrift, kart og innramming 14 ganger på 40 s mellom Ljabru og Kantarellen. En utfordrer med bedre band må ligge først i PICK_BEDRE_MS i strekk (nullstilles
  // så snart den sittende er først igjen). Unntatt: du står ved det nye stoppet (band 0) — da er det ingenting å vente på. Det sittende stoppet ute av lista: som før, ingen dvelen.
  if (better && held && bandOf(top) !== 0) {
    if (!_utfordrer || _utfordrer.id !== top.id) _utfordrer = { id: top.id, siden: nå };
    if (nå - _utfordrer.siden < PICK_BEDRE_MS) return { stop: held, changed: false };
  }
  if (!better && held && held.distM != null && top.distM != null) {
    if (top.distM < held.distM) {
      if (held.distM - top.distM < PICK_MARGIN_M) { _utfordrer = null; return { stop: held, changed: false }; }
    } else {
      if (!_utfordrer || _utfordrer.id !== top.id) _utfordrer = { id: top.id, siden: nå };
      if (nå - _utfordrer.siden < PICK_HYSTERESE_MS) return { stop: held, changed: false };
    }
  }
  _utfordrer = null;
  return { stop: top, changed: true };
}
let _utfordrer = null;   // { id, siden }: stoppet som har ligget først i rangeringen uten å være nærmere enn det vi holder
/** Så lenge en lenger-unna utfordrer må ligge først i rangeringen før overskriften bytter (ro; viktighet endrer seg minutt for minutt). Hypotese, ikke målt på ekte turer. */
export const PICK_HYSTERESE_MS = 20_000;
/** Så lenge en utfordrer med BEDRE BAND (retning) må ligge først før overskriften bytter. Kortere enn PICK_HYSTERESE_MS: «du går mot den» er sterkere evidens enn viktighet; lengre enn støyen (1–3 s). Hypotese, målt mot emulert GPS-støy, ikke ekte turer. */
export const PICK_BEDRE_MS = 8_000;

/**
 * How much better a challenger must be before the heading changes, in metres.
 *
 * Wide enough to cover ordinary GPS wobble between two stops on the same
 * street, narrow enough that walking decisively towards one still wins. Not
 * measured against real traces — the sandbox has none — so this is the number
 * most likely to need moving once someone walks with it.
 */
export const PICK_MARGIN_M = 40;

/**
 * RANGERT: rankStops → fastFørst (dine faste stopp). Den ene kjeden Auto-tavle, Reise og alle andre flater leser.
 * `retningTelling` (Map id → avganger i valgt retning) gjør at et stopp der ingenting går din vei taper (som Auto-tavle).
 */
export function rangerStopp({ liste, uses, trail, viktigAv, sagt, nå, retningTelling = null }) {
  return fastFørst(rankStops(liste || [], uses, trail, retningsViktig(viktigAv, retningTelling)), sagt, nå);
}

/**
 * «BESTE STOPP NÅ» for flater som ikke har egen tavle (Velg rute, Utflukt, Utforsk, Fritid …): det rangerte valget fra stoppene geo.js fant,
 * ikke bare det nærmeste. Faller tilbake til nærmeste når lista er tom eller viktighet ikke er hentet (ukjent teller som 0). Ren mot `s`.
 * @returns stoppobjektet (samme form som state.nearestStation) eller null
 */
export function besteStoppNå(s = state, nå = Date.now()) {
  const liste = (s.nearestStations && s.nearestStations.length ? s.nearestStations : (s.nearestStation ? [s.nearestStation] : []))
    .filter(x => x && Number.isFinite(x.lat) && Number.isFinite(x.lon));
  if (!liste.length) return s.nearestStation || null;
  // REGN FERDIG FØR SVARET ENDRES (v1.218.525): uten tilbudsdata rangeres bare på avstand, og svaret ville bytte når tilbudet kom. Til grunnlaget er komplett (eller fristen er ute) står forrige svar, ellers nærmeste.
  const kjent = _klarGrunnlag(liste, nå);
  if (!kjent) return _bs.sist || s.nearestStation || null;
  // Tilbudet (avganger og retninger neste time) hentes i det stille for de nærmeste stoppene, husket per stopp (api/stops.js), så neste kall veier det fremfor avstand alene. Uten svar avgjør avstanden.
  try { const ids = liste.slice(0, 8).map(x => x.id).filter(id => id && stoppInfoUtdatert(id, nå)); if (ids.length) Promise.resolve(fetchStoppLinjer(ids, nå)).catch(() => {}); } catch { /* ingen viktighet */ }
  try {
    const svar = rangerStopp({ liste, uses: depUses(), trail: s.posTrail, viktigAv: x => stoppInfo(x.id), sagt: lesSagt(), nå })[0] || s.nearestStation || null;
    _bs.sist = svar;
    return svar;
  } catch { return s.nearestStation || null; }
}

/**
 * ER GRUNNLAGET FOR RANGERINGEN KOMPLETT? (v1.218.525) Én definisjon, brukt av Auto-tavla (`stoppAvklart`) og av `besteStoppNå`: tilbudet (`stoppInfo`) er kjent for de
 * AVKLAR_N nærmeste kandidatene, eller AVKLAR_MAKS_MS er gått (så det alltid ender, også ved dårlig nett og på bygda). Ren.
 */
export const AVKLAR_N = 5, AVKLAR_MAKS_MS = 8000;
export function rangeringKlar({ infoKjent, ms }) {
  if (Number.isFinite(ms) && ms >= AVKLAR_MAKS_MS) return true;
  return !!infoKjent;
}
/** Husket for besteStoppNå: når grunnlaget ble avklart, og forrige svar. Nullstilles når du er et annet sted (ingen av de nærmeste er de samme). */
const _bs = { start: null, klar: false, ids: [], sist: null };
export function _nullstillBesteStopp() { _bs.start = null; _bs.klar = false; _bs.ids = []; _bs.sist = null; }
function _klarGrunnlag(liste, nå) {
  const topp = liste.slice(0, AVKLAR_N), ids = topp.map(x => x.id);
  if (_bs.klar && ids.length && !ids.some(id => _bs.ids.includes(id))) _nullstillBesteStopp();   // flyttet
  if (_bs.klar) return true;
  if (_bs.start == null) _bs.start = nå;
  const infoKjent = topp.every(x => !x || !x.id || !!stoppInfo(x.id));
  if (rangeringKlar({ infoKjent, ms: nå - _bs.start })) { _bs.klar = true; _bs.ids = ids; return true; }
  return false;
}

/**
 * STOPPET DU STÅR VED (v1.218.849): det nærmeste innen CLOSE_M, ellers null. Rapportert: appen sendte deg til Brunas vei (4 min å gå) mens du sto ved Blakkens vei, der samme buss 71 går.
 * To regler for ro holdt på et stopp appen hadde valgt tidligere. Ro er til for støy, ikke for å overprøve hvor du faktisk står. Ren.
 */
export function stoppDuStårVed(list) {
  let best = null;
  for (const s of list || []) if (s && s.id && Number.isFinite(s.distM) && s.distM <= CLOSE_M && (!best || s.distM < best.distM)) best = s;
  return best;
}

/** Så mye tidligere framme et annet stopp må gi for å ta over som «beste stopp herfra» fra det forrige anbefalte (samme tall som bytte-radene og anbefalt-valget). */
export const ANBEFALT_STOPP_GEVINST_MIN = KOMBI_MIN_GEVINST_MIN;
/**
 * HVEM ER «BESTE STOPP HERFRA»? (v1.218.495) Svaret på «hvor skal jeg gå?» er ETT: stoppet den anbefalte avgangen går fra. Overskriften, gangtiden og kortet leser det samme.
 * Uten anbefaling faller den tilbake til ankeret (rangering, `rankStops`/`pickStop`). RO: det forrige anbefalte stoppet beholdes til et annet stopp gir minst
 * ANBEFALT_STOPP_GEVINST_MIN min tidligere framme, eller det forrige ikke lenger rekkes (`forrige.ankMs` ikke tall). Ukjent ankomst: følger anbefalingen. Ren.
 * @param ankerId     id til rangert anker-stopp
 * @param anbefalt    { stoppId, ankMs|null } for anbefalt avgang, eller null
 * @param forrige     { stoppId, ankMs|null } det som sto sist: ankomsten nå fra DET stoppet (null/NaN = rekkes ikke)
 * @param vedId       stoppet du står ved (`stoppDuStårVed`): går den anbefalte avgangen derfra, holdes ikke det forrige
 * @returns id til stoppet overskriften skal navngi
 */
export function velgHodeStopp({ ankerId, anbefalt, forrige = null, vedId = null }) {
  if (!anbefalt || !anbefalt.stoppId) return ankerId;
  if (anbefalt.stoppId === vedId) return vedId;
  if (anbefalt.stoppId === ankerId && !(forrige && forrige.stoppId !== ankerId)) return ankerId;
  if (forrige && forrige.stoppId && forrige.stoppId !== anbefalt.stoppId && Number.isFinite(forrige.ankMs) && Number.isFinite(anbefalt.ankMs)
    && anbefalt.ankMs > forrige.ankMs - ANBEFALT_STOPP_GEVINST_MIN * 60_000) return forrige.stoppId;
  return anbefalt.stoppId;
}
