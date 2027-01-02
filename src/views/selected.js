import { linjemerke } from '../ui/linjemerke.js';
import { festLappRydding } from '../ui/lappPlass.js';
import { AV_ORD, avLappTekst, målLappTekst } from '../ui/kartSymbol.js';
import { ZOOM, ramme } from '../ui/kartRamme.js';
import { STEG_TAK } from '../kartSteg.js';
import config from '../config.js';
import { erInnstilt } from '../innstilt.js';
import { normJid } from '../api/queries.js';
import { stoppIndeks } from '../api/paastigning.js';
import { clk, clkDay, dayPrefix, countdownText } from '../ui/fmt.js';
import { state, intervals } from '../state.js';
import { posGråNå, walkInfo, walkMinsTo, minsToLeave, reachCls, haver, findArr, isWalkActive, walkFocus, loadWalkBuffer } from '../geo.js';
import { gangGjelder } from '../api/ombord.js';
import { plattformTekst } from '../bytte.js';
import { belegg, beleggTekst } from '../api/belegg.js';
import { ensureApproach, approachPoints, approachManøvrer, nullstillOmruting, omrutingGrense } from '../api/approach.js';
import { navigasjonTilstand, varselFor, avvikSteg, svingListe, punktFramover } from '../gangNavigasjon.js';
import { taleFor, si, norskStemme } from '../ui/stemme.js';
import { åpneGangkart, SKRÅ_GRADER } from '../ui/gangKart.js';
import { metresBetween } from '../haversine.js';
import { startGlid, GLID_SNAP_M } from '../ui/prikkGlid.js';
import { ferdMål, flyttKart } from '../ui/ferdGlid.js';
import { settKnapperad } from '../ui/reisekort.js';
import { lagKompassLytter } from '../ui/kompassLytter.js';
import { nesteDreining, dinPlass, retningPåSkjerm, gangZoom, GANG_ZOOM } from '../kartDreining.js';
import { velgKurs, KOMPASS_MAKS_UNØYAKTIGHET } from '../kompass.js';
import { retningGrader } from '../stoppFakta.js';
import { fetchJourneyMeta, fetchArrBoard } from '../api/entur.js';
import { uthevAvgang } from '../ui/stasjonslag.js';
import { leggTil as leggTilVerktøy, sett as settVerktøy } from '../ui/kartVerktoy.js';
import { quayLatLon, legShape, journeyPoints, _rowDest, påstigningTs, gåTilTekst } from '../api/adapt.js';
import { fetchWeather, forecastAt, weatherAdvice } from '../api/weather.js';
import { vedMåletHtml, synligeSteder, åpneStedArk } from '../ui/vedMålet.js';
import { hentStederVedStopp, stederCache } from '../api/stederVedStopp.js';
import { gjeldendeGrupper } from '../stedsgrupper.js';
import { loadFavs, addTimedFav, removeFav } from '../ui/favs.js';
import { placeName } from '../api/place.js';
import { addLegToPlan, isLegInPlan , oppgraderPlanEtappe, reiser, kandidatReise, loadPlan, loadPlanKonkret, erIMaler } from '../api/plan.js';
import { shareLegCalendar, canOfferCalendar } from '../api/calShare.js';
import { updatePlanCtx } from './plan.js';
import { logMsg } from '../ui/log.js';
import { esc } from '../ui/fmt.js';
import { gnistHtml } from '../ui/gnist.js';
import { oppRadHtml } from '../ui/opplevelserRad.js';
import { reisetidMin, reisetidTekst } from '../ui/reisetid.js';
import { reiselop, reiseSammendrag, kartPunkter, kartUtsnitt } from '../ui/reiselop.js';
import { ankomstRader } from '../ui/ankomstFakta.js';
import { stegMål } from '../ui/avgangSteg.js';
import { påLappTid } from '../ui/påLappTid.js';
import { punktIRekter } from '../ui/glyfHindring.js';
import { gangvisningVis, gangStripe, stripeTopp } from '../ui/gangvisning.js';
import { holdVåken } from '../ui/vekkelås.js';
import { fartMedRo } from '../kartSteg.js';
import { flyAvDetaljHtml } from '../ui/flyFrist.js';
import { visStopp, målNavn, MÅL_ORD } from '../stopId.js';
import { stoppestedKjent, hentStoppested } from '../api/stoppested.js';
import { hentKaiKoder, plattformFakta } from '../api/kaiKode.js';
import { faktaTekst, kjøreretning } from '../plattformFakta.js';
import { kjørePilHtml } from '../ui/retningPil.js';
import { show } from '../ui/nav.js';
import { startBoard, boardRows, RUTE_KART_FORMER, ruteFokusData, rekkeFor } from './board.js';
import { rekkTekst, rekkLinje } from '../rekkLengerNed.js';
import { endretFraRekk, endretMerkeHtml } from '../ui/endretSted.js';
import { nesteSving, svingTekst, kursNå, avstandTilRute, SVING_PÅ } from '../gangSteg.js';
import { stopsAhead, stoppValgHtml, flettLiveKall } from '../ui/stoppVelger.js';
import { avstigningsKilde } from '../ui/avstigningsEtappe.js';
import { nyIkonTilstand, tegnOppIkoner } from '../ui/opplevelserKart.js';
import { loadFreq } from '../api/usage.js';
import { hentOpplevelser } from '../api/opplevelserKilder.js';
import { logEvent } from '../api/eventLog.js';
import { målStopp, opplevelserForPanel, oppKartPunkter, stoppNøkkel, OPP_TEKST, OPP_MAKS, SIDE } from '../opplevelserVedMål.js';
import { kartForm, settKartForm } from '../ui/kartVerktoy.js';
import { nesteFokus, fokusRamme, fokusTekst, FOKUS_IKON, KART_FOKUS, detaljFokusData, nesteAvgangFokus, avgangFokusNeste } from '../ui/kartFokus.js';
/** Avgangsdetalj-kartets form (v1.218.163), samme regel som Rute og Underveis. */
export const DETALJ_FORM_KEY = 't.detaljKartForm';
let _selFokus = 'oversikt';
let _selGangGjelder = false;   // gangen gjelder nå (syklusen har da «gangen» først, v1.218.825)
/**
 * Fokusknappen, ett sted (v1.218.164). «utsnitt» er et zoomet bytte eller
 * gangen dit — ikke et steg i syklusen, så neste trykk er «oversikt»: hele
 * reisen. Det var jobben til «◱ hele reisen», som nå er foldet.
 */
function _tegnSelFokus() {
  if (!_selMap) return;
  const utsnitt = _selFokus === 'utsnitt';
  settVerktøy(_selMap, 'fokus', { ikon: utsnitt ? FOKUS_IKON.spor : FOKUS_IKON[_selFokus],
    tekst: 'Vis ' + avgangFokusNeste(_selFokus, _selGangGjelder), aktiv: _selFokus !== 'oversikt' });   // knappen sier hva neste trykk gir (v1.218.825)
}
import { renderAlertsInto } from '../ui/alerts.js';
import { fmtMins, varighetTekst } from '../ui/fmt.js';
import L from 'leaflet';
import { BRUKER_BLÅ, createMap, bindMapExpand, fitExpandedMap, drawRoute, drawWalk, userDot, drawLeg, fitPadding, gangkartStil, settGangkart, brukerPrikk } from '../ui/map.js';
import { tokens } from '../ui/themeTokens.js';
import { makeVehicleIcon, VEHICLE_MARKER_OPTS } from '../ui/mapIcons.js';
import { departureVehicle, depLineRef, depMode, SRC_LABEL } from './trainPosition.js';
import { VEHICLE_NOUN } from '../api/posSource.js';
import { livePosFeed } from '../api/vehicles.js';
import { påstigningsId, bildeFor, bildeTekst, visBilde } from '../stoppbilde.js';
import { hentStoppbilder, hentStoppbilde } from '../api/stoppbilder.js';
import { hvorErDu } from '../geo.js';  // ett navn for «hvor du er» (v1.218.428)

function cleanName(s) { return (s || '').replace(/,\s*\S.*$/, '').replace(/\s+T$/i, '').trim(); }

// Walk-deadline sub-line. States the remaining margin as a fact and leaves the
// decision to the reader — colour carries the urgency, the words don't command.
function leaveByMsg(rcls, mtl, depTs, now) {
  if (rcls === 'missed') {
    // «Passert» leste som en motsigelse ved siden av «til avgang 16 min» (v1.218.815). Tallet sier det det er: så mye mangler for å rekke den.
    return '<span style="color:#dc2626">rekker ikke · mangler ' + fmtMins(Math.abs(mtl)) + '</span>';
  }
  // «igjen» belongs to a duration. Past the horizon this is a clock face, and
  // the word is dropped with it — countdownText says which it handed back
  // rather than leaving the caller to test the threshold again.
  const cls = rcls === 'r-far' ? 'soft' : rcls === 'r-now' ? 'go' : 'amber';
  const ct = countdownText(rcls, mtl, depTs, now);
  return '<span class="' + cls + '">' + esc(ct.text) + '</span>' + (ct.counting ? ' igjen' : '');
}

/**
 * The whole sub-line, built ONCE.
 *
 * It was assembled twice — «gå senest HH:MM · » + leaveByMsg at the initial
 * render, and leaveByMsg alone in the refresher, so the «gå senest» half
 * vanished the moment journey metadata arrived. And past the horizon the two
 * halves said the same thing: the probe printed «gå senest 11:18 · i morgen
 * 11:25», a clock face twice on one line. Past the horizon the deadline alone
 * is the fact; the departure is already the hero above it.
 */
/**
 * Hvilken vei, og hvor langt, til stoppet du skal gå på.
 *
 * Kartet her er 130 px, og det tallet er en MÅLING: v1.103.1 krympet det så
 * «reis» klarerer bunnmenyen. Men 130 px ligger under grensen der
 * `stopsReadable` (`ui/map.js`) beholder noen stopp-punkter i det hele tatt,
 * så kartet er én strek og to etiketter. Det kan ikke løses ved å gjøre det
 * høyere uten å kaste målingen.
 *
 * Så svaret kartet ikke klarer å gi, gis med ord og en pil i stedet: retning
 * og avstand til påstigningsstoppet. Visjonen spør «hvor er stoppet, hvordan
 * kommer jeg meg dit» — og en pil på én linje svarer bedre enn 130 px grå
 * flate.
 *
 * SI HVA DU IKKE VET. Uten posisjon vises ingen pil. En pil som peker
 * nordover fordi den ikke vet bedre er verre enn ingen pil.
 */
/**
 * AVGJØRELSEN, skilt fra tegningen — og eksportert, så den kan måles.
 *
 * Første utgave lå inne i `_retningHtml` og ble forsøkt prøvd i nettleseren.
 * Prøven meldte «vet ikke hvor du er» i ALLE tilfeller, også der posisjonen
 * var sådd — fordi `state.statLL` fylles av tavla, og prøven aldri laster en
 * tavle. Instrumentet målte ingenting, og et grønt «ingen pil» så ut som et
 * svar.
 *
 * Regelen har derfor et navn og en ren form nå. Samme grep som `_timesHtml`
 * og `catchable` i auto.js.
 *
 * @returns {{kind:'ukjent'|'ved'|'retning', deg?:number, dist?:number, mins?:number}}
 */

/**
 * REISESAMMENDRAGET (v1.218.35): det appene som har satt standarden for
 * avgangsdetaljer viser uten å skrolle — hvor og fra hvilket spor, når, om
 * tiden er sanntid eller rutetid, og når og hvor du er framme. Alt dette sto
 * her før, men sammenfoldet under «reiseplan ▾» når det var tid for å gå.
 * Ren, så innholdet prøves uten DOM.
 */
export function sammendragHtml(o) {
  const { fra, spor, avg, rute, sanntid, til, ank, min, ankSpor, belegg: bl, rader } = o || {};
  if (!Number.isFinite(avg)) return '';
  const forsinkMin = Number.isFinite(rute) ? Math.round((avg - rute) / 60000) : 0;
  const tidsmerke = sanntid
    ? '<span class="ss-rt is-sanntid">sanntid</span>'
    : '<span class="ss-rt is-rutetid">rutetid</span>';
  const linje1 = '<div class="ss-rad">'
    + '<span class="ss-sted">' + esc(fra || '') + '</span>'
    + (spor ? '<span class="ss-spor">' + esc(spor) + '</span>' : '')
    + '<span class="ss-tid">' + clk(avg) + '</span>'
    + (forsinkMin >= 2 ? '<span class="ss-forsink">+' + forsinkMin + '</span>' : '')
    + tidsmerke
    + '</div>';
  // RADER (v1.218.820): avstigning og mål hver for seg når en gåtur følger (ui/ankomstFakta.js).
  const radHtml = r => '<div class="ss-rad ss-ank">'
    + '<span class="ss-pil" aria-hidden="true">→</span>'
    + '<span class="ss-sted">' + (r.gå ? 'gå ' + varighetTekst(r.gå) + ' til ' : '') + esc(r.sted || '') + '</span>'
    + (r.spor ? '<span class="ss-spor">' + esc(r.spor) + '</span>' : '')
    + '<span class="ss-tid">' + clk(r.ms) + '</span>'
    + (Number.isFinite(r.min) ? '<span class="ss-min">' + varighetTekst(r.min) + '</span>' : '')
    + '</div>';
  const linje2 = Array.isArray(rader) && rader.length ? rader.map(radHtml).join('') : Number.isFinite(ank)
    ? '<div class="ss-rad ss-ank">'
      + '<span class="ss-pil" aria-hidden="true">→</span>'
      + '<span class="ss-sted">' + esc(til || '') + '</span>'
      + (ankSpor ? '<span class="ss-spor">' + esc(ankSpor) + '</span>' : '')
      + '<span class="ss-tid">' + clk(ank) + '</span>'
      + (Number.isFinite(min) ? '<span class="ss-min">' + varighetTekst(min) + '</span>' : '')
      + '</div>'
    : '';
  const b = bl ? beleggTekst(bl) : null;
  const linje3 = b && b.kort ? '<div class="ss-rad ss-belegg" title="' + esc(b.fullt) + '">' + esc(b.kort) + '</div>' : '';
  return '<div class="sel-summary">' + linje1 + linje2 + linje3 + '</div>';
}

export function retningInfo(her, stopp, walk) {
  if (!her || !stopp || !Number.isFinite(stopp.lat) || !Number.isFinite(stopp.lon)) {
    return { kind: 'ukjent' };
  }
  const deg = retningGrader(her, stopp);
  // `deg` er null når punktene faller sammen — da STÅR du der, og en pil
  // ville pekt i en tilfeldig retning.
  if (deg == null || !walk || !Number.isFinite(walk.dist)) return { kind: 'ved' };
  return { kind: 'retning', deg, dist: walk.dist, mins: walk.mins };
}

function _svingHtml(rekk) {
  if (!hvorErDu().gangGjelder) return '';
  const navn = rekk ? rekk.stopp.navn : (state.sel && state.sel._fra && state.sel._fra.name) || null;
  // Av sammen med Auto (v1.218.230, SVING_PÅ i gangSteg.js): ikke etter proven.
  const t = SVING_PÅ ? svingTekst(nesteSving(approachPoints(), hvorErDu().ll, kursNå(state.posTrail)), navn) : '';
  return t ? '<div class="sel-sving">' + esc(t) + '</div>' : '';
}
function _retningHtml(dir, rekk) {
  // GANGTIDEN KOMMER FRA `walkInfo()`, ikke fra et nytt kall til walkMinsTo.
  //
  // Første utgave her regnet den selv — og gikk dermed utenom `state.walkOvr`,
  // den manuelle overstyringen `walkInfo` håndterer. To steder som regner det
  // samme tallet, og de ville vært uenige nøyaktig for leseren som hadde satt
  // gangtiden sin selv. Skjermen bruker `walkInfo()` overalt ellers.
  // Rekkes avgangen lenger ned (v1.218.176), peker pila dit — ikke til stoppet du ikke rekker.
  const r = rekk
    ? retningInfo(hvorErDu().ll, { lat: rekk.stopp.lat, lon: rekk.stopp.lon }, { dist: (hvorErDu().til(rekk.stopp) || { distM: 0 }).distM, mins: rekk.gangMin })
    : retningInfo(hvorErDu().ll, _selStoppLL(dir), _selGang(dir));
  if (r.kind === 'ukjent') {
    return '<div class="sel-heading sel-heading-ukjent">'
      + 'vet ikke hvor du er — ingen retning til stoppet</div>';
  }
  if (r.kind === 'ved') {
    return '<div class="sel-heading sel-heading-ukjent">du står ved stoppet</div>';
  }
  const dist = r.dist < 1000 ? r.dist + ' m' : (r.dist / 1000).toFixed(1) + ' km';
  return '<div class="sel-heading">'
    + '<span class="sel-heading-arrow" style="transform:rotate(' + Math.round(r.deg) + 'deg)"'
    + ' aria-hidden="true">↑</span>'
    + '<span class="sel-heading-dist">' + dist + '</span>'
    + '<span class="sel-heading-walk">' + varighetTekst(r.mins) + ' å gå</span>'
    + '</div>'
    // NESTE SVING (v1.218.192, src/gangSteg.js): bare ved beslutningspunkter.
    + _svingHtml(rekk);
}

export function _subLine(rcls, mtl, leaveByTs, depTs, now) {
  // clkDay, not clk: a departure tomorrow has a deadline tomorrow, and «gå
  // senest 11:19» beside a hero reading «i morgen» invited the reader to leave
  // today. The prefix is empty for today, so nothing changes in the ordinary
  // case.
  const deadline = 'gå senest ' + clkDay(leaveByTs, now);
  if (rcls === 'r-far') return deadline;
  // «45 min igjen» er det store tallet rett over, en gang til. Det står bare
  // når det sier noe tallet ikke sier («passert for 3 min siden»).
  if (rcls !== 'missed' && countdownText(rcls, mtl, depTs, now).counting) return deadline;
  return deadline + ' · ' + leaveByMsg(rcls, mtl, depTs, now);
}

/**
 * The hero's class, and the hero itself — each defined ONCE.
 *
 * Both were written twice: renderSelected built `ltCls` and the number at
 * :317/:332, and the post-fetch refresher built `ltCls` again at :755 and then
 * wrote a BARE CLOCK TIME into the same element. So the big number silently
 * changed form the moment journey metadata arrived — a countdown before the
 * fetch, a clock face after it, in the largest type on the screen. Nobody
 * decided that; the two copies simply disagreed.
 */
function _ltCls(rcls) {
  return rcls === 'r-far'  ? 'lt-far'
    : rcls === 'r-ok'   ? 'lt-ok'
    : rcls === 'r-soon' ? 'lt-soon'
    : rcls === 'r-now'  ? 'lt-now'
    : 'lt-late';
}

/** @returns {{num: string|number, unit: string, lbl: string}} */
export function _hero(secsToLeave, depTs, now, rcls) {
  // Past the horizon the hero stops counting down and names the departure.
  // Derived from the bucket, like every other consequence of the horizon.
  if (rcls === 'r-far') {
    // The DAY goes in the label, the clock in the hero. «I MORGEN 11:26» as
    // one giant string is mostly letters, is 358px wide on a 390px screen, and
    // repeats the «avgår» card below it verbatim. Split, it reads as one fact
    // with its qualifier — and the hero stays a number, which is what the type
    // at 16vw was designed for.
    return { num: clk(depTs), unit: '', lbl: ('avgang ' + dayPrefix(depTs, now)).trim() };
  }
  if (secsToLeave < 0) {
    return { num: Math.max(0, Math.floor((depTs - now) / 60000)), unit: 'min', lbl: 'til avgang' };
  }
  if (secsToLeave < 60) return { num: secsToLeave, unit: 'sek', lbl: 'til du bør gå' };
  if (secsToLeave < 3600) {
    return { num: Math.floor(secsToLeave / 60), unit: 'min', lbl: 'til du bør gå' };
  }
  const h = Math.floor(secsToLeave / 3600), rm = Math.floor((secsToLeave % 3600) / 60);
  return { num: h + ' t', unit: rm > 0 ? varighetTekst(rm) : '', lbl: 'til du bør gå' };
}

let _selWeather = null;
/* REISEPLAN-FOLDEN HUSKER AT DU ÅPNET DEN. `#s-content` skrives om ved hver
 * oppfriskning, og en ny `<details>` er lukket. Rapportert: den lukket seg
 * igjen rett etter trykket. Nullstilles når du forlater skjermen, så en ny
 * avgang starter lukket. */
let _foldÅpen = false;
export function foldÅpen() { return _foldÅpen; }
/* «LAGRE ▾» HUSKER DET SAMME (v1.218.819): `#s-ctas` bygges på nytt hvert sekund, og en ny <details> er lukket. Rapportert: menyen åpnet seg og lukket seg umiddelbart. */
let _lagreÅpen = false;
export function lagreÅpen() { return _lagreÅpen; }
/* «hvis byttet ryker»-foldene i reiseløpet (v1.218.819): samme grunn, én per bytte. */
const _reserveÅpen = new Set();
export function reserveÅpen(k) { return _reserveÅpen.has(String(k)); }
if (typeof document !== 'undefined') {
  // `toggle` bobler ikke, derfor capture.
  document.addEventListener('toggle', e => {
    const d = e.target;
    if (d && d.classList && d.classList.contains('itin-fold')) _foldÅpen = d.open;
    if (d && d.classList && d.classList.contains('cta-lagre')) _lagreÅpen = d.open;
    if (d && d.classList && d.classList.contains('rl-reserve-fold') && d.dataset) { if (d.open) _reserveÅpen.add(d.dataset.rlRes); else _reserveÅpen.delete(d.dataset.rlRes); }
  }, true);
}

function _selWeatherHtml(arrT) {
  if (!_selWeather) return '<span class="sel-wx-loading">laster vær…</span>';
  if (_selWeather._err) return '';
  const w = _selWeather;
  const nowParts = [w.icon + ' ' + w.temp + '°'];
  if (w.wind >= 12) nowParts.push(w.wind + ' m/s');
  if (w.precip >= 0.3) nowParts.push(w.precip.toFixed(1) + ' mm');
  let html = '<span class="sel-wx-now">' + nowParts.join(' · ') + '</span>';

  if (arrT && w.forecast) {
    const arrTs = new Date(arrT).getTime();
    if (arrTs > Date.now() + config.arrivalForecastMinMs) {
      const fc = forecastAt(w.forecast, arrT);
      if (fc) {
        const fcAdv = weatherAdvice(fc.temp, fc.precip, fc.wind,
          { feels: fc.feels, precipProb: fc.precipProb });
        const fcParts = [fc.icon + ' ' + fc.temp + '°'];
        if (fc.feels != null && Math.abs(fc.feels - fc.temp) >= 2) fcParts.push('føles som ' + fc.feels + '°');
        if (fc.wind >= 12) fcParts.push(fc.wind + ' m/s');
        if (fc.precipProb != null && fc.precipProb >= 20) fcParts.push(fc.precipProb + '% regn');
        else if (fc.precip >= 0.3) fcParts.push(fc.precip.toFixed(1) + ' mm');
        html += '<span class="sel-wx-arr"> → ved ankomst ' + fcParts.join(' · ') + '</span>';
        if (fcAdv && fcAdv !== w.advice) {
          html += '<span class="sel-wx-adv">' + fcAdv + '</span>';
        }
      }
    }
  }

  if (w.advice && (!arrT || new Date(arrT).getTime() < Date.now() + config.arrivalForecastMinMs)) {
    html += '<span class="sel-wx-adv">' + w.advice + '</span>';
  }

  return html;
}

// ── Route map ────────────────────────────────────────────────
let _selMap = null, _selLayer = null;
/* Utsnittene radene i reiseløpet zoomer til (`kartUtsnitt`), satt når kartet
 * tegnes. Fra de samme rå etappene som tabellen, så «e1» er samme etappe
 * begge steder. */
let _selGeo = null;
/* Hele reisens punkter og gangen til stoppet, til «hele reisen»-knappen.
 * Reiser uten etapper har ingen `kartUtsnitt`, så knappen leser disse. */
let _selFrame = [];
let _selGå = [];
/** Omtrent høyden på en permanent etikett over eller under et punkt. */
const ETIKETT_PX = 30;

/* RAD → KART (v1.209.0). Et trykk på en etappe eller et bytte i reiseløpet
 * zoomer kartet dit — proven, det Google og Ruter gjør. ÉN delegert lytter:
 * tabellen bygges på nytt ved hver oppfriskning, og en lytter per rad ville
 * blitt borte med den. */
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const rad = e.target && e.target.closest && e.target.closest('[data-rl]');
    if (!rad || !_selMap || !_selGeo) return;
    const k = rad.getAttribute('data-rl');
    const geo = (k[0] === 'e' ? _selGeo.e : _selGeo.b)[Number(k.slice(1))];
    if (!geo || !geo.length) return;
    // Polstringen etter regelen, ikke et tall — mapVoice.test.js fanget
    // `[40, 40]` her i første utgave.
    const el = document.getElementById('sel-map');
    // + ETIKETTENE. Et zoomet bytte har en etikett over og en under; uten
    // plass til dem ble begge klippet av kartets kant — sett i prøven.
    const pad = fitPadding(el ? el.clientHeight : 200) + ETIKETT_PX;
    ramme(_selMap, geo, ZOOM.PLATTFORM, { pad, animer: true });
    // ÉN KNAPP (v1.218.164): fokusknappen sier «hele reisen»; «hele» er foldet.
    _selFokus = 'utsnitt'; _tegnSelFokus();
    const wrap = document.getElementById('sel-map-wrap');
    if (wrap && wrap.scrollIntoView) wrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
/* To variabler, og ikke flere: selve feeden bor i `api/vehicles.js`, så
 * denne fila slipper å holde en tredje kopi av luka board og track hadde. */
let _selVehMarker = null, _selVehIconKey = null;
/* GANGVISNINGEN (v1.218.824): kartet stort og zoomet på gangen til stoppet, med stripe. `_gangFør` = formen kartet hadde; ikke huskt (ingen settKartForm). */
let _gangFør = null, _gangDep = null;
let _gangFoto = null;   // bilde av stoppet (v1.218.843): {fil, navn, bilde, bedt, sto}
/* GANGENS EGET LAG (v1.218.837): streken og prikken flyttes uten at kartet bygges om. Før sto prikken der du var da kartet ble tegnet, og en ny rute bygde kartet om og lukket navigasjonen. */
let _selGangLag = null, _selGangSig = null, _selPrikk = null, _gangMål = null, _gangRuteSett = null, _gangKompassMeldt = false;
/** Hvor du er mens du navigerer: den rå GPS-en (ro-punktet ligger opptil 30 m bak, og ville sagt «om 60 m» 25 m fra svingen). Et sted du valgte selv går foran. */
function _gangPos(h) { return (_gangFør && !h.valgt && h.gps) || h.ll; }
/** GLIDNINGEN I FART (v1.218.848): prikken og kartet mellom målingene. Til fots gjelder målingen; svinger og avvik regnes alltid av den. */
let _gangGlid = null, _gangGlidPos = null;
function _gangGlidStopp() { if (_gangGlid) _gangGlid.stopp(); _gangGlid = null; _gangGlidPos = null; }
function _gangVist(h) { const p = _gangPos(h); return p && _gangGlidPos && h.iFart && metresBetween(_gangGlidPos, p) < GLID_SNAP_M ? _gangGlidPos : p; }
function _gangGlidStart() {
  const start = _gangPos(hvorErDu()); if (_gangGlid || !start) return;
  const mål = ferdMål();
  _gangGlid = startGlid({ start, hent: mål, sett: p => {
    if (!_selMap || !_gangFør) return;
    _gangGlidPos = p; if (_selPrikk) _selPrikk.flytt([p.lat, p.lon]); if (_gk.kart) _gk.kart.flytt(p);
    if (!_gangFølg || _drei.beveger) return;
    if (_drei.på && _gk.kart) _gk.kart.hold(_dinPlass(), _gangZoomNå());
    else if (_drei.på) { const d = _dreiAvstand(); if (d) flyttKart(_selMap, Math.round(d.x), Math.round(d.y)); }
    else _gangIBildet(p, false);
  } });
  if (!_gangGlid.aktiv) _gangGlidStopp();
}
/** Gangen som vises: i navigasjonen til punktet du navigerer til, fra der du er. */
function _gangTid() { return (_gangFør && _gangMål && walkMinsTo(_gangMål, _gangPos(hvorErDu()))) || _selGang(_selDir()); }
/**
 * Kartnøkkelen: kartet bygges om når den endrer seg. Mens du navigerer teller bare reisen — en ny rute, en rute som kom sent og en avgang som gikk, skal ikke lukke navigasjonen (v1.218.837).
 */
export function kartNøkkel({ reise, gangPunkter, avgått, navigerer, forrige }) {
  if (navigerer && forrige && forrige.startsWith(reise + '|gang:')) return forrige;
  return reise + '|gang:' + gangPunkter + (avgått ? '|avgått' : '');
}
/** Streken til stoppet og prikken din, tegnet på nytt bare når de har endret seg. */
function _tegnGang(gangrute, på, visGang) {
  if (!_selMap || !_selGangLag) return;
  const h = hvorErDu(), pos = _gangPos(h), vist = _gangVist(h);
  if (!pos) { _selGangLag.clearLayers(); _selGangSig = null; _selPrikk = null; _selGå = []; return; }
  const linje = visGang && på ? gangLinje(gangrute, pos, på) : [], sig = JSON.stringify(linje);
  if (sig !== _selGangSig || !_selPrikk) {
    _selGangLag.clearLayers(); _selGangSig = sig; _selGå = linje;
    if (linje.length) drawWalk(_selGangLag, linje);
    _selPrikk = userDot(_selGangLag, vist, { radius: 6, kurs: () => _gangFør ? _gangKurs(hvorErDu()) : kursNå(state.posTrail) });
  } else _selPrikk.setLatLng([vist.lat, vist.lon]);
}
/** For testen: kartet. */
export function _selKart() { return _selMap; }
/** For testen: hvor prikken står. */
export function _selPrikkLL() { const m = _selPrikk && _selPrikk.getLayers().find(x => x.getElement && x.options.icon); return m ? { lat: m.getLatLng().lat, lon: m.getLatLng().lng } : null; }
function _gangStripeTekst(dep) {
  const w = _gangTid(), på = dep && dep._rekkLengerNed ? dep._rekkLengerNed.stopp.navn : ((dep && dep._gåTil && dep._gåTil.navn) || (dep && dep._fra && dep._fra.name) || (_selDir() && _selDir().from) || '');
  const ts = påstigningTs(dep), senest = Number.isFinite(ts) && w && Number.isFinite(w.mins) ? clk(ts - w.mins * 60000) : '';
  return gangStripe({ navn: visStopp(cleanName(på)), distM: w && w.dist, mins: w && w.mins, oppM: w && w.opp, senestTekst: senest, fmtVarighet: varighetTekst, avgått: new Date(dep && dep.expectedDepartureTime).getTime() < Date.now() });
}
let _gk = { kart: null, laster: null, skrå: false }, _gangKompass = null, _gangMelding = null, _gangStemme = false, _gangSistSagt = new Set(), _gangFramTimer = null, _gangLukk = { fn: null }, _gangListeÅpen = false, _gangAvvik = null, _gangSistVibrert = new Set(), _gangFølg = true, _gangFart = null, _gangSluppLås = null;
/** Følg meg (v1.218.827): holder deg i bildet (panInside, ikke sentrering: Ro), og zoom etter fart med ro. Brukeren som drar i kartet eier det (kartregler §5) til «Følg meg» trykkes. */
/** GANGKARTET (v1.218.839, src/ui/gangKart.js): MapLibre oppå kartet mens det dreier, så gatenavnene står rett vei, eller på skrå. Med Kartverkets kart bare på skrå: navnene er en del av bildet, og rett ovenfra gjør kartet under samme nytte uten nedlasting (v1.218.842). Til det er klart, og hvis det svikter, dreier kartet under. */
async function _gkÅpne() {
  const { stil, navnRettVei } = gangkartStil(_selMap), pos = _gangPos(hvorErDu());
  if (_gk.kart || _gk.laster || !_selMap || !pos || !(navnRettVei || _gk.skrå)) return;
  const min = _gk.laster = {}, boks = document.createElement('div');   // `min`: lukkes og åpnes det mens vi laster, gjelder bare den siste
  boks.className = 'sel-gangkart laster'; _selMap.getContainer().appendChild(boks);
  // Kartet under skal ikke merke fingrene dine (ellers drar det seg selv, og henter fliser ingen ser).
  ['touchstart', 'touchmove', 'pointerdown', 'mousedown', 'wheel', 'dblclick', 'click'].forEach(h => boks.addEventListener(h, e => e.stopPropagation()));
  const t = tokens(), ink = getComputedStyle(document.documentElement).getPropertyValue('--map-ink').trim() || '#05070d';
  const kart = await åpneGangkart(boks, { stil, pos, zoom: _gangZoomNå(), dreining: _selMap.getBearing(), plass: _dinPlass(), farger: { gang: t.accent, kant: ink, du: BRUKER_BLÅ }, vedBrukerTar: _gangSlippFølg, vedSvikt: _gkLukk });
  if (_gk.laster !== min || !_drei.på || !kart) { if (kart) kart.lukk(); boks.remove(); if (_gk.laster === min) { _gk.laster = null; _gkSviktet(); } return; }
  _gk.laster = null; _gk.kart = kart; kart.settSkrå(_gk.skrå); _gangZ = null; _gkVis();
  kart.drei(_drei.beveger ? _drei.grader : _selMap.getBearing(), _dinPlass(), _gangZoomNå()); boks.classList.remove('laster');
  if (_gk.skrå) _gangMelding = null;
}
/** Kartet på skrå finnes bare her; sviktet det, sies det. Rett ovenfra står kartet under, og da er det ingenting å si. */
function _gkSviktet() {
  if (!_gk.skrå) return;
  _gk.skrå = false; _gkKnapp(); _gangMelding = { tekst: 'kartet på skrå kunne ikke lastes', til: Date.now() + 6000 };
}
function _gkKnapp() { if (_selMap) settVerktøy(_selMap, 'gate', { aktiv: _gk.skrå, tekst: _gk.skrå ? 'Kartet rett ovenfra' : 'Kartet på skrå' }); }
function _gkLukk() {
  const var_ = !!_gk.kart; _gk.laster = null; _gangZ = null;
  if (_gk.kart) { try { _gk.kart.lukk(); } catch { /* */ } _gk.kart = null; }
  document.querySelectorAll('.sel-gangkart').forEach(b => b.remove());
  if (var_ && _drei.på) _gkSviktet(); else { _gk.skrå = false; _gkKnapp(); }
  if (_selMap && _selMap._visDreining) _selMap._visDreining(_selMap.getBearing());
}
/** Det samme som kartet under viser: gangen, prikken, stoppet og lappen. */
function _gkVis() {
  if (!_gk.kart || !_gangFør) return;
  const h = hvorErDu(), pos = _gangVist(h); if (!pos) return;
  const kurs = h.grå ? null : _gangKurs(h), prikk = brukerPrikk(Number.isFinite(kurs) ? 0 : null);   // kjeglen dreies for seg, så HTML-en står stille
  _gk.kart.vis({ pos, rute: _selGå, stopp: _gangMål, lappHtml: _selPåHtml, prikkHtml: prikk.html, ringM: prikk.ringM });
  _gk.kart.kjegle(Number.isFinite(kurs) ? retningPåSkjerm(kurs, _gk.kart.dreining()) : null);
}
/** 🛣: samme kart på skrå. Slår på dreiingen hvis den er av. */
function _gateSlå() {
  _gk.skrå = !_gk.skrå; _gkKnapp();
  if (_gk.kart) { _gangZ = null; _gk.kart.settSkrå(_gk.skrå); if (_gangFølg) _gk.kart.følg(_dinPlass(), _gangZoomNå()); else _gk.kart.vipp(); return; }
  if (!_gk.skrå) return;
  _gangMelding = { tekst: 'laster kartet …', til: Date.now() + 9000 };
  if (_drei.på) _gkÅpne(); else _dreiSlå();
}
/** Kursen som gjelder nå (v1.218.834): telefonens kompass når det er slått på og godt nok, ellers gangretningen fra GPS. */
function _gangKurs(h) {
  const l = _gangKompass ? _gangKompass.tilstand() : null;
  const dårlig = !!(l && l.retning != null && l.nøyaktighet != null && l.nøyaktighet > KOMPASS_MAKS_UNØYAKTIGHET);
  if (dårlig && !_gangKompassMeldt) _gangMelding = { tekst: 'kompass unøyaktig · bruker gangretningen', til: Date.now() + 6000 };   // sies én gang, ikke i stedet for avstanden hele veien
  _gangKompassMeldt = dårlig;
  return velgKurs({ kompass: l ? l.retning : null, nøyaktighet: l ? l.nøyaktighet : null, gps: kursNå(state.posTrail), fartMS: h && h.fartMS }).kurs;
}
/** Kompasset har dreid (høyst én gang per skjermbilde): prikkens kjegle med én gang, gatevisningen høyst 10 ganger i sekundet. */
function _gangDreid() {
  if (!_gangFør) return;
  if (_selPrikk) _selPrikk.restil();
  _gkVis(); _dreiStart();
}
/* KARTET FØLGER RETNINGEN DIN (v1.218.838, src/kartDreining.js): 🧭 slår det på. Kursen er `_gangKurs` (kompass, ellers gangretningen). */
const DREI_TEKST = 'Kartet følger retningen din', FLYTT_PX = 12;
let _drei = { på: false, beveger: false, bilde: null, grader: 0 };
/** Hvor langt prikken er fra plassen sin (px). */
function _dinPlass() { const s = _selMap.getSize(); return dinPlass({ bredde: s.x, høyde: s.y, topp: _gangStripeBunn(), bunn: _gangBunn() }); }
/** Hvor mye av kartet som er dekket nedenfra (kortet, knapperaden, menyen), målt. Før sto prikken din bak bunnkortet (v1.218.847). */
function _gangBunn() {
  const me = document.getElementById('sel-map'); if (!me) return 0;
  const k = me.getBoundingClientRect(); let dekket = 0;
  for (const v of ['#rk-ark', '#s-ctas > .cta-row', '#app-nav']) {
    const e = document.querySelector(v), b = e && e.getBoundingClientRect();
    if (b && b.height > 0 && b.top > k.top) dekket = Math.max(dekket, k.bottom - b.top);
  }
  return Math.round(Math.min(dekket, k.height));
}
let _gangNeste = null, _gangZ = null, _gangRammet = null;   // neste sving { m, punkt }, zoomen som står, og svingen kartet sist ble rammet inn for (nord opp)
/** Zoomen med deg på plassen din og neste sving i bildet. I fart gjelder farten. */
function _gangZoomNå() {
  const h = hvorErDu(), pos = _gangPos(h), gk = !!_gk.kart;
  if (h.iFart && _gangFart) return _gangZ = _gangFart.zoom;
  return _gangZ = gangZoom({ m: _gangNeste && _gangNeste.m, fri: _dinPlass().y - _gangStripeBunn(), lat: pos && pos.lat, høyde: _selMap.getSize().y, skrå: gk && _gk.skrå ? SKRÅ_GRADER : 0, forrige: _gangZ, trinn: gk ? 0.5 : 1 });
}
/** Nord opp: deg og neste sving i den frie delen. Rammes inn på nytt bare ved ny sving, når du går ut av bildet, når svingen endelig får plass, eller når den er så nær at ett trinn til får plass (Ro). */
function _gangRamme(pos, pad) {
  const topp = _gangStripeBunn(), bunn = _gangBunn(), s = _selMap.getSize(), q = _selMap.latLngToContainerPoint([pos.lat, pos.lon]), n = _gangNeste && _gangNeste.punkt;
  const utenfor = (q, k) => q.x < k || q.x > s.x - k || q.y < topp + k || q.y > s.y - bunn - k, ute = utenfor(q, pad);
  const b = n && L.latLngBounds([[pos.lat, pos.lon], [n.lat, n.lon]]), passer = b ? _selMap.getBoundsZoom(b, false, L.point(2 * pad, 2 * pad + topp + bunn)) : GANG_ZOOM.min;
  const ny = n && (!_gangRammet || metresBetween(_gangRammet, n) > 25);
  const skjult = b && passer >= GANG_ZOOM.min && utenfor(_selMap.latLngToContainerPoint([n.lat, n.lon]), 0);   // svingen får plass nå, men er ikke i bildet
  if (!ute && !ny && !skjult && Math.min(passer, Math.floor(GANG_ZOOM.maks)) < _selMap.getZoom() + 1) return;
  _gangRammet = n || _gangRammet;
  if (b && passer >= GANG_ZOOM.min) { ramme(_selMap, b, Math.floor(GANG_ZOOM.maks), { pad, topp, bunn, animer: true }); return; }
  const z = Math.max(GANG_ZOOM.min, n ? GANG_ZOOM.min : _selMap.getZoom()), du = _selMap.project([pos.lat, pos.lon], z);
  const v = n ? _selMap.project([n.lat, n.lon], z).subtract(du) : L.point(0, 0);   // får ikke svingen plass: du skyves ut mot kanten, så mest mulig av veien dit vises
  const k = 0.8 * Math.min(1, Math.max(0, s.x / 2 - pad) / (Math.abs(v.x) || 1), Math.max(0, (s.y - topp - bunn) / 2 - pad) / (Math.abs(v.y) || 1));
  const midt = du.add(v.multiplyBy(k)).add([0, (bunn - topp) / 2]);
  _selMap.setView(_selMap.unproject(midt, z), z, { animate: true });
}
function _dreiAvstand() {
  const pos = _gangVist(hvorErDu()); if (!pos) return null;
  const m = _dinPlass();
  return _selMap.latLngToContainerPoint([pos.lat, pos.lon]).subtract(L.point(m.x, m.y));
}
/** Ett skjermbilde: dreier mot kursen med prikken i ro på plassen sin, og fortsetter til kartet er framme. */
function _dreiBilde() {
  _drei.bilde = null;
  if (!_drei.på || !_gangFør || !_gangFølg || !_selMap) { _drei.beveger = false; return; }
  const h = hvorErDu(), n = nesteDreining({ dreining: _drei.beveger ? _drei.grader : _gk.kart ? _gk.kart.dreining() : _selMap.getBearing(), kurs: h.grå ? null : _gangKurs(h), beveger: _drei.beveger });
  const varIGang = _drei.beveger; _drei.beveger = n.beveger; _drei.grader = n.dreining;   // husket her: støtter ikke nettleseren dreiing, skal løkka likevel ende
  if (!n.beveger && !varIGang) return;
  if (_gk.kart) { _gk.kart.drei(n.dreining, _dinPlass(), _gangZoomNå()); _selMap._visDreining(n.dreining); _gkVis(); if (n.beveger) _dreiStart(); return; }
  if (_selMap._panAnim) _selMap._panAnim.stop();
  _selMap.setBearing(n.dreining);
  const d = _dreiAvstand();
  if (d) { _selMap._rawPanBy(d); _selMap.fire('move'); }   // som Leaflets egen dra-håndtering: `moveend` (fliser, lapper) først når kartet står
  if (_selPrikk) _selPrikk.restil();
  if (n.beveger) _dreiStart(); else _selMap.fire('moveend');
}
function _dreiStart() { if (_drei.på && _drei.bilde == null) _drei.bilde = requestAnimationFrame(_dreiBilde); }
/** Nord opp igjen. */
function _dreiAv() {
  if (_drei.bilde != null) cancelAnimationFrame(_drei.bilde);
  const var_ = _drei.på; _drei = { på: false, beveger: false, bilde: null, grader: 0 };
  _gkLukk();
  if (_gangKompass) { _gangKompass.stopp(); _gangKompass = null; }
  if (_selMap) { settVerktøy(_selMap, 'retning', { aktiv: false, tekst: DREI_TEKST }); if (var_) _selMap.setBearing(0); }
}
/** To fingre på kartet (knip eller dreiing): du tar over, som når du drar. */
function _dreiToFingre(ev) { if (_drei.på && ev.touches && ev.touches.length > 1) _gangSlippFølg(); }
/** Zoom og plass på det dreide kartet, uten animasjon når zoomen skifter. */
function _gangTilPlass() {
  const z = _gangZoomNå(), p = _gangPos(hvorErDu());
  if (!p || z === _selMap.getZoom()) return;
  _selMap.setView([p.lat, p.lon], z, { animate: false });
  const d = _dreiAvstand(); if (d) _selMap.panBy(d, { animate: false });
}
async function _dreiSlå() {
  if (_drei.på) { _dreiAv(); return; }
  _drei.på = true; _gangFølg = true; settVerktøy(_selMap, 'følg', { skjult: true }); settVerktøy(_selMap, 'retning', { aktiv: true, tekst: 'Nord opp igjen' });
  _gangZ = null; _gangTilPlass();
  _gkÅpne();
  _gangFølgTrinn(Date.now());
  const l = lagKompassLytter(undefined, undefined, { vedEndring: _gangDreid }), svar = await l.start();
  if (!_gangFør || !_drei.på || _gangKompass) { l.stopp(); return; }   // lukket eller slått av mens telefonen spurte
  if (svar !== 'gitt') { _gangMelding = { tekst: (svar === 'ikke støttet' ? 'kompass støttes ikke her' : 'kompass avslått') + ' · kartet følger gangretningen', til: Date.now() + 6000 }; return; }
  _gangKompass = l;
}
/** I fart, nord opp: prikken holdes i bildet. */
function _gangIBildet(pos, animate) {
  const pad = fitPadding(_selMap.getContainer().clientHeight) + 30;
  _selMap.panInside(L.latLng(pos.lat, pos.lon), { paddingTopLeft: [pad, pad + _gangStripeBunn()], paddingBottomRight: [pad, pad + _gangBunn()], animate });
}
function _gangFølgTrinn(now) {
  _gkVis();
  if (!_gangFør || !_selMap) return;
  const h = hvorErDu();
  if (h.iFart) _gangGlidStart(); else _gangGlidStopp();   // løkka går bare når du er i fart: til fots koster den batteri uten å gi noe
  if (!_gangFølg || !h.ll || h.grå) return;
  const f = fartMedRo(_gangFart, h.fartMS, now), endret = !_gangFart || f.zoom !== _gangFart.zoom;
  _gangFart = f;
  if (endret && _selMap.getZoom() !== f.zoom && h.iFart && !_drei.på) _selMap.setZoom(f.zoom);
  const pad = fitPadding(_selMap.getContainer().clientHeight) + 30;   // regelen, ikke et fast tall (kartregler §3)
  if (_drei.på) {   // egen plassering: `panInside` regner feil på et dreid kart
    if (_gk.kart) { if (!_drei.beveger) _gk.kart.følg(_dinPlass(), _gangZoomNå()); _dreiStart(); return; }
    if (!_drei.beveger) _gangTilPlass();
    const d = _dreiAvstand();
    if (!_drei.beveger && d && Math.hypot(d.x, d.y) > FLYTT_PX) _selMap.panBy(d, { animate: true });
    _dreiStart(); return;
  }
  const pos = _gangPos(h);
  if (h.iFart) _gangIBildet(_gangVist(h), !_gangGlid);
  else _gangRamme(pos, pad);
}
function _gangSlippFølg() { _gangFølg = false; settVerktøy(_selMap, 'følg', { skjult: false }); }
function _gangStart() {
  _gangFølg = true; _gangFart = null; _gangStemme = false; _gangKompassMeldt = false;
  nullstillOmruting(); _gangNeste = null; _gangZ = null; _gangRammet = null;
  document.documentElement.classList.add('gang-apen'); settKnapperad(true);   // mest mulig kart
  settGangkart(_selMap, true);
  leggTilVerktøy(_selMap, 'gate', { ikon: '\u{1F6E3}', tekst: 'Kartet på skrå', påTrykk: _gateSlå });
  leggTilVerktøy(_selMap, 'retning', { ikon: '\u{1F9ED}', tekst: DREI_TEKST, påTrykk: _dreiSlå });
  leggTilVerktøy(_selMap, 'stemme', { ikon: '\u{1F50A}', tekst: 'Stemme av', påTrykk: () => {
    if (!_gangStemme && (typeof speechSynthesis === 'undefined' || !norskStemme(speechSynthesis.getVoices()))) { _gangStemmeMelding('ingen norsk stemme på denne enheten'); return; }
    _gangStemme = !_gangStemme; _gangSistSagt = new Set();
    settVerktøy(_selMap, 'stemme', { aktiv: _gangStemme, tekst: _gangStemme ? 'Stemme på' : 'Stemme av' });
    if (_gangStemme) si('Stemmeveiledning på');
    else if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  } });
  leggTilVerktøy(_selMap, 'følg', { ikon: '\u27A4', tekst: 'Følg meg', påTrykk: () => { _gangFølg = true; settVerktøy(_selMap, 'følg', { skjult: true }); _gangZ = null; _gangRammet = null; _gangFølgTrinn(Date.now()); } });
  leggTilVerktøy(_selMap, 'avslutt', { ikon: '\u2715', tekst: 'Tilbake fra gangruta', påTrykk: () => { if (_gangLukk.fn) _gangLukk.fn(); } });
  settVerktøy(_selMap, 'følg', { skjult: true });
  for (const k of ['avslutt', 'gate', 'retning', 'stemme']) settVerktøy(_selMap, k, { skjult: false });   // skjult siden forrige gang (v1.218.837)
  _selMap.on('dragstart', _gangSlippFølg); _selMap.on('nordopp', _dreiAv);
  _selMap.getContainer().addEventListener('touchstart', _dreiToFingre, { passive: true });
  _gangSluppLås = holdVåken();
}
function _gangSlutt() {
  _gangGlidStopp(); _gangFotoLukk();
  document.documentElement.classList.remove('gang-apen'); settKnapperad(false);
  if (_selMap) settGangkart(_selMap, false);
  if (_gangFramTimer) { clearTimeout(_gangFramTimer); _gangFramTimer = null; }
  _gangSistSagt = new Set(); _gangSistVibrert = new Set(); _gangRuteSett = null;
  if (typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch { /* */ } }
  _gangAvvik = null;
  _dreiAv();
  if (_selMap) { _selMap.off('dragstart', _gangSlippFølg); _selMap.off('nordopp', _dreiAv); _selMap.getContainer().removeEventListener('touchstart', _dreiToFingre); settVerktøy(_selMap, 'følg', { skjult: true }); settVerktøy(_selMap, 'stemme', { skjult: true, aktiv: false, tekst: 'Stemme av' }); }
  _gangStemme = false; _gangMelding = null;
  if (_selMap) { settVerktøy(_selMap, 'retning', { skjult: true }); settVerktøy(_selMap, 'gate', { skjult: true }); settVerktøy(_selMap, 'avslutt', { skjult: true }); }
  if (_gangSluppLås) { _gangSluppLås(); _gangSluppLås = null; }
}
/** Stripa i gåenavigasjonen (v1.218.826): instruksjon ved beslutningspunkter (pil, avstand, gatenavn), ellers bare tall. Ingenting på rette strekk. */
function _gangStripeHtml(dep) {
  const info = _gangMelding && Date.now() < _gangMelding.til ? _gangMelding.tekst : _gangStripeTekst(dep), h = hvorErDu();
  const namn = dep && dep._rekkLengerNed ? dep._rekkLengerNed.stopp.navn : ((dep && dep._gåTil && dep._gåTil.navn) || (dep && dep._fra && dep._fra.name) || (_selDir() && _selDir().from) || '');
  const rutePts = approachPoints(), pos = _gangPos(h), fraRute = pos && rutePts && rutePts.length > 1 ? avstandTilRute(rutePts.map(p => Array.isArray(p) ? { lat: p[0], lon: p[1] } : p), pos) : null;
  if (rutePts !== _gangRuteSett) { _gangRuteSett = rutePts; _gangSistVibrert = new Set(); _gangSistSagt = new Set(); }   // ny rute: svingene er nye
  _gangAvvik = avvikSteg(_gangAvvik, fraRute ? fraRute.d : null, Date.now());   // bekreftet avvik (v1.218.832)
  const t = h.ll && !h.grå ? navigasjonTilstand({ rute: rutePts, manøvrer: approachManøvrer(), pos, mål: _gangMål, kurs: _gangKurs(h), stoppNavn: visStopp(cleanName(namn)), avvikBekreftet: _gangAvvik.bekreftet }) : { fase: 'ukjent' };
  const nm = Number.isFinite(t.m) ? t.m : t.restM;
  if (t.fase !== 'avvik' && t.fase !== 'ukjent') _gangNeste = { m: nm, punkt: t.fase === 'nær' || t.fase === 'framme' ? _gangMål : punktFramover(rutePts, pos, nm) };
  if (_gangStemme) { const tale = taleFor(t, _gangSistSagt); if (tale) { _gangSistSagt.add(tale.nøkkel); si(tale.tekst); } }
  if (t.fase === 'framme' && !_gangFramTimer && _gangFør) {   // framme: vibrer, og avslutt navigasjonen etter en stund (v1.218.833)
    try { navigator.vibrate && navigator.vibrate([100, 80, 100]); } catch { /* */ }
    _gangFramTimer = setTimeout(() => { _gangFramTimer = null; if (_gangFør && _gangLukk.fn) _gangLukk.fn(); }, 10000);
  }
  _gangFotoTrinn(dep, visStopp(cleanName(namn)), t, !!h.ll && !h.grå);
  const v = varselFor(t, _gangSistVibrert);
  if (v) { _gangSistVibrert.add(v.nøkkel); try { navigator.vibrate && navigator.vibrate(v.mønster); } catch { /* */ } }
  const pil = Number.isFinite(t.pilGrader) ? '<span class="sel-gang-pil" style="transform:rotate(' + t.pilGrader + 'deg)" aria-hidden="true">↑</span>' : '';
  let hoved = '';
  if (t.fase === 'gå' && t.snu) hoved = pil + '<span class="sel-gang-tekst">' + esc(t.tekst) + '</span>';
  else if (t.fase === 'sving' || t.fase === 'nær' || t.fase === 'framme') hoved = pil + '<span class="sel-gang-tekst">' + esc(t.tekst) + (t.gate ? '<span class="sel-gang-gate">' + esc(t.gate) + '</span>' : '') + '</span>';
  else if (t.fase === 'avvik') hoved = omrutingGrense() ? 'fant ikke ny vei · gå mot stoppet' : 'finner ny vei …';
  const mangler = (t.fase === 'sving' || t.fase === 'gå') && !approachManøvrer() ? ' <span class="sel-gang-dempet">· uten gatenavn</span>' : '';
  const liste = _gangListeHtml();
  return (hoved ? '<div class="sel-gang-hoved' + (t.trinn === 'langt' || t.trinn === 'forvarsel' ? ' sel-gang-forvarsel' : '') + '">' + hoved + '</div>' : '') + '<div class="sel-gang-info">' + esc(info) + mangler + '</div>' + liste;
}
/** BILDE AV STOPPET (v1.218.843): plassen holdes av fra lista er lest, så stripa ikke vokser når bildet kommer. */
function _gangFotoTrinn(dep, navn, t, fersk) {
  const bar = document.querySelector('#sel-map-wrap .sel-gang-stripe');
  if (!bar) return;
  const id = påstigningsId(dep, _selDir());
  if (!_gangFoto || _gangFoto.id !== id) { _gangFotoLukk(); const f = _gangFoto = { id, navn, fil: null, bilde: null, bedt: false, sto: false }; hentStoppbilder().then(l => { if (_gangFoto === f) { const b = bildeFor(l, id); f.fil = b && b.fil; f.sett = !!(b && b.sett); bar.classList.toggle('sel-gang-medfoto', !!f.fil); _gangStripeTopp(bar); } }); }
  const f = _gangFoto, vis = !!f.fil && visBilde({ restM: t.restM, fersk, sto: f.sto });
  if (vis) f.sto = true;
  if (vis && !f.bedt) { f.bedt = true; hentStoppbilde(f.fil).then(b => { if (_gangFoto !== f) return; f.bilde = b; if (!b) { bar.classList.remove('sel-gang-medfoto'); _gangStripeTopp(bar); } else _gangFotoTegn(bar, hvorErDu().ll && !hvorErDu().grå); }); }
  _gangFotoTegn(bar, vis);
}
function _gangFotoTegn(bar, vis) {
  const f = _gangFoto; let k = bar.querySelector('.sel-gang-foto');
  if (!f || !f.bilde || !vis) { if (k) k.remove(); return; }
  if (k) return;
  k = document.createElement('button'); k.type = 'button'; k.className = 'sel-gang-foto'; k.setAttribute('aria-label', 'Vis bilde av ' + f.navn + ' stort');
  k.innerHTML = '<img src="' + esc(f.bilde.url) + '" alt="" referrerpolicy="no-referrer"><span>' + bildeTekst(f.sett) + '</span>';
  k.addEventListener('click', _gangFotoStor); bar.appendChild(k);
}
/** Stort bilde over kartet, under stripa: navigasjonen går videre og står synlig. Trykk hvor som helst lukker. */
function _gangFotoStor() {
  const wrap = document.getElementById('sel-map-wrap'), f = _gangFoto;
  if (!wrap || !f || !f.bilde) return;
  if (wrap.querySelector('.sel-gang-stor')) { _gangFotoStorLukk(); return; }
  const b = f.bilde, d = document.createElement('div'); d.className = 'sel-gang-stor'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Bilde av ' + f.navn);
  const lenke = (url, tekst) => url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(tekst) + '</a>' : esc(tekst);
  d.innerHTML = '<button type="button" class="sel-gang-storlukk" aria-label="Lukk bildet">\u2715</button><img src="' + esc(b.url) + '" alt="' + esc(f.navn) + '" referrerpolicy="no-referrer"><p><b>' + esc(f.navn) + '</b>' + (b.år ? ' · tatt ' + esc(b.år) : '') + '</p><p class="sel-gang-dempet">Foto: ' + esc(b.fotograf) + ' · ' + lenke(b.lisensUrl, b.lisens) + ' · ' + lenke(b.side, 'Wikimedia Commons') + '</p>';
  d.addEventListener('click', e => { if (!e.target.closest('a')) _gangFotoStorLukk(); });
  d.addEventListener('keydown', e => { if (e.key === 'Escape') _gangFotoStorLukk(); });
  wrap.appendChild(d); d.querySelector('button').focus({ preventScroll: true });
}
function _gangFotoStorLukk() { const d = document.querySelector('#sel-map-wrap .sel-gang-stor'); if (d) d.remove(); }
function _gangFotoLukk() {
  _gangFoto = null; _gangFotoStorLukk();
  const bar = document.querySelector('#sel-map-wrap .sel-gang-stripe'), k = bar && bar.querySelector('.sel-gang-foto');
  if (k) k.remove(); if (bar) bar.classList.remove('sel-gang-medfoto');
}
/** Meldinger fra stemmeknappen står i infolinja i noen sekunder (ro: ingen toast). */
function _gangStemmeMelding(tekst) { _gangMelding = { tekst, til: Date.now() + 6000 }; }
/** «Alle svinger»: en fold i stripa, husket åpen/lukket mellom oppdateringene. */
function _gangListeHtml() {
  const h = hvorErDu(), r = approachPoints();
  if (!h.ll || h.grå || !r) return '';
  const l = svingListe({ rute: r, manøvrer: approachManøvrer(), pos: _gangPos(h) });
  if (l.length < 2) return '';
  return '<details class="sel-gang-liste"' + (_gangListeÅpen ? ' open' : '') + '><summary>alle svinger (' + l.length + ')</summary>' + l.slice(0, 8).map(x => '<div class="sel-gang-rad">' + esc(x.tekst) + (x.gate ? ' <span class="sel-gang-gate2">' + esc(x.gate) + '</span>' : '') + '</div>').join('') + '</details>';
}
function _gangvisning(på, dep, pad) {
  const wrap = document.getElementById('sel-map-wrap'), mapEl = document.getElementById('sel-map');
  if (!_selMap || !wrap || !mapEl) return;
  const åpen = !!_gangFør;
  const bar = wrap.querySelector('.sel-gang-stripe');
  if (åpen) {   // tilbake
    const f = _gangFør; _gangSlutt(); _gangFør = null; _gangDep = null;
    if (bar) bar.remove();
    mapEl.classList.toggle('expanded', f.expanded); document.documentElement.classList.toggle('map-open', f.expanded);
    fitExpandedMap(mapEl, f.expanded);
    settVerktøy(_selMap, 'gang', { aktiv: false, tekst: 'Gangruta' });
  } else {
    _gangFør = { expanded: mapEl.classList.contains('expanded') }; _gangDep = dep;
    mapEl.classList.add('expanded'); document.documentElement.classList.add('map-open'); fitExpandedMap(mapEl, true);
    const d = document.createElement('div'); d.className = 'sel-gang-stripe'; d.innerHTML = '<div class="sel-gang-inn"></div>'; d.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('sel-gang-liste')) _gangListeÅpen = e.target.open; }, true); wrap.appendChild(d); d.firstChild.innerHTML = _gangStripeHtml(dep); _gangStripeTopp(d);
    settVerktøy(_selMap, 'gang', { aktiv: true, tekst: 'Tilbake fra gangruta' });
    _gangStart();
  }
  setTimeout(() => {
    if (!_selMap) return;
    _selMap.invalidateSize();
    const fokus = startUtsnitt(hvorErDu().ll, på, approachPoints());
    if (!åpen && _gangNeste) { _gangRammet = null; _gangFølgTrinn(Date.now()); }   // deg og neste sving; hele gangen bare når vi ikke kjenner veien
    else if (fokus && !åpen) ramme(_selMap, fokus, STEG_TAK['gå'], { pad, topp: _gangStripeBunn(), bunn: _gangBunn(), animer: true });
    else if (åpen && _selGeo) ramme(_selMap, (_selGeo.alt.length ? _selGeo.alt : _selFrame).concat(_selGå), ZOOM.REISE, { pad, animer: true });
  }, 340);
}
/** Hvor langt ned i kartet stripa dekker: går du rett nord, lå stoppet bak den (v1.218.837). */
function _gangStripeBunn() {
  const bar = document.querySelector('#sel-map-wrap .sel-gang-stripe'), me = document.getElementById('sel-map');
  return bar && me ? Math.max(0, Math.round(bar.getBoundingClientRect().bottom - me.getBoundingClientRect().top)) : 0;
}
/** Stripa under statuslinja, uansett rulleposisjon (v1.218.828). */
function _gangStripeTopp(bar) {
  const wrap = document.getElementById('sel-map-wrap');
  if (!bar || !wrap) return;
  const statusBunn = parseFloat(getComputedStyle(document.body, '::before').height) || 0;
  const px = stripeTopp(wrap.getBoundingClientRect().top, statusBunn) + 'px';
  if (bar.style.top !== px) bar.style.top = px;
  wrap.style.setProperty('--gang-stripe-bunn', _gangStripeBunn() + 'px'); wrap.style.setProperty('--gang-bunn', _gangBunn() + 'px');
}
function _oppdaterGangStripe(dep) {
  const bar = _gangFør && document.querySelector('#sel-map-wrap .sel-gang-stripe');
  if (bar) settKnapperad(true);
  if (bar) _gangStripeTopp(bar);
  if (bar) { const inn = bar.querySelector('.sel-gang-inn'), t = _gangStripeHtml(dep); if (inn.innerHTML !== t) inn.innerHTML = t; }   // NB: ikke mens meldingen fra stemmeknappen står (neste tikk tar den)
}
let _selPåMark = null, _selPåHtml = '';   // PÅ-lappen (v1.218.822): gangtiden oppdateres uten å bygge kartet om
/** Lappens innhold: linjemerke, «på», stedet, og gangtiden når gangen er det du skal gjøre nå. */
export function _påLappHtml(pk, tid) {
  const badge = pk.linje ? linjemerke({ kode: pk.linje, farge: pk.farge, linjeId: pk.linjeId, modus: pk.modus }) + ' ' : '';
  // «· plattform X» er kortformens første offer (`.lapp-lang`): stedet og linja står igjen når lappene trenger plass (v1.218.823).
  const t = String(pk.tekst || ''), i = t.indexOf(' · plattform');
  const navn = i >= 0 ? esc(t.slice(0, i)) + '<span class="lapp-lang">' + esc(t.slice(i)) + '</span>' : esc(t);
  if (pk.kind === 'av') {   // samme ord som Reisekort (v1.218.830)
    const pi = t.indexOf(' · plattform '), stedNavn = pi >= 0 ? t.slice(0, pi) : t, plf = pi >= 0 ? t.slice(pi + 13) : '';
    const full = avLappTekst(stedNavn, {});   // «av her» i fet versal som PÅ, navnet som vanlig tekst
    return badge + '<b>' + esc(AV_ORD) + '</b>' + esc(full.slice(AV_ORD.length)) + (plf ? '<span class="lapp-lang">' + esc(' · plattform ' + plf) + '</span>' : '');
  }
  return badge + '<b>' + esc(pk.kind) + '</b> · ' + navn + esc(tid || '');
}
function _påTid(dep, gå, avgått) {
  return påLappTid(_gangTid(), gå && !avgått, varighetTekst);
}
function _oppdaterPåLapp(dep, now) {
  if (!_selPåMark || !_selPåMark._pk) return;
  const avgått = new Date(dep.expectedDepartureTime).getTime() < now;
  const html = _påLappHtml(_selPåMark._pk, _påTid(dep, hvorErDu().gangGjelder, avgått));
  if (html !== _selPåHtml) { _selPåHtml = html; _selPåMark.setTooltipContent(html); }
}

/** A foot leg's two ends, for when the response carried no geometry for it. */
function _legEnds(leg) {
  const a = leg && leg.fromPlace, b = leg && leg.toPlace;
  if (!a || !b || a.latitude == null || b.latitude == null) return [];
  return [[a.latitude, a.longitude], [b.latitude, b.longitude]];
}

// Was a fourth hand-rolled copy of the stop normaliser. The substring
// matching below it is a looser rule with its own purpose and stays; only the
// normalisation is now the shared one.

export function _depToRouteLegs(dep, fromName, toName) {
  if (!dep) return null;
  if (dep._legs && dep._legs.length) {
    const legs = [];
    // PÅSTIGNINGEN DU FAKTISK GJØR (v1.218.194): rekkes avgangen lenger ned
    // eller fra et nabostopp, starter første etappe der — ellers manglet
    // «PÅ · Kantarellen» og ruta ble tegnet fra et stopp du ikke går til.
    let fraOver = dep._rekkLengerNed ? dep._rekkLengerNed.stopp.navn : (dep._fra && dep._fra.name) || null;
    for (const leg of dep._legs) {
      const calls = (leg.serviceJourney && leg.serviceJourney.estimatedCalls) || [];
      if (!calls.length) continue;
      // PÅSTIGNINGEN ER AVGANGENS EGET KALL (v1.218.733): id, så eksakt navn — aldri delstreng, aldri «siste treff» (`stoppIndeks`).
      const fHva = fraOver
        ? { stopPlaceId: dep._fra && dep._fra.id, navn: fraOver }
        : { quayId: leg.fromPlace && leg.fromPlace.quay && leg.fromPlace.quay.id, navn: (leg.fromPlace && leg.fromPlace.name) || fromName };
      fraOver = null;
      const fiFunnet = stoppIndeks(calls, fHva);
      const fi = fiFunnet == null ? 0 : fiFunnet;
      const tiFunnet = stoppIndeks(calls, { quayId: leg.toPlace && leg.toPlace.quay && leg.toPlace.quay.id, navn: (leg.toPlace && leg.toPlace.name) || toName }, fi);
      const ti = tiFunnet == null ? calls.length - 1 : tiFunnet;
      const stops = calls.slice(fi, ti + 1).map(ca => {
        const sp = ca.quay && ca.quay.stopPlace;
        const ll = quayLatLon(ca.quay);
        return sp && ll ? { name: cleanName(sp.name), lat: ll.lat, lon: ll.lon } : null;
      }).filter(Boolean);
      if (stops.length < 2) continue;
      const ll = leg.serviceJourney && leg.serviceJourney.line;
      // The MODE travels with the leg now. It was the one thing this
      // descriptor did not carry, which is why the map drew a bus and a metro
      // with the same stroke — corridorStyle could not be asked a question
      // with no answer in hand.
      const lshape = legShape(leg);
      legs.push({ stops, shape: lshape, pts: lshape || stops.map(st => [st.lat, st.lon]), utenPåstigning: fiFunnet == null,
                  mode: leg.mode || null,
                  color: ll && ll.presentation && ll.presentation.colour ? '#' + ll.presentation.colour : null });
    }
    return legs.length ? legs : null;
  }
  const calls = dep.serviceJourney && dep.serviceJourney.estimatedCalls;
  if (!calls || !calls.length) return null;
  const dq = dep.quay || null;
  const fiFunnet = stoppIndeks(calls, { quayId: dq && dq.id, stopPlaceId: dq && dq.stopPlace && dq.stopPlace.id, navn: fromName, tid: dep.aimedDepartureTime });
  const fi = fiFunnet == null ? 0 : fiFunnet;
  const tiFunnet = stoppIndeks(calls, { navn: toName }, fi);
  const ti = tiFunnet == null ? calls.length - 1 : tiFunnet;
  const stops = calls.slice(fi, ti + 1).map(ca => {
    const sp = ca.quay && ca.quay.stopPlace;
    const ll = quayLatLon(ca.quay);
    return sp && ll ? { name: cleanName(sp.name), lat: ll.lat, lon: ll.lon } : null;
  }).filter(Boolean);
  if (stops.length < 2) return null;
  const sj = dep.serviceJourney;
  const color = sj && sj.line && sj.line.presentation && sj.line.presentation.colour ? '#' + sj.line.presentation.colour : null;
  const only = dep._legs && dep._legs[0];
  const shape = legShape(only);
  return [{
    stops, shape, color, utenPåstigning: fiFunnet == null,
    // LINJA SOM TEGNES ER LINJA TOGET GÅR PÅ, og den regnes her én gang.
    // Regnet vi den på nytt ved markøren, ville det vært to uttrykk som måtte
    // være enige — og v1.156.0 finnes fordi `_tRoutePts` ble satt som en
    // BIVIRKNING av å tegne. Arrayet leses bare, aldri skrives i.
    pts: shape || stops.map(st => [st.lat, st.lon]),
    // `only.mode` er null for en helt vanlig tavle-avgang uten etapper, og
    // `makeVehicleIcon` faller da tilbake på t-bane-silhuetten — en BUSS ble
    // tegnet som et tog. Linja vet det selv.
    mode: depMode(dep),
  }];
}

let _selMapKey = '';

/** Gangvisningen ender utenom knappen (kartet bygges om, eller du forlater skjermen): formen tilbake, vekkelåsen sluppet (v1.218.827). */
function _gangAvslutt() {
  if (_gangFør) {
    _gangSlutt();
    const me = document.getElementById('sel-map'), bar = document.querySelector('#sel-map-wrap .sel-gang-stripe');
    if (bar) bar.remove();
    if (me) { me.classList.toggle('expanded', _gangFør.expanded); fitExpandedMap(me, _gangFør.expanded); }
    document.documentElement.classList.toggle('map-open', _gangFør.expanded);
  }
  _gangFør = null; _gangDep = null;
}
export function destroySelMap() {
  if (_selMap) { _selMap.remove(); _selMap = null; _selLayer = null; _selGangLag = null; _selGangSig = null; _selPrikk = null; }
  _selMapKey = ''; _oppT = nyIkonTilstand();   // opplevelsesikonene følger kartet ned (v1.218.684)
  _gangAvslutt();
  _selPåMark = null; _selPåHtml = '';
  /* MARKØREN NULLES HER, OG BARE HER.
   *
   * Den ligger på `_selLayer`, som følger kartet ned — men referansen ville
   * blitt stående, og neste byggs første tikk ville kalt `setLatLng` på en
   * markør uten kart. `destroySelMap` kalles ved HVER ombygging, så dette er
   * ingen sjelden sti. Samme vakt `_destroyTrackMap` alt har. */
  _selVehMarker = null;
  _selVehIconKey = null;
}

/**
 * Streken fra deg til påstigningen: gangruta når den finnes, ellers den rette
 * streken mellom de to punktene.
 */
export function gangLinje(gangrute, fra, til) {
  if (Array.isArray(gangrute) && gangrute.length >= 2) return gangrute;
  return [[fra.lat, fra.lon], [til.lat, til.lon]];
}

/**
 * Første utsnitt når du skal gå til påstigningen: deg, stoppet og gangruta
 * mellom dere. Null når du ikke skal gå dit (i fart, avgått, fast «gå fra»
 * eller ukjent posisjon). Da er første utsnitt hele reisen, som før.
 */
export function startUtsnitt(herfra, påstigning, gangrute) {
  if (!herfra || !påstigning || påstigning.lat == null || påstigning.lon == null) return null;
  return [[herfra.lat, herfra.lon], [påstigning.lat, påstigning.lon]]
    .concat(Array.isArray(gangrute) ? gangrute : []);
}

/**
 * Dagen til de to store tidene, som går i ETIKETTEN, ikke i tallet.
 *
 * Rapportert (samme feil som tavla i v1.213.2): «I MORGEN 00:03» og «I
 * MORGEN 00:28» i 2,4 rem i hver sin halve celle. Begge brøt over to linjer,
 * og dagen tok like mye plass som klokkeslettet. Nå står klokkeslettet alene,
 * og dagen står i etiketten over: «avgår i morgen · Mortensrud».
 * Ankomstens dag regnes fra avgangen. Samme dag som du reiser: ingenting.
 */
export function jdDag(depTs, arrT, now) {
  return { dep: dayPrefix(depTs, now).trim(), ank: arrT ? dayPrefix(arrT, depTs).trim() : '' };
}
export function jdEtikett(dag, sted) { return dag ? dag + ' · ' + sted : sted; }

function _selMapStructKey(dep, legs, dir) {
  const jid = (dep.serviceJourney && dep.serviceJourney.id) || '';
  const destSuffix = (dir._toLat && dir._toLon && !dir.toStopId)
    ? '|dest:' + dir._toLat + ',' + dir._toLon : '';
  return jid + '|' + legs.map(l => {
    const f = l.stops[0], t = l.stops[l.stops.length - 1];
    return l.stops.length + ':' + f.lat + ',' + f.lon + ':' + t.lat + ',' + t.lon;
  }).join('|') + destSuffix;
}

/* ── KJØRETØYET, PÅ DEN ENESTE FASEN SOM MANGLET DET ──────────────────────
 *
 * Tavla tegner det, underveis tegner det. Skjermen imellom — der du står på
 * perrongen og lurer på om toget kommer — gjorde det ikke.
 *
 * Den tegner ikke noe den ikke vet: `departureVehicle` leverer `src`, og et
 * regnet ut kjøretøy tegnes nedtonet og uten frontlys, med «etter rutetid»
 * i etiketten. Et målt tegnes i full farge med «sanntid».
 *
 * RAMMEN FLYTTES IKKE. Er toget fire stopp bak ditt stopp, ligger markøren
 * utenfor kartutsnittet og du ser den ikke ennå. Det er et valg: å strekke
 * rammen bakover ville krympet din egen strekning til en stump i et 130 px
 * bånd. Den blir synlig når toget kommer inn i rammen.
 */
function _selVehicle(dep, legs, now) {
  if (!_selMap || !_selLayer) return;
  const leg = legs && legs[0];
  const pos = leg && departureVehicle(dep, {
    routePts: leg.pts,
    now,
    livePos: livePosFeed(depLineRef(dep)),
  });

  if (!pos) {
    // Løpet er over, eller ingen vet hvor den er. Da skal ikke siste kjente
    // glyf bli stående på båndet som om den fortsatt gjaldt.
    if (_selVehMarker) { _selVehMarker.remove(); _selVehMarker = null; _selVehIconKey = null; }
    return;
  }

  // Ikke under kartets knapper (v1.218.823): glyfen står ikke der den ikke kan ses eller trykkes bort.
  if (_glyfUnderKnapp(pos)) { if (_selVehMarker) { _selVehMarker.remove(); _selVehMarker = null; _selVehIconKey = null; } return; }
  const estimated = pos.src === 'rutetid';
  const key = pos.src + ':' + (pos.heading == null ? '-' : Math.round(pos.heading));
  const icon = () => makeVehicleIcon(leg.mode, (leg.color || tokens().accent), {
    bearing: pos.heading, estimated,
  });

  if (_selVehMarker) {
    _selVehMarker.setLatLng([pos.lat, pos.lon]);
    // Ikonet settes bare når noe ved det faktisk er endret — retningen til
    // nærmeste grad, eller skillet målt/regnet. Renderen går hvert sekund, og
    // en glyf som bygges om 1 Hz er nettopp det «Ro» forbyr.
    if (_selVehIconKey !== key) { _selVehIconKey = key; _selVehMarker.setIcon(icon()); }
  } else {
    _selVehIconKey = key;
    _selVehMarker = L.marker([pos.lat, pos.lon], { icon: icon(), ...VEHICLE_MARKER_OPTS }).addTo(_selLayer);
  }

  // Ikke permanent: båndet bærer alt to faste stoppnavn, og `selected.js`
  // bruker tjue linjer på å forklare hvor tett det ble.
  const noun = VEHICLE_NOUN[leg.mode] || 'vognen';
  _selVehMarker.bindTooltip(
    noun.charAt(0).toUpperCase() + noun.slice(1) + ' \u00b7 ' + SRC_LABEL[pos.src],
    { className: 'map-label' });
}

export function _renderSelMap(dep, fromName, toName, now) {
  const wrap = document.getElementById('sel-map-wrap');
  const mapEl = document.getElementById('sel-map');
  if (!wrap || !mapEl) return;

  const dir = _selDir();
  const legs = _depToRouteLegs(dep, fromName, toName);
  if (!legs) { wrap.style.display = 'none'; destroySelMap(); return; }

  // Rebuild only when the route itself changes — renderSelected runs every
  // second and recreating the Leaflet map each tick flickers and resets pan/zoom
  // GANGRUTA TIL STOPPET, fra den felles bufferen tavla og auto-reise leser.
  // Bedt om her, før nøkkelen: når ruta kommer, er den en del av hva kartet
  // viser, og kartet bygges om én gang. Ikke i fart: en strek fra deg til
  // påstigningen er et råd om å gå. Samme regel som tavla og auto-reise
  // (`gangGjelder`).
  // REKK DEN LENGER NED (v1.218.176): rekker du den ikke der den går fra,
  // men lenger ned på samme tur, er gangen dit det du skal gjøre.
  const rekk = dep && dep._rekkLengerNed;
  const påstigning = rekk ? { lat: rekk.stopp.lat, lon: rekk.stopp.lon, name: rekk.stopp.navn }
    : legs[0] && legs[0].stops && legs[0].stops[0];
  const harPåstigning = !!(påstigning && påstigning.lat != null && påstigning.lon != null && (rekk || !(legs[0] && legs[0].utenPåstigning)));
  const gå = hvorErDu().gangGjelder;
  const herfra = _gangPos(hvorErDu());
  _gangMål = harPåstigning ? { lat: påstigning.lat, lon: påstigning.lon } : null;
  ensureApproach((gå || _gangFør) && herfra && harPåstigning ? herfra : null,
    harPåstigning ? { lat: påstigning.lat, lon: påstigning.lon } : null, 'valgt',
    { strupet: _gangFør ? { bekreftetAvvik: !!(_gangAvvik && _gangAvvik.bekreftet) } : null });   // Gangruta: ruta står stille på ruta, ny høyst hvert 20. s (v1.218.836)
  const gangrute = approachPoints();
  // DIAGNOSE (v1.218.631, Mortensrud-sløyfa): «gå senest» regnes til tidsstoppet (_selStoppLL), kartruta tegnes til påstigningen. Er de to ulike steder, lyver ett av dem — logges én gang per par, uten å endre noe.
  { const tl = _selStoppLL(dir); if (tl && harPåstigning) { const m = Math.round(haver(tl.lat, tl.lon, påstigning.lat, påstigning.lon)); const sig = m + '|' + (påstigning.name || ''); if (m > 150 && sig !== _gangMålAvvik) { _gangMålAvvik = sig; logMsg('gangmål avviker: tiden regnes til ett stopp, ruta tegnes til ' + (påstigning.name || '?') + ' · ' + m + ' m fra', 'warn'); } } }
  // Når avgangen har gått, er gangen ikke lenger det du skal gjøre. Kartet
  // bygges om én gang og viser da hele reisen.
  const avgått = new Date(dep.expectedDepartureTime).getTime() < now;
  const key = kartNøkkel({ reise: _selMapStructKey(dep, legs, dir), gangPunkter: gangrute ? gangrute.length : 0, avgått, navigerer: !!_gangFør, forrige: _selMapKey });
  // Kartet bygges bare om når ruta endrer seg, men kjøretøyet flytter seg
  // hvert sekund. To kallesteder, én funksjon.
  if (key === _selMapKey && _selMap) { _tegnGang(gangrute, harPåstigning ? påstigning : null, gå || !!_gangFør); _selVehicle(dep, legs, now); _oppdaterPåLapp(dep, now); _oppdaterGangStripe(dep); _gangFølgTrinn(now); return; }
  _selMapKey = key;

  wrap.style.display = 'block';
  destroySelMap();
  _selMapKey = key;
  _selMap = createMap(mapEl, { expandable: true });
  // LAPPENES PLASS (v1.218.236, kartregler §10): PÅ/BYTT/AV og målet først.
  festLappRydding(_selMap);
  _selFokus = 'oversikt';
  _selGangGjelder = !!(gå && !avgått && harPåstigning && hvorErDu().ll);
  // DIN PLATTFORM (v1.218.60): avgangen du valgte, uthevet blant alle.
  uthevAvgang(_selMap, dep, dir && dir.stopId);
  // PADDING IN PROPORTION TO THE BAND, not a number chosen for a bigger map.
  //
  // Both fits below asked for 40px. On a 130px map that is 62% of the height
  // spent on margin, and the measurement is blunt: the journey filled THREE
  // PER CENT of the band. A line you cannot see is not less crowded than a
  // line with beads on it — it is a different failure.
  //
  // Named in ui/map.js so the rule is one rule — see fitPadding.
  const pad = fitPadding(mapEl.clientHeight);

  _selLayer = L.layerGroup().addTo(_selMap);
  _selGangLag = L.layerGroup().addTo(_selMap); _selGangSig = null; _selPrikk = null;
  _selGeo = kartUtsnitt(dep._allLegs || dep._legs);
  // «Hele reisen»: tilbake fra et zoomet bytte. Skjult til en rad er trykket.
  // I VERKTØYSØYLEN (v1.218.72): «hele reisen» var en tekstknapp oppe til
  // venstre. Nå en firkant blant de andre, med samme tegn som «oversikt» i
  // auto-reise; teksten står i title og aria-label.
  const alt = leggTilVerktøy(_selMap, 'hele', { ikon: '\u25F1', tekst: 'Hele reisen', påTrykk: () => {
    // Hele reisen, og gangen dit når den er tegnet.
    const hele = (_selGeo && _selGeo.alt.length ? _selGeo.alt : _selFrame).concat(_selGå);
    if (_selMap && hele.length) {
      const pad = fitPadding(mapEl.clientHeight);
      ramme(_selMap, hele, ZOOM.REISE, { pad, animer: true });
    }
    settVerktøy(_selMap, 'hele', { skjult: true });
  } });
  alt.id = 'sel-map-alt';
  settVerktøy(_selMap, 'hele', { skjult: true });
  // «GANGRUTA» (v1.218.824): se veien til stoppet i detalj. Bare når gangen er det du skal gjøre nå.
  if (gangvisningVis({ gangGjelder: gå, avgått, harPåstigning })) {
    leggTilVerktøy(_selMap, 'gang', { ikon: '\u{1F6B6}', tekst: 'Gangruta', påTrykk: () => _gangvisning(påstigning, dep, pad) });
    _gangLukk.fn = () => _gangvisning(påstigning, dep, pad);
  }

  const destIsVenue = dir._toLat && dir._toLon && !dir.toStopId;
  const pts = [];

  // FRAME FIRST, THEN DRAW — and this is the third time that order has been
  // the answer.
  //
  // The beads are hidden when there is no room, and «room» is measured in
  // pixels against the projection. fitBounds ran at the BOTTOM of this
  // function, after the markers were placed, so drawing had no frame at all:
  // the first attempt threw «Set map center and zoom first» and the render
  // died with ten markers gone. A provisional setView fixed the throw and made
  // it worse — the gate then measured a frame the map was about to leave, and
  // the overlaps went from three to eight.
  //
  // v1.102.0 learned this on the board map: gather the points, fit with the
  // animation off, then draw. `animate:false` matters — an animated fit is a
  // frame in motion, which is no frame to measure against.
  const frame = [];
  legs.forEach(lg => (lg.stops || []).forEach(st => frame.push([st.lat, st.lon])));
  if (destIsVenue) frame.push([dir._toLat, dir._toLon]);
  if (frame.length) ramme(_selMap, frame, ZOOM.REISE, { pad });
  _selFrame = frame;
  _selGå = [];

  legs.forEach(({ stops, pts: legPts, shape: entForm, color, mode }, li) => {   // `entForm` = Enturs geometri; `legPts` (stoppkjede) brukes ikke til å tegne (v1.218.731)
    const lc = color || tokens().accent;
    // Real alignment where the leg carried one; the stop chain otherwise. The
    // markers below still come from stops either way.
    //
    // THE STOPS YOU PASS THROUGH, on the app's terms rather than this screen's.
    //
    // This map drew a THIRD and FOURTH marker style for them: a 4px circle for
    // the ones between, a 5px one for an alighting stop. Measured at 130px, ten
    // markers produced THREE overlapping pairs — the beads ran into each other
    // and into the endpoints, which is what made the band look busy.
    //
    // makeRouteStopIcon is the bead the board and underveis draw, and
    // stopsReadable is the gate that has decided «is there room» since v1.99.
    // Handing both to drawLeg does two things at once: the beads look like
    // beads everywhere, and on a band this short the gate simply removes them —
    // which is the right answer and the reason that gate exists.
    drawLeg(_selLayer, {
      mode, colour: lc,
      pts: entForm || [],
      stops,
    }, { project: ll => _selMap.latLngToContainerPoint(ll) });

    // The two ENDS keep their permanent names, and that is measured rather
    // than assumed: the two labels do not overlap each other and do not leave
    // the frame. This screen is about ONE departure from X to Y, so the names
    // are the fact — «PÅ» and «AV» would say what the heading above already
    // says and lose the only thing the map adds.
    stops.forEach(s => { pts.push([s.lat, s.lon]); });
  });

  /* PÅ, BYTT, AV — MED LINJE OG PLATTFORM (v1.209.0).
   *
   * Her sto navn bare på første og siste stopp, og byttet var en prikk
   * uten ord. Nå sier hvert punkt hva du gjør der og hvor: «[18] bytt ·
   * plattform E», på kvaiens egne koordinater. Fra de samme rå etappene som
   * tabellen (`kartPunkter`), så kartet og tabellen sier det samme. */
  påstigningPerler(dep, legs).forEach(pk => {
    const html = '<div class="sel-pkt sel-pkt-' + pk.kind + '"></div>';
    const mk = L.marker([pk.lat, pk.lon], {
      icon: L.divIcon({ className: '', html, iconSize: [14, 14], iconAnchor: [7, 7] }),
      zIndexOffset: 600,
    })
      .bindTooltip(_påLappHtml(pk, pk.kind === 'på' ? _påTid(dep, gå, avgått) : ''), {
        permanent: true, direction: pk.kind === 'av' ? 'bottom' : 'top',
        offset: [0, pk.kind === 'av' ? 8 : -10], className: 'sel-stop-label sel-pkt-label lapp-stopp' + (pk.kind === 'på' ? ' lapp-på' : ''),
      })
      .addTo(_selLayer);
    if (pk.kind === 'på') { mk._pk = pk; _selPåMark = mk; _selPåHtml = _påLappHtml(pk, _påTid(dep, gå, avgått)); }
  });

  /* ALL GANGE, IKKE BARE TIL ET STED (v1.209.0). Gangen ble tegnet bare
   * når målet var et sted og ikke et stopp (`destIsVenue`), så gangen
   * mellom to etapper — selve byttet — manglet på kartet. Fra reisens egne
   * gangeetapper, ikke en ny spørring. */
  const feet = (dep._allLegs || []).filter(l => l.mode === 'foot');
  let drewFeet = false;
  feet.forEach(leg => {
    const wp = legShape(leg) || _legEnds(leg);
    if (wp.length < 2) return;
    drawWalk(_selLayer, wp);
    pts.push(...wp);
    drewFeet = true;
  });

  // Walking extension to venue destination
  if (destIsVenue) {
    const lastLeg = legs[legs.length - 1];
    const alightStop = lastLeg && lastLeg.stops[lastLeg.stops.length - 1];
    const destLL = { lat: dir._toLat, lon: dir._toLon };
    pts.push([destLL.lat, destLL.lon]);

    // Venue pin
    const pinHtml = '<svg width="20" height="28" viewBox="0 0 22 30" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M11 0C5 0 0 5 0 11c0 8.3 11 19 11 19S22 19.3 22 11C22 5 17 0 11 0z" fill="' + tokens().accent + '"/>'
      + '<circle cx="11" cy="11" r="4.5" fill="#b8860b"/></svg>';
    L.marker([destLL.lat, destLL.lon], {
      icon: L.divIcon({ className: '', html: pinHtml, iconSize: [20, 28], iconAnchor: [10, 28] }),
    }).bindTooltip(målLappTekst(målNavn(dir.to)) || MÅL_ORD, { permanent: true, direction: 'top', offset: [0, -30], className: 'sel-stop-label lapp-stopp' })
      .addTo(_selLayer);

    // The walk itself comes from the itinerary, not from a second query.
    //
    // What was here fetched `directMode:foot` for geometry the trip response
    // already carried on its foot leg, decoded it with a private copy of the
    // polyline decoder, and refitted the map inside the `.then` — racing the
    // synchronous `fitBounds` twenty lines below. Drawing what we already
    // have removes the query, the copy and the race together.
    // Gangeetappene er alt tegnet over, sammen med bytte-gangen.
    const drew = drewFeet;
    // No foot leg in this response — an old cached board, or the minimal
    // retry that drops pointsOnLink from every leg. Say the walk exists
    // rather than leaving the pin unconnected.
    if (!drew && alightStop) {
      drawWalk(_selLayer, [[alightStop.lat, alightStop.lon], [destLL.lat, destLL.lon]]);
    }
  }

  // User position
  const userPos = hvorErDu().ll;
  if (userPos) {
    _tegnGang(gangrute, harPåstigning ? påstigning : null, gå);

    // The walk TO the stop — the half of the journey only the gangtid screen
    // used to draw, on a second map of its own. Without it this map showed
    // the ride and the walk at the far end, and left the reader to imagine
    // how they reached the platform.
    //
    // Ruta er gangruta fra `api/approach.js` (Valhalla, så Entur), den samme
    // tavla og auto-reise tegner, og den samme «N m» er målt langs. Den rette
    // streken står bare mens ruta hentes, eller når ingen ruter svarte.
    //
    // Den sto her alene før, med begrunnelsen at «en tegnet sti ville vært
    // oppdiktet». Det var sant før `approach.js` fantes. Rapportert med
    // skjermbilde: en strek rett over hus og skog, under «802 m · 12 min».
    if (gå && harPåstigning) {
      _selGå.forEach(p => pts.push(p));   // tegnet i gangens eget lag over
    }
  }

  // The final frame, which can be wider than the one measured against: the
  // walk from where you stand was not known when the beads were decided. The
  // beads stay as they were rather than being re-judged mid-render — a marker
  // that appears and disappears within one paint is worse than one drawn
  // against a frame a little tighter than the last.
  //
  // DER DU STÅR OG DER DU GÅR PÅ, når du skal gå dit. Rapportert med
  // skjermbilde: kartet viste hele turen til Jernbanetorget i 5 km-skala, og
  // deg og stoppet 800 m unna som én prikk. Det du skal gjøre nå er å gå til
  // stoppet, så første utsnitt er den gangen. «Hele reisen» viser resten.
  const fokus = startUtsnitt(gå && !avgått && userPos ? userPos : null, harPåstigning ? påstigning : null, gangrute);
  if (fokus) {
    // Steget «gå» — samme tak som Underveis bruker for steget (src/kartSteg.js, v1.218.228).
    ramme(_selMap, fokus, STEG_TAK['gå'], { pad });
    _selFokus = 'utsnitt';   // fokusknappen tegnes under, når den finnes
  } else if (pts.length) {
    ramme(_selMap, pts, ZOOM.REISE, { pad });
  }
  setTimeout(() => _selMap && _selMap.invalidateSize(), 100);

  // SAMME KNAPPER SOM RUTE (v1.218.163): kvadrat · bred · full, uten + og −,
  // og fokusknappen (oversikt · vei · spor).
  bindMapExpand(_selMap, mapEl, document.getElementById('sel-map-expand'), {
    syklus: RUTE_KART_FORMER, start: kartForm(DETALJ_FORM_KEY),
    onToggle: (open, form) => { fitExpandedMap(mapEl, open); settKartForm(DETALJ_FORM_KEY, form); setTimeout(() => _selMap && _selMap.invalidateSize(), 340); },
  });
  settVerktøy(_selMap, 'inn', { skjult: true });
  settVerktøy(_selMap, 'ut', { skjult: true });
  leggTilVerktøy(_selMap, 'fokus', { påTrykk: () => {
    _selFokus = nesteAvgangFokus(_selFokus, _selGangGjelder);
    if (_selFokus === 'utsnitt') {   // gangen til stoppet, som startutsnittet
      const f = startUtsnitt(hvorErDu().ll, harPåstigning ? påstigning : null, approachPoints());
      if (f) ramme(_selMap, f, STEG_TAK['gå'], { pad, animer: true });
    } else if (_selFokus === 'oversikt') {
      const hele = (_selGeo && _selGeo.alt.length ? _selGeo.alt : _selFrame).concat(_selGå);
      if (hele.length) ramme(_selMap, hele, ZOOM.REISE, { pad, animer: true });
    } else {
      // FRA AVGANGEN SELV (v1.218.165): ruta på Rute er ikke nødvendigvis denne
      // avgangens, og uten stoppets koordinat gjorde «vei» ingenting.
      const r = fokusRamme(_selFokus, detaljFokusData(dep, hvorErDu().ll, _selGå));
      if (r) { if (r.pts.length === 1) _selMap.setView(r.pts[0], r.maksZoom); else _selMap.fitBounds(L.latLngBounds(r.pts), { padding: [pad, pad], maxZoom: r.maksZoom }); }
    }
    _tegnSelFokus();
  } });
  _tegnSelFokus();
  _selVehicle(dep, legs, now);
}

function _glyfUnderKnapp(pos) {
  try {
    const c = _selMap.getContainer().getBoundingClientRect(), p = _selMap.latLngToContainerPoint([pos.lat, pos.lon]);
    const rekter = [...document.querySelectorAll('#sel-map-wrap .leaflet-control, #sel-map-wrap .map-verktoy, #sel-map-expand')].map(e => e.getBoundingClientRect())
      .filter(r => r.width).map(r => ({ left: r.left - c.left, right: r.right - c.left, top: r.top - c.top, bottom: r.bottom - c.top }));
    return punktIRekter(p, rekter);
  } catch (_) { return false; }
}
/** RUTA FOR AVGANGEN SOM VISES (review 2026-11-10): dens egen når den har en
 *  (en etappe i reiseplanen), ellers den aktive. Én definisjon for skjermen. */
/* ── HVOR GÅR DU AV? (v1.218.181) ─────────────────────────────────────
   Åpnet fra Auto-tavle uten mål: skjermen spør her, der svaret hører hjemme,
   i stedet for at du må velge mål før du får se avgangen. Valget gjelder
   denne avgangen; først «reis →» gjør den til Rutes rute (v1.218.268). */
let _svÅpen = false;
/** Tom stopp-liste er et sant funn som ellers bare ble «vet ikke hvor den går videre»: loggen sier hvorfor (v1.218.679), én gang per avgang. */
const _dirLL = dir => dir && Number.isFinite(dir._fromLat) && Number.isFinite(dir._fromLon) ? { lat: dir._fromLat, lon: dir._fromLon } : null;
/** Stoppene du kan gå av på: på reisens SISTE etappe (v1.218.779), én definisjon (`avstigningsKilde`) for lista, klikket, «ved målet» og ankomsten. */
const _avstigStopp = (c, dir, nå = Date.now()) => { const k = avstigningsKilde(c, dir); return stopsAhead(k.call, k.fromName, nå, k.fraId, k.fraLL); };
let _sistSisteEtappe = '';
function _loggSisteEtappe(c, n) { const k = ((c && c.serviceJourney && c.serviceJourney.id) || '') + '|' + n; if (_sistSisteEtappe === k) return; _sistSisteEtappe = k; try { logMsg('avstigning siste etappe: ' + n + ' stopp'); } catch { /* */ } }
let _sistTomtStopp = '';
let _underKort = null;   // åpent underkort (v1.218.682); lukkes når avgangen byttes
export function _lukkUnderKort() { if (_underKort) { const u = _underKort; _underKort = null; u.lukk(); } }
function _loggTomtStopp(c, dir) {
  const sj = (c && c.serviceJourney && c.serviceJourney.estimatedCalls) || [], k = (c && c.serviceJourney && c.serviceJourney.id) || '';
  if (_sistTomtStopp === k) return; _sistTomtStopp = k;
  try { logMsg('hvor går du av: ingen stopp. kall i turen ' + sj.length + ', fra «' + ((dir && dir.from) || '?') + '» (id ' + ((dir && dir.stopId) || 'ingen') + '), plattform-id ' + ((c && c.quay && c.quay.id) || 'ingen') + ', avgangstid ' + ((c && (c.aimedDepartureTime || c.expectedDepartureTime)) || 'ingen') + ', ider i kall ' + sj.filter(x => x.quay && x.quay.stopPlace && x.quay.stopPlace.id).length + '/' + sj.length + ', posisjon ' + (_dirLL(dir) ? 'ja' : 'nei') + ', første stopp «' + ((sj[0] && sj[0].quay && sj[0].quay.stopPlace && sj[0].quay.stopPlace.name) || '?') + '»', 'warn'); } catch { /* */ }
}
/** Leskur og holdeplasskilt for plattformen du skal til (v1.218.801): egen dempet rad under cellene, bare når registeret har oppgitt noe. Ett oppslag per stopp (samme som plattformkoden). */
export const KJØRER_MIN_GANG_M = 30;   // nærmere enn dette finnes ingen «veien du kommer gående»
/** Turens neste stopp etter plattformens stopp, ved navn (et skilt du kan lese), eller null. Ren. */
export function nesteStoppNavn(c) {
  const sid = c && c.quay && c.quay.stopPlace && c.quay.stopPlace.id;
  const kall = (c && c.serviceJourney && c.serviceJourney.estimatedCalls) || [];
  const i = sid ? kall.findIndex(k => k && k.quay && k.quay.stopPlace && k.quay.stopPlace.id === sid) : -1;
  const n = i >= 0 && kall[i + 1] && kall[i + 1].quay && kall[i + 1].quay.stopPlace && kall[i + 1].quay.stopPlace.name;
  return n ? visStopp(cleanName(n)) : null;
}
/** Leskur og holdeplasskilt (v1.218.801) og kjøreretningen (v1.218.807) for plattformen du skal til: to dempede rader under cellene, bare det registeret har oppgitt. `gangFra` = retningen du går mot stoppet, bare når posisjonen er god og du er > 30 m unna. Ett oppslag per stopp. */
export function _platFaktaHtml(c, dir) {
  const q = c && c.quay, id = q && q.id;
  if (!id) return '';
  const sid = q.stopPlace && q.stopPlace.id;
  if (sid) hentKaiKoder(sid, renderSelected);
  const f = plattformFakta(id), t = faktaTekst(f);
  let gang = null;
  const h = hvorErDu();
  if (f && Number.isFinite(f.retning) && h.gangGjelder && !h.grå) { const fa = h.til(_selStoppLL(dir)); if (fa && fa.distM > KJØRER_MIN_GANG_M) gang = fa.retningGrader; }
  const k = kjøreretning(f, { modus: depMode(c), neste: nesteStoppNavn(c), gang });
  return (t ? '<div class="jd-fakta">' + esc(t) + '</div>' : '')
    + (k ? '<div class="jd-kjorer"><span class="jd-kj-ledd">' + esc(k.tekst) + ' ' + kjørePilHtml(k.grader) + '</span>'
      + (k.neste ? '<span class="jd-kj-ledd">videre mot ' + esc(k.neste) + '</span>' : '')
      + (k.relativ ? '<span class="jd-kj-ledd">sett fra veien du kommer gående: ' + esc(k.relativ) + '</span>' : '') + '</div>' : '');
}

export function _hvorAvHtml(c, dir) {
  if (!dir || dir.key !== 'auto-tavle') return '';
  const knapp = dir.to
    ? '<button type="button" class="sv-bytt" data-sv-apne="1">' + (dir._målKjent ? '<span class="sv-lead">ditt vanlige mål</span>' : '') + '<span class="sv-hoved">går du av et annet sted? ' + (_svÅpen ? '▴' : '▾') + '</span></button>'
    : '<button type="button" class="sv-bytt sv-spor" data-sv-apne="1">hvor går du av? ' + (_svÅpen ? '▴' : '▾') + '</button>';
  if (!_svÅpen) return '<div class="sv-hvor">' + knapp + '</div>';
  const stops = _avstigStopp(c, dir);
  if (!stops.length) _loggTomtStopp(c, dir);
  if (avstigningsKilde(c, dir).etappe === 'siste') _loggSisteEtappe(c, stops.length);   // probe (v1.218.779): en tom liste skal ikke bli stille
  return '<div class="sv-hvor">' + knapp + '<div class="sv-liste">' + stoppValgHtml(stops, loadFreq('arr'), dir.toStopId) + '</div></div>';
}
/* OPPLEVELSER VED MÅLET (v1.218.678, easter egg): én liten knapp ved ankomsten. Henter først ved trykk (aldri av seg selv), viser inntil fem, sier tomt og feil hver for seg. */
let _opp = { nøkkel: null, åpen: false, res: undefined, mål: null, vist: OPP_MAKS };   // res: undefined = ikke hentet, 'henter', ellers svaret (eller null ved feil)
const _oppMål = (c, dir) => { const m = c ? målStopp(_avstigStopp(c, dir), { toStopId: dir && dir.toStopId, toName: dir && dir.to, toLat: dir && dir._toLat, toLon: dir && dir._toLon }) : null; return m && !målNavn(m.navn) ? { ...m, navn: MÅL_ORD } : m; };   // «ved Destination» → «ved målet ditt» (v1.218.818)
const _oppNøkkel = (c, m) => ((c && c.serviceJourney && c.serviceJourney.id) || '') + '|' + (m ? m.id : '');
/* «VED MÅLET» I AVGANGSDETALJENE (v1.218.716, trinn 2): stedsgruppene du har valgt i Reisekort (☕) ved reisens mål, vær VED MÅLET ved ankomst, og ✦ opplevelser som siste rad. Henter først når du har valgt grupper;
 * samme cache som Reisekort (stederVedStopp). Uten valgte grupper er alt som før (bare ✦). Været i `sel-weather` under er derimot der DU står, ikke målet — urørt. */
const _vedVær = new Map();    // 'lat,lon' → { w } | 'henter'
let _vedSteder = [];          // radene seksjonen viser nå, i rekkefølge (arket slår opp her)
const _vedBedt = new Map();
export function _vedMålSeksjonHtml(c, dir, arrT) {
  const m = _oppMål(c, dir), oppHtml = _opplevelserVedMålHtml(c, dir), valgte = gjeldendeGrupper();
  _vedSteder = [];
  if (!m || !valgte.length) return oppHtml;
  const nå = Date.now(), anker = { id: m.id, name: visStopp(cleanName(m.navn)), lat: m.lat, lon: m.lon };
  let v = stederCache({ id: m.id, lat: m.lat, lon: m.lon }, valgte, nå);
  if (!v) {
    const k = m.id + '|' + valgte.join(','), t0 = _vedBedt.get(k);
    if (!t0 || nå - t0 > 60000) { _vedBedt.set(k, nå); hentStederVedStopp({ id: m.id, lat: m.lat, lon: m.lon }, valgte).then(() => renderSelected()).catch(() => renderSelected()); }
  }
  const vk = m.lat.toFixed(2) + ',' + m.lon.toFixed(2), x = _vedVær.get(vk);
  if (!x) { _vedVær.set(vk, 'henter'); fetchWeather(m.lat, m.lon).then(w => { _vedVær.set(vk, { w }); renderSelected(); }).catch(() => { _vedVær.set(vk, { feil: true }); }); }
  if (v) _vedSteder = synligeSteder(v.steder, valgte);
  return '<div class="sv-ved-malet" data-ved-malet="1">' + vedMåletHtml({ anker, valgte, v, vær: x && x !== 'henter' ? x.w || null : null, ankomstIso: arrT || null }) + oppHtml + '</div>';
}
export function _opplevelserVedMålHtml(c, dir) {
  const m = _oppMål(c, dir); if (!m) return '';
  return _oppPanelHtml(c, m);
}
/** ✦ ved et bytte (v1.218.685): stoppet fra etappens `toPlace`. Uten koordinat ingen knapp. Ren nok til test. */
export function _oppBytteHtml(c, b) {
  if (!b || !Number.isFinite(b.lat) || !Number.isFinite(b.lon) || !b.navn) return '';
  return '<div class="sv-opp-bytte">' + _oppPanelHtml(c, { id: stoppNøkkel({ id: b.id, lat: b.lat, lon: b.lon }), navn: b.navn, lat: b.lat, lon: b.lon }) + '</div>';
}
const _oppMålReg = new Map();   // nøkkel → mål, fylt ved tegning: klikk slår opp målet knappen hører til (sluttmål eller bytte)
function _oppPanelHtml(c, m) {
  const nøkkel = _oppNøkkel(c, m), åpen = _opp.nøkkel === nøkkel && _opp.åpen, navn = visStopp(cleanName(m.navn));
  _oppMålReg.set(nøkkel, m);
  let kropp = '';
  if (åpen) {
    if (_opp.res === 'henter' || _opp.res === undefined) kropp = '<p class="sv-opp-merk">' + esc(OPP_TEKST.henter) + '</p>';
    else {
      const p = opplevelserForPanel(_opp.res, Infinity), vist = Math.min(_opp.vist || OPP_MAKS, p.rader.length), flere = p.rader.length - vist;
      kropp = p.status === 'feil' ? '<p class="sv-opp-merk">' + esc(OPP_TEKST.feil) + '</p> <button type="button" class="sv-bytt" data-opp-igjen="1">prøv igjen</button>'
        : p.status === 'tom' ? '<p class="sv-opp-merk">' + esc(OPP_TEKST.tom(navn)) + '</p>'
        : '<ul class="sv-opp-liste">' + p.rader.slice(0, vist).map((r, i) => oppRadHtml(r, i, 'data-opp-sted')).join('') + '</ul>';
      // «VIS FLERE» (v1.218.689): det som alt er hentet, 5 om gangen, på brukerens trykk (siden skroller selv, så ingen skroll-utløser her).
      if (p.status === 'rader') kropp += flere > 0 ? '<button type="button" class="sv-bytt sv-opp-flere" data-opp-flere="1">' + esc(OPP_TEKST.flere(Math.min(flere, SIDE))) + '</button>' : p.rader.length > SIDE ? '<p class="ou-slutt">' + esc(OPP_TEKST.slutt(p.rader[p.rader.length - 1].avstand)) + '</p>' : '';
      if (p.delvis && p.status !== 'feil') kropp += '<p class="sv-opp-merk">' + esc(OPP_TEKST.delvis) + '</p>';
      if (p.status !== 'feil') kropp += '<button type="button" class="sv-bytt" data-opp-utflukt="1">' + esc(OPP_TEKST.utflukt) + '</button>';
    }
  }
  return '<div class="sv-opp" data-opp-nokkel="' + esc(nøkkel) + '"><button type="button" class="sv-opp-knapp' + (åpen ? ' åpen' : '') + '" data-opp-apne="1" data-opp-nokkel="' + esc(nøkkel) + '" aria-expanded="' + åpen + '" title="' + esc(OPP_TEKST.tittel(navn)) + '">' + gnistHtml(18) + '<span>' + esc(OPP_TEKST.knapp(navn)) + '</span></button>'
    + (åpen ? '<div class="sv-opp-panel" role="region" aria-label="' + esc(OPP_TEKST.tittel(navn)) + '">' + kropp + '</div>' : '') + '</div>';
}
/** Åpner detaljarket (underkort i kortformen) for rad `i` i ✦-listen; delt av radtrykk og kartikon (v1.218.684). */
function _åpneOppSted(i) {
  const p = opplevelserForPanel(_opp.res, Infinity), r = p.rader[i]; if (!r) return;
  try { logEvent('kart', { handling: 'opplevelser-sted' }); } catch { /* */ }
  _oppValgt = i; _tegnOppKart();
  Promise.all([import('./utflukt/opplevelseark.js'), import('../api/opplevelserKilder.js'), import('../ui/underkort.js')]).then(([ark, kilder, uk]) => {
    const kort = document.getElementById('rk-ark'), under = kort && document.getElementById('v-selected') && document.getElementById('v-selected').classList.contains('reisekort') ? uk.åpneUnderkort(kort, { onLukk: () => { _oppValgt = -1; _tegnOppKart(); } }) : null;
    _underKort = under;
    ark.byggOpplevelseArk(document, under ? under.rot : (document.getElementById('v-selected') || document.body), r.ark, { berik: o => kilder.hentBerikelse(o), onLukk: () => { if (under) under.lukk(); else { _oppValgt = -1; _tegnOppKart(); } } });
  });
}
/* OPPLEVELSENE PÅ KARTET (v1.218.684): ett ikon per sted med koordinat, etter type; trykk åpner samme underkort som raden. Tegnes bare mens ✦-listen er åpen og svaret er her; kartet rammes én gang per åpning. */
let _oppT = nyIkonTilstand(), _oppValgt = -1;
/** Bare for tester: setter kartet og tegner opplevelseslaget. */
export function _testSelKart(m) { _selMap = m; _oppT = nyIkonTilstand(); _tegnOppKart(); }
export const _testOppLag = () => _oppT.lag;
function _oppKartPunkter() {
  if (!_opp.åpen || !_opp.res || _opp.res === 'henter') return [];
  return oppKartPunkter(opplevelserForPanel(_opp.res, Infinity).rader.slice(0, _opp.vist || OPP_MAKS));
}
function _tegnOppKart() {
  if (!_selMap) { _oppT = nyIkonTilstand(); return; }
  const mål = _opp.mål || _oppMål(state.sel, state.sel && state.sel._dir);
  tegnOppIkoner(_selMap, _oppT, _oppKartPunkter(), { valgt: _oppValgt, onKlikk: _åpneOppSted, ramNøkkel: (_opp.nøkkel || '') + '|åpen', mål: mål ? [mål.lat, mål.lon] : null });
}
function _oppHent(c, m) {
  if (!m) return;
  _opp.res = 'henter'; const nøkkel = _opp.nøkkel;
  hentOpplevelser({ id: m.id, lat: m.lat, lon: m.lon, navn: m.navn }).then(r => r, () => null).then(r => { if (_opp.nøkkel === nøkkel) { _opp.res = r; renderSelected(); } });
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target : null;
    const vedRad = t && state.sel && t.closest('[data-ved-sted]');   // «Ved målet» (v1.218.716): samme ark som i Reisekort
    if (vedRad) { const s = _vedSteder[Number(vedRad.dataset.vedSted)], m = _oppMål(state.sel, state.sel._dir); if (s) åpneStedArk(document, s, m ? visStopp(cleanName(m.navn)) : 'målet', vedRad); return; }
    const sted = t && state.sel && t.closest('[data-opp-sted]');
    if (sted) { _åpneOppSted(Number(sted.dataset.oppSted)); return; }
    if (t && state.sel && t.closest('[data-opp-apne],[data-opp-igjen],[data-opp-utflukt],[data-opp-flere]')) {
      const c = state.sel, dir = c._dir, kn = t.closest('[data-opp-nokkel]'), m = (kn && _oppMålReg.get(kn.dataset.oppNokkel)) || _oppMål(c, dir); if (!m) return;
      if (t.closest('[data-opp-utflukt]')) { try { logEvent('kart', { handling: 'opplevelser-utflukt' }); } catch { /* */ } show('v-pakker'); return; }
      if (t.closest('[data-opp-flere]')) { _opp.vist = (_opp.vist || OPP_MAKS) + SIDE; renderSelected(); return; }
      const nøkkel = _oppNøkkel(c, m);
      if (t.closest('[data-opp-igjen]')) { _oppHent(c, m); renderSelected(); return; }
      if (_opp.nøkkel === nøkkel && _opp.åpen) { _opp.åpen = false; renderSelected(); return; }
      _opp = { nøkkel, åpen: true, res: undefined, mål: m, vist: OPP_MAKS }; try { logEvent('kart', { handling: 'opplevelser-ved-mål' }); } catch { /* */ }
      _oppHent(c, m); renderSelected(); return;
    }
    if (!t || !state.sel || !state.sel._dir || state.sel._dir.key !== 'auto-tavle') return;
    if (t.closest('[data-sv-apne]')) { _svÅpen = !_svÅpen; renderSelected(); return; }
    const b = t.closest('[data-sv]');
    if (!b) return;
    const stops = _avstigStopp(state.sel, state.sel._dir);
    const st = stops.find(x => (x.id || x.name) === b.dataset.sv);
    if (!st) return;
    state.sel._dir = { ...state.sel._dir, to: st.name, toStopId: st.id, _målKjent: false };
    _svÅpen = false;
    renderSelected();
  });
}

/* GANGEN TIL STOPPET AVGANGEN GÅR FRA (v1.218.181). Fra Auto-tavle er det
   radens stopp, ikke Rute-stoppet: `walkInfo()` regner mot Rute, og sa
   «passert» om en avgang fra et helt annet sted. Rute og alt annet: som før. */
let _gangMålAvvik = null;
function _selStoppLL(dir) {
  // Nabostopp-rad (v1.218.183): stoppet raden går fra.
  const f = state.sel && state.sel._fra;
  if (f && Number.isFinite(f.lat)) return { lat: f.lat, lon: f.lon };
  if (dir && dir.key === 'auto-tavle') return Number.isFinite(dir._fromLat) ? { lat: dir._fromLat, lon: dir._fromLon } : null;
  return state.statLL && dir && state.statLL[dir.key];
}
function _selGang(dir) {
  if ((dir && dir.key === 'auto-tavle') || (state.sel && state.sel._fra)) {
    const ll = _selStoppLL(dir);
    const w = ll ? walkMinsTo(ll) : null;
    return w ? { mins: w.mins, dist: w.dist, opp: w.opp } : { mins: NaN, dist: NaN };
  }
  return walkInfo();
}
function _selRekke(c, dir, wk) {
  if ((dir && dir.key === 'auto-tavle') || (c && c._fra)) {
    if (c) c._rekkLengerNed = null;
    const mtl = minsToLeave(påstigningTs(c), wk.mins, Date.now());
    return { mtl, rcls: Number.isFinite(mtl) ? reachCls(mtl) : null };
  }
  return rekkeFor(c, true);
}

/**
 * PÅSTIGNINGEN PÅ KARTET (v1.218.195). Rapportert: avgangsdetaljene for et
 * alternativ hadde ingen «PÅ · Bøler». Perlene kom fra reisens rå etapper
 * (`kartPunkter`): et kall fra Auto-tavle har ingen, og en avgang som rekkes
 * lenger ned fikk «PÅ» på det opprinnelige stoppet. Har avgangen en annen
 * påstigning, lages «PÅ» fra rute-etappens første stopp — det stoppet
 * _depToRouteLegs alt starter fra. «Bytt» og «av» står. Ren.
 */
export function påstigningPerler(dep, ruteEtapper) {
  const rå = (dep && (dep._allLegs || dep._legs)) || null;
  const annen = !!(dep && (dep._rekkLengerNed || dep._fra)) || !rå;
  const perler = rå ? kartPunkter(rå) : [];
  if (!annen) return perler;
  const st = ruteEtapper && ruteEtapper[0] && ruteEtapper[0].stops && ruteEtapper[0].stops[0];
  if (!st || !Number.isFinite(st.lat)) return perler;
  const ln = (dep.serviceJourney && dep.serviceJourney.line) || {};
  const spor = dep.quay && dep.quay.publicCode && dep.quay.publicCode !== '?' ? dep.quay.publicCode : null;
  const på = { kind: 'på', lat: st.lat, lon: st.lon, linje: ln.publicCode || '?',
    farge: '#' + String((ln.presentation && ln.presentation.colour) || '7c2d12').replace(/^#/, ''),
    tekst: st.name + (spor && !dep._rekkLengerNed ? ' · plattform ' + spor : '') };
  return [på, ...perler.filter(p => p.kind !== 'på')];
}
/**
 * GJELDER GANGEN? (v1.218.195). isWalkActive krever at rutas stopp er blant
 * stoppene i nærheten — et alternativ (Bøler, Kantarellen) er det ikke, så
 * nedtellingen forsvant der gangen er nettopp det du skal gjøre.
 */
export function selGangAktiv(dir, c) {
  const alternativ = (dir && dir.key === 'auto-tavle') || !!(c && (c._fra || c._rekkLengerNed));
  if (alternativ) return !hvorErDu().iFart && !posGråNå();
  return isWalkActive(dir);
}

function _selDir() { return (state.sel && state.sel._dir) || config.dirs[state.dIdx]; }

/* NESTE AVGANG ETTER ET BYTTE (v1.218.43, ui/reiselop.js `nesteRadHtml`).
 * Ett oppslag per byttestopp, linje, retning og avgang; svaret mellomlagres
 * så tegningen hvert sekund ikke spør på nytt. undefined = spurt, venter;
 * null = ikke svar (ingenting vises). */
const _nesteSvar = new Map();
export const NESTE_VINDU_MIN = 120;
export function velgNeste(departures, e) {
  const passer = (departures || []).filter(d => d && !d.cancelled && Number.isFinite(d.depTs) && d.depTs > e.dep + 30000
    && ((e.lineId && d.ln && d.ln.id === e.lineId) || (!e.lineId && d.ln && d.ln.publicCode === e.kode))
    && (!e.front || String(d.dest || '').trim().toLowerCase() === String(e.front).trim().toLowerCase()))
    .sort((a, b) => a.depTs - b.depTs);
  if (!passer.length) return { ingen: true };
  const kjøretid = Number.isFinite(e.arr) && Number.isFinite(e.dep) ? e.arr - e.dep : null;
  return { dep: passer[0].depTs, ankCa: kjøretid != null ? passer[0].depTs + kjøretid : null };
}
function _neste(e) {
  if (!e || !e.stopId || !Number.isFinite(e.dep)) return null;
  const k = [e.stopId, e.lineId || e.kode, e.front, e.dep].join('|');
  if (_nesteSvar.has(k)) return _nesteSvar.get(k) || null;
  _nesteSvar.set(k, undefined);
  fetchArrBoard(e.stopId, 30, { fraMs: e.dep + 60000, perLinje: 1, vinduMin: NESTE_VINDU_MIN })
    .then(r => { _nesteSvar.set(k, velgNeste(r && r.departures, e)); renderSelected(); })
    .catch(() => _nesteSvar.set(k, null));
  return null;
}

export function renderSelected() {
  const c = state.sel;
  if (!c) return;
  // This screen is about ONE departure, so the banner is too: its journey,
  // its line, and the stops it actually calls at. AFTER `c` is bound — put
  // above it, this read the departure from its temporal dead zone and threw
  // «Cannot access 'c' before initialization», which the render loop caught
  // and logged while the screen simply stayed blank.
  const dir = _selDir();
  const _meta = state.lockedJourneyMeta;
  renderAlertsInto(document.getElementById('s-alerts'), state.serviceAlerts, renderSelected, {
    journeyIds: [state.lockedJourneyId].filter(Boolean),
    lineIds: [c.serviceJourney && c.serviceJourney.line && c.serviceJourney.line.id].filter(Boolean),
    // The journey meta arrives 15 seconds later; the departure's own calls are
    // already in hand, so a stop-scoped message is placed correctly from the
    // first frame rather than folding away and then reappearing.
    stopIds: [
      ...((_meta && _meta.calls) || []).map(x => x && x.id),
      ...(((c.serviceJourney && c.serviceJourney.estimatedCalls) || [])
        .map(x => x && x.quay && x.quay.stopPlace && x.quay.stopPlace.id)),
      dir.stopId, dir.toStopId,
    ].filter(Boolean),
  });
  const now = Date.now();
  const ln = c.serviceJourney && c.serviceJourney.line;
  const lc = (ln && ln.publicCode) || config.line;
  const lbg = ln && ln.presentation && ln.presentation.colour ? '#' + ln.presentation.colour : '#7c2d12';
  // The same name the board row shows. This chip sits directly under the
  // line badge, so `frontText` put "3  Aker brygge" at the top of the detail
  // view too — the reported claim, one tap deeper.
  const dest = _rowDest(c).text;
  // AVGANGSSTED ENDRET (v1.218.491): rekker du den ikke her, men lenger ned på turen, gjelder tidene det nye stedet (ui/endretSted.js, som alle skjermer).
  const wk = _selGang(dir);
  const { mtl, rcls } = _selRekke(c, dir, wk);   // ÉN DEFINISJON AV «REKKER» (v1.218.176): rekkeFor, som raden og stripa
  const rekk = c._rekkLengerNed;
  const quay = rekk ? '?' : (c.quay && c.quay.publicCode) || '?';   // sporet på det nye stedet er ukjent
  const depTs0 = new Date(c.expectedDepartureTime).getTime();
  const depTs = rekk ? rekk.ms : depTs0;
  const departed = depTs < now;
  const sjc = c.serviceJourney && c.serviceJourney.estimatedCalls;
  const _ak = avstigningsKilde(c, dir), _akSjc = (_ak.call && _ak.call.serviceJourney && _ak.call.serviceJourney.estimatedCalls) || sjc;   // ankomsten på avstigningsetappen (v1.218.779)
  const arr = findArr(_akSjc, dir.to, { etter: _ak.fromName, etterId: _ak.etappe === 'siste' ? _ak.fraId : undefined });
  const arrT = (arr && (arr.expectedArrivalTime || arr.aimedArrivalTime)) || c._finalArrival || null;
  const tmin = arrT ? reisetidMin(depTs, arrT) : null;   // én definisjon (ui/reisetid.js)
  const delayed = c.realtime && depTs0 - new Date(c.aimedDepartureTime).getTime() > 60000;
  const leaveByTs = rekk ? rekk.ms - rekk.gangMin * 60000 : påstigningTs(c) - wk.mins * 60000;
  const ltCls = _ltCls(rcls);

  const walkActive = selGangAktiv(dir, c);
  // Is it time to go? One question, three consequences — see walkFocus.
  const focus = walkActive && !departed && walkFocus(mtl);

  // The countdown the gangtid screen used to be.
  //
  // Seconds under a minute, because that is the stretch where a minute-
  // resolution number is a lie you act on. renderSelected already runs every
  // second (scheduler.js), so this needs no timer of its own — it needed a
  // screen, and that was the only reason gangtid was one.
  const secsToLeave = Math.floor((leaveByTs - now) / 1000);
  const hero = _hero(secsToLeave, depTs, now, rcls);
  const heroNum = hero.num, heroUnit = hero.unit, heroLbl = hero.lbl;
  // `_isTransfer` is already "there is more here than one train" — it is
  // `legs.length > 1 || lastAny.mode === 'foot'`. Requiring two TRANSIT legs
  // on top of that meant a single train plus a walk to your destination fell
  // through to the plain avgår/ankommer grid, which showed the post-walk
  // arrival time beside the alighting platform and never mentioned the walk.
  // So the one journey whose shape most needs explaining was the one journey
  // with no itinerary at all.
  const isTransfer = c._isTransfer && c._legs && c._legs.length >= 1;

  // Build line badge(s) for train chip
  const chipBadges = isTransfer
    ? c._legs.map(l => {
        const ll = l.serviceJourney && l.serviceJourney.line;
        return linjemerke({ kode: ll && ll.publicCode, farge: ll && ll.presentation && ll.presentation.colour, tekst: ll && ll.presentation && ll.presentation.textColour, linjeId: ll && ll.id, modus: l.mode || (ll && ll.transportMode) });
      }).join('<span class="transfer-arrow" aria-hidden="true" style="color:#8a837d;font-size:9px;margin:0 .1rem">→</span>')
    : linjemerke({ kode: lc, farge: ln && ln.presentation && ln.presentation.colour, tekst: ln && ln.presentation && ln.presentation.textColour, linjeId: ln && ln.id, modus: ln && ln.transportMode });

  // Build journey detail — full itinerary for transfers, 2-cell grid for single-line
  let journeyDetail;
  let planSammendrag = null;   // reiseplanen på én linje (v1.218.816)
  if (isTransfer) {
    planSammendrag = reiseSammendrag(c._allLegs || c._legs, { ekstraMin: loadWalkBuffer() });
    /* REISELØPET (v1.208.0). Her sto en tabell med stoppnavn i små
     * bokstaver, Journey Planners «destination» som siste stopp, gangen
     * mellom etappene to ganger med to ulike minutter, plattform bare fra
     * etappe to, og ingen dom om byttet. Se `ui/reiselop.js`. */
    journeyDetail = reiselop(c._allLegs || c._legs, {
      fra: dir.from, til: målNavn(dir.to) || MÅL_ORD, ekstraMin: loadWalkBuffer(),
      etterBytte: b => _oppBytteHtml(c, b),   // ✦ ved hvert bytte (v1.218.685)
      neste: _neste,
      reserveÅpen,
      // Trinnfri fra stoppestedsregisteret, når den er kjent. Spørsmålet
      // sendes første gang; svaret står ved neste oppfriskning.
      tilgang: id => {
        if (!id) return null;
        const k = stoppestedKjent(id);
        if (k === undefined) { hentStoppested(id); return null; }
        return k && k.tilgang && k.tilgang.kind !== 'vet-ikke' ? k.tilgang.kind : null;
      },
    }) + (tmin ? '<div class="itin-total">' + reisetidTekst(tmin) + ' reise' + (c._via ? ' · via ' + esc(c._via) : '') + '</div>' : '');
  } else {
    // Gangen til stoppet du faktisk går på (v1.218.17), samme tekst som Tavla.
    journeyDetail = (gåTilTekst(c) ? '<div class="jd-gaa">' + esc(gåTilTekst(c)) + '</div>' : '')
      + '<div class="journey-detail">'
      + '<div class="jd-cell"' + (arrT ? '' : ' style="grid-column:1/-1"') + '>'
      + '<div class="jd-label">avgår ' + esc(jdEtikett(jdDag(depTs, arrT, now).dep, visStopp(cleanName(c._gåTil ? c._gåTil.navn : c._fra ? c._fra.name : dir.from)))) + '</div>'
      + '<div class="jd-val departure">' + clk(c.expectedDepartureTime) + '</div>'
      + (() => {
        const sub = [delayed ? 'rute ' + clk(c.aimedDepartureTime) : null, plattformTekst(quay, depMode(c))]
          .filter(Boolean).join(' · ');
        return sub ? '<div class="jd-sub">' + esc(sub) + '</div>' : '';
      })()
      + '</div>'
      + (arrT
        ? '<div class="jd-cell">'
          + '<div class="jd-label">ankommer ' + esc(jdEtikett(jdDag(depTs, arrT, now).ank, målNavn(dir.to) ? visStopp(cleanName(dir.to)) : MÅL_ORD)) + '</div>'
          + '<div class="jd-val arrival">' + clk(arrT) + '</div>'
          + '<div class="jd-sub">'
          + (tmin ? reisetidTekst(tmin) + ' reise' : '')
          + (plattformTekst(c._arrQuay, depMode(c)) ? (tmin ? ' · ' : '') + esc(plattformTekst(c._arrQuay, depMode(c))) : '')
          + '</div>'
          + '</div>'
        : '')
      + '</div>'
      + _platFaktaHtml(c, dir);
  }

  // Fetch weather at user's position if not already available
  const _wxPos = hvorErDu().ll;
  if (!_selWeather && _wxPos) {
    fetchWeather(_wxPos.lat, _wxPos.lon)
      .then(w => {
        _selWeather = w;
        const el = document.getElementById('sel-weather-content');
        if (el) el.innerHTML = _selWeatherHtml(arrT);
      })
      .catch(() => { _selWeather = { _err: true }; });
  }

  // Remember the original departure platform so we can detect changes later
  if (!c._origQuay && quay !== '?') c._origQuay = quay;

  // GANGEN ER SAMLET I NEDTELLINGEN. Rapportert: «834 m · 13 min å gå»
  // øverst, «45 min» midt på og «gå senest 19:50 · 45 min igjen» under,
  // spredt over en halv skjerm og med minuttene to ganger. Når nedtellingen
  // vises, står retning og avstand i den, rett under «gå senest». Uten
  // nedtelling (avgått, eller du går ikke) står de øverst som før.
  const heroVises = !departed && walkActive;
  // «812 m · 12 min å gå» er gangen til stoppet på ruta. Går kjøretøyet fra et
  // annet stopp, står gangen VIDERE rett under (v1.218.17) — ikke bare inne i
  // den foldede reiseplanen, der proben fant den.
  // Står reiseplanen åpen, sier første rad i reiseløpet det samme (v1.218.815): ikke to ganger.
  const reiseplanÅpen = isTransfer && _foldÅpen;
  const gåVidere = gåTilTekst(c) && !reiseplanÅpen ? '<div class="jd-gaa sel-gaa">+ ' + esc(gåTilTekst(c)) + '</div>' : '';
  document.getElementById('s-content').innerHTML = ''
    + (heroVises ? '' : _retningHtml(dir, rekk) + gåVidere)
    + '<div class="train-chip">'
    + chipBadges
    // RETNINGEN, som på skiltet (v1.218.35). Målet ditt står i sammendraget.
    + '<span class="tc-dest">' + esc(c._retning || dest) + '</span>'
    // Sporet står under avgangstiden, ikke her: hvert spor ett sted, ved
    // stoppet det gjelder (avgår- og ankommer-cellen nedenfor).
    + (delayed ? '<span class="tc-meta"><span style="color:#fcd34d">forsinket</span></span>' : '')
    + '</div>'
    + '<div id="s-live-status"></div>'
    // «Mortensrud → Jernbanetorget» er foldet inn i sammendraget (v1.218.35).
    + sammendragHtml({
      fra: visStopp(cleanName(c._gåTil ? c._gåTil.navn : c._fra ? c._fra.name : dir.from)), spor: plattformTekst(quay, depMode(c)),
      avg: depTs, rute: c.aimedDepartureTime ? new Date(c.aimedDepartureTime).getTime() : NaN, sanntid: !!c.realtime,
      til: målNavn(dir.to) ? visStopp(cleanName(dir.to)) : MÅL_ORD, ank: arrT ? new Date(arrT).getTime() : NaN, min: tmin,
      // Stedet og tiden hører sammen (v1.218.820): linjas eget stopp og egen tid, og målet etter gåturen som egen rad.
      rader: ankomstRader({
        påLinja: arr ? { navn: målNavn(dir.to) ? visStopp(cleanName(dir.to)) : MÅL_ORD, spor: plattformTekst(c._arrQuay, depMode(c)), ms: new Date(arr.expectedArrivalTime || arr.aimedArrivalTime).getTime() } : null,
        alight: c._alightName && c._alightArrival ? { navn: visStopp(cleanName(c._alightName)), spor: plattformTekst(c._arrQuay, depMode(c)), ms: new Date(c._alightArrival).getTime() } : null,
        finalMs: arrT ? new Date(arrT).getTime() : NaN, gåMin: c._alightWalkMins, målNavn: målNavn(dir.to) ? visStopp(cleanName(dir.to)) : MÅL_ORD, min: tmin,
      }),
      ankSpor: målNavn(dir.to) ? plattformTekst(c._arrQuay, depMode(c)) : '',   // sporet hører til stoppet du går av på, ikke til «målet ditt» (v1.218.818)
      belegg: c._belegg ? belegg({ status: c._belegg }) : null,
    })
    // Rett under avgang/ankomst — der svaret hører hjemme (v1.218.181).
    + _hvorAvHtml(c, dir)
    + _vedMålSeksjonHtml(c, dir, arrT)
    + '<div class="sel-weather" id="sel-weather-content">' + _selWeatherHtml(arrT) + '</div>'
    + (departed
      ? '<div class="departed-banner">avgikk ' + clk(depTs) + ' · reisen er i gang</div>'
      : walkActive
        ? '<div class="leaveby-hero' + (focus ? ' is-focus' : '') + '" aria-live="polite">'
          + '<div class="leaveby-label">' + heroLbl + '</div>'
          + '<div class="leaveby-time ' + ltCls + '">' + heroNum
          + '<span class="lt-unit">' + heroUnit + '</span></div>'
          + (rekk ? '<div class="leaveby-sub sel-rekk">' + (e => e ? endretMerkeHtml(e, rekk, (c.serviceJourney && c.serviceJourney.id || '') + '|' + e.navn, clk) : '')(endretFraRekk(rekk, now)) + '</div>' : '')
          + '<div class="leaveby-sub soft">' + _subLine(rcls, mtl, leaveByTs, depTs, now) + '</div>'
          + _retningHtml(dir, rekk) + gåVidere
          + '</div>'
        : '')
    // Folded once it is time to go. The itinerary is what you read while
    // DECIDING; the countdown is what you read while walking, and on a phone
    // held at arm's length the two cannot both be first. <details> rather
    // than a toggle of our own: it opens on tap, it is reachable by keyboard,
    // and a screen reader announces it — none of which we would get for free.
    // ÉN LINJE: avgår/ankommer står nå i sammendraget, så rutenettet er
    // alltid foldet (v1.218.35) — ikke sagt to ganger, og ikke slettet.
    // ALLTID FOLDET (v1.218.816), også ved flere etapper: linja på folden er sammendraget, og «stramt» / «rekker du ikke» står der, aldri bak folden.
    + '<details class="itin-fold"' + (_foldÅpen ? ' open' : '') + '><summary>reiseplan · '
    + (planSammendrag && planSammendrag.tekst
      ? '<span class="itin-sum' + (planSammendrag.dom === 'rekker du ikke' ? ' rl-miss' : planSammendrag.dom ? ' rl-stramt' : '') + '">' + esc(planSammendrag.tekst) + '</span>'
      : esc(dest))
    + '</summary>'
    + journeyDetail + flyAvDetaljHtml(c._flyAv) + '</details>';   // FLYPLASS (v1.218.566): stoppet nærmest flyplassen, når reisen åpnes fra flyplass-chipen

  // Rebuild CTAs
  const existingCtas = document.getElementById('s-ctas');
  if (existingCtas) existingCtas.remove();
  const ctaDiv = document.createElement('div');
  ctaDiv.id = 's-ctas';

  // ── Forrige · reis · neste ────────────────────────────────────────────
  //
  // Asked for: «bruker burde kunne hoppe tilbake til forrige avgang eller
  // fremover til neste avgang», with «reis» at a third of its width and the
  // two steps on either side. Until now the only way was: back, find the row
  // again, tap it.
  //
  // The rows come from the board itself (boardRows), so a step lands on
  // exactly the row above or below the one you tapped — same mode filter, same
  // line filter, same order. The «neste» row this replaces read the raw
  // state.deps and could point at a departure the reader had filtered away.
  const rows = boardRows();
  const stepRow = document.createElement('div');
  stepRow.className = 'cta-row';

  const stepBtn = (dir, label) => {
    const b = document.createElement('button');
    // Kom du fra Auto-tavle/Reisekort, er «lista» den du trykket i (state.steg, v1.218.821); ellers Rute-tavla.
    const st = state.steg, sm = st ? stegMål(st.liste, st.i, dir) : null;
    const target = st ? (sm && sm.rad) : stepDep(rows, c, dir);
    const tMs = st ? (sm ? sm.rad.ms : NaN) : (target ? new Date(target.expectedDepartureTime).getTime() : NaN);
    b.className = 'cta-btn secondary cta-step';
    // The time, not just an arrow: you can see what you are stepping to and
    // whether it is worth it. At the end of the list the arrow stands alone —
    // an empty button would be impossible to read.
    b.textContent = target
      ? (dir < 0 ? '← ' + clk(tMs) : clk(tMs) + ' →')
      : (dir < 0 ? '←' : '→');
    b.disabled = !target;
    b.setAttribute('aria-label', target
      ? (dir < 0 ? 'Forrige avgang, ' : 'Neste avgang, ') + clk(tMs)
      : (dir < 0 ? 'Ingen tidligere avgang' : 'Ingen senere avgang'));
    if (target) b.onclick = () => (st ? st.åpne(sm.j) : window.tap(target));
    return b;
  };

  stepRow.appendChild(stepBtn(-1));

  const primaryBtn = document.createElement('button');
  primaryBtn.className = 'cta-btn cta-step';
  if (departed) {
    primaryBtn.textContent = 'andre avganger';
    primaryBtn.onclick = () => {
      stopSelRefresh();
      state.sel = null;
      show('v-board');
      startBoard();
    };
  } else {
    primaryBtn.textContent = 'reis →';
    primaryBtn.disabled = depTs < now - 120000;
    primaryBtn.onclick = () => window.doBoard && window.doBoard();
  }
  stepRow.appendChild(primaryBtn);
  // Both ways stay reachable even after the departure has gone: having just
  // missed one is exactly when the next one matters.
  stepRow.appendChild(stepBtn(1));
  ctaDiv.appendChild(stepRow);

  // «LAGRE ▾» (v1.218.816): de fire lagre-handlingene i én fold under REIS. Knappene og kodestiene er uendret; bare stedet de legges er nytt.
  const lagreDel = document.createElement('details');
  lagreDel.className = 'cta-lagre';
  lagreDel.open = _lagreÅpen;
  const lagreTittel = document.createElement('summary');
  lagreDel.appendChild(lagreTittel);
  if (!departed) {
    const starBtn = document.createElement('button');
    const hhmm = clk(depTs);
    const isSaved = loadFavs().some(f =>
      f.type === 'timed' && f.from === dir.from && f.to === dir.to
      && f.line === lc && f.departureHHMM === hhmm);
    starBtn.className = 'cta-btn secondary';
    starBtn.textContent = isSaved ? '★ lagret' : '☆ lagre avgang';
    starBtn.onclick = () => {
      const favs = loadFavs();
      const existing = favs.find(f =>
        f.type === 'timed' && f.from === dir.from && f.to === dir.to
        && f.line === lc && f.departureHHMM === hhmm);
      if (existing) removeFav(existing.id);
      else addTimedFav(c, dir);
      renderSelected();
    };
    lagreDel.appendChild(starBtn);

    const planBtn = document.createElement('button');
    const alreadyInPlan = isLegInPlan(c.expectedDepartureTime, c.serviceJourney && c.serviceJourney.id);
    // Lagret før hele reisen fulgte med? Fyll inn nå (v1.218.161).
    if (alreadyInPlan && oppgraderPlanEtappe(c)) updatePlanCtx();
    planBtn.className = 'cta-btn secondary';
    planBtn.textContent = alreadyInPlan ? '📋 i reiseplan' : '📋 legg til i reiseplan';
    // ETAPPE ELLER EGEN REISE (v1.218.169). «+ legg til neste etappe» i planen
    // sier hvilken reise; ellers spør vi bare når avgangen fortsetter der en
    // reise endte.
    const bedt = state.planReise && reiser(loadPlanKonkret()).find(r => r.id === state.planReise);
    const kandidat = !alreadyInPlan && !bedt ? kandidatReise(loadPlanKonkret(), c, dir) : null;
    if (kandidat) {
      const til = placeName(kandidat.legs[kandidat.legs.length - 1].to);
      const etappeBtn = document.createElement('button');
      etappeBtn.className = 'cta-btn secondary';
      etappeBtn.textContent = '➕ neste etappe i reisen til ' + til;
      etappeBtn.onclick = () => { const leg = addLegToPlan(c, dir, kandidat.id); updatePlanCtx(); renderSelected(); if (leg && canOfferCalendar()) shareLegCalendar(leg); };
      lagreDel.appendChild(etappeBtn);
      planBtn.textContent = '📋 egen reise';
    }
    if (!alreadyInPlan) {
      planBtn.onclick = () => {
        const leg = addLegToPlan(c, dir, bedt ? bedt.id : undefined);
        state.planReise = null;
        updatePlanCtx();
        renderSelected();
        // THE SHEET OPENS HERE, while the tap is still fresh. `addLegToPlan`
        // and `renderSelected` are both synchronous — they write localStorage
        // and rebuild the DOM — so transient user activation survives them and
        // the browser still lets `navigator.share` open. An await in front of
        // this line would spend the activation and the sheet would be refused.
        //
        // Bare der telefonen selv kan ta imot fila: på et skrivebord ville
        // dette lagt en fil i Nedlastinger hver gang en etappe legges til.
        // Bjella på plankortet tilbyr den uansett, for der har leseren spurt.
        if (leg && canOfferCalendar()) shareLegCalendar(leg);
      };
    } else {
      planBtn.style.opacity = '.6';
      planBtn.disabled = true;
    }
    lagreDel.appendChild(planBtn);
    // TA VARE PÅ UTEN DATO (v1.218.504): reisen som generisk i Dine reiser — ingen tid, ingen kalender, ingen plan-strip; aktualiseres senere.
    // Ikke når avgangen legges som etappe i en reise (`bedt`/`kandidat`): da hører den til den reisen.
    if (!bedt && !kandidat) {
      const malBtn = document.createElement('button'), iMaler = erIMaler(c.expectedDepartureTime, c.serviceJourney && c.serviceJourney.id);
      malBtn.className = 'cta-btn secondary sel-mal-btn';
      malBtn.textContent = iMaler ? '⭐ i Dine reiser' : '⭐ ta vare på som generisk reise';
      malBtn.title = 'Ligger i Dine reiser uten tid — aktualiser den når du skal reise, eller sett den på ukedager.';
      if (iMaler) { malBtn.disabled = true; malBtn.style.opacity = '.6'; }
      else malBtn.onclick = () => {
        const leg = addLegToPlan(c, dir, undefined, { generisk: true });
        malBtn.textContent = '⭐ i Dine reiser'; malBtn.disabled = true; malBtn.style.opacity = '.6';
        if (!leg) malBtn.title = 'Ligger allerede i Dine reiser.';
      };
      lagreDel.appendChild(malBtn);
    }
  }

  // Tittelen sier hva som allerede er lagret, så en lukket fold ikke skjuler status.
  const _lagret = [...lagreDel.querySelectorAll('button')].map(b => b.textContent).filter(t => /^(★|📋 i |⭐ i )/.test(t));
  lagreTittel.textContent = _lagret.length ? _lagret.join(' · ') : 'Lagre';
  if (lagreDel.querySelector('button')) ctaDiv.appendChild(lagreDel);

  // Før meldingene (v1.218.35): forrige · REIS · neste rett under kartet.
  const _vs = document.getElementById('v-selected');
  const _al = document.getElementById('s-alerts');
  // Kortformen (v1.218.412): innholdet bor i kortets rullefelt, ikke direkte i skjermen — knappene hører dit også.
  const _vert = (_vs.classList.contains('reisekort') && document.getElementById('rk-innhold')) || _vs;
  if (_al && _al.parentNode === _vert) _vert.insertBefore(ctaDiv, _al); else _vert.appendChild(ctaDiv);
  _renderSelMap(state.sel, dir.from, dir.to, now);
  _tegnOppKart();   // opplevelsene ved målet på kartet (v1.218.684)
}

/**
 * Is this a departure a tap could have opened?
 *
 * A cancelled row loses its onclick on the board (board.js), so it is not
 * something you can navigate to there — and the step buttons must not be able
 * to land on anything a tap on the list could not.
 */
function _navigable(c) {
  // `erInnstilt`, der denne unionen ble skrevet ned første gang. Nå er det
  // den alle skjermer leser, ikke bare denne.
  return !!c && !erInnstilt(c);
}

/**
 * How a departure is recognised between two renders.
 *
 * `serviceJourney.id` first: it is stable across fetches and is already what
 * the detail screen locks onto (state.lockedJourneyId). NOT `_depKey`, which
 * embeds expectedDepartureTime and therefore moves the moment realtime does.
 *
 * The departure time is only a fallback, for the case the dedupe already
 * guards against — an answer with no service journey id.
 */
function _sameDep(a, b) {
  if (!a || !b) return false;
  // THROUGH normJid. The realtime stop board hands back a lowercase codespace
  // («rut:ServiceJourney:…») where the trip planner uses the NeTEx one
  // («RUT:…»), and stopBoardExtras (board.js:178) stores the RAW id on the
  // row — normJid is applied only to the dedupe set beside it. So the two
  // spellings of one departure really do reach this comparison, and it
  // answered no: both step buttons went dead on a row that came from the
  // other source.
  const ai = normJid((a.serviceJourney && a.serviceJourney.id) || '');
  const bi = normJid((b.serviceJourney && b.serviceJourney.id) || '');
  if (ai && bi) return ai === bi;
  return !!a.expectedDepartureTime && a.expectedDepartureTime === b.expectedDepartureTime;
}

/**
 * One step back or forward through the list the reader actually saw.
 *
 * Pure and exported, because «what is the next departure» had TWO answers on
 * this screen already and these buttons would have been the third. The board's
 * rows are now handed in; nothing here re-sorts, re-dedupes or re-filters.
 * Stepping forward lands on exactly the row under the one you tapped.
 *
 * Departures that have already gone are reachable going back — chosen: the
 * board keeps them, dimmed, and one that left two minutes ago may be delayed
 * and still at the platform, which is precisely when you want to look.
 *
 * Not finding `current` at all — you arrived from the saved plan, which builds
 * a synthetic departure — returns null both ways and the buttons are disabled.
 * The failure mode is today's screen, not a button that opens something you
 * never came from.
 *
 * @param {object[]} rows  the board's rows, in display order
 * @param {object} current the departure on screen
 * @param {number} dir     -1 back, +1 forward
 */
export function stepDep(rows, current, dir) {
  const list = rows || [];
  const at = list.findIndex(r => _sameDep(r, current));
  if (at < 0) return null;
  const step = dir < 0 ? -1 : 1;
  for (let i = at + step; i >= 0 && i < list.length; i += step) {
    if (_navigable(list[i])) return list[i];
  }
  return null;
}

/* renderSelDeps is gone.
   It was a one-way «neste» row at the foot of this screen, and it answered
   the same question the step buttons now answer — from a DIFFERENT list. It
   read `state.deps`, the raw answer, and re-sorted and re-deduped it by its
   own rule (one per departure minute, and a ninety-second gap). Measured:
   with buses switched off it pointed at a bus, and when the next departure
   was under ninety seconds away it showed nothing at all while the board had
   a row. Two «next»es that can disagree are worse than either alone.

   What is lost, and it is worth saying: the row carried a line badge, so you
   could see which line was next. A time on a third of a button cannot. The
   next row may well be another line. */

export function startSelRefresh() {
  if (intervals.sel) clearInterval(intervals.sel);
  _fetchSel();
  intervals.sel = setInterval(_fetchSel, config.selRefreshMs);
}

export function stopSelRefresh() {
  _lukkUnderKort();   // underkortet hører til avgangen som vises (v1.218.682)
  _gangAvslutt();   // navigasjonen slutter når du forlater avgangen (v1.218.827)
  if (intervals.sel) { clearInterval(intervals.sel); intervals.sel = null; }
  _selWeather = null;
  _foldÅpen = false;
  _lagreÅpen = false;
  _reserveÅpen.clear();
}

function _fetchSel() {
  const jid = state.lockedJourneyId
    || (state.sel && state.sel.serviceJourney && state.sel.serviceJourney.id);
  if (!jid) return;
  fetchJourneyMeta(jid)
    .then(meta => {
      if (!meta || !state.sel) return;
      // Drop stale responses: the user may have selected a different departure
      // while this fetch was in flight
      const curJid = state.lockedJourneyId
        || (state.sel.serviceJourney && state.sel.serviceJourney.id);
      if (normJid(curJid) !== normJid(jid)) return;

      // The journey query returns the line's FULL run — calls[0] is the line's
      // origin terminal, not the user's boarding stop. All live values (departure
      // time, delay, platform) must come from the boarding stop's call.
      const dir = _selDir();
      const norm = s => (s || '').toLowerCase().replace(/\s+t$/i, '').trim();
      const fromN = norm(dir.from);
      const boarding = meta.calls.find(c => norm(c.name) === fromN) || null;
      if (boarding) {
        const dMs = boarding.aimed && boarding.expected
          ? new Date(boarding.expected).getTime() - new Date(boarding.aimed).getTime()
          : 0;
        meta.delayMins = Math.round(dMs / 60000);
        meta.quay = boarding.quay;
        meta.realtime = boarding.realtime;
      }
      state.lockedJourneyMeta = meta;
      // Advance the departure time so leaveby stays accurate
      if (boarding && boarding.realtime && boarding.expected) {
        state.sel.expectedDepartureTime = boarding.expected;
      }
      // Keep estimated calls in sync for the route map
      state.sel.serviceJourney.estimatedCalls = flettLiveKall(state.sel.serviceJourney.estimatedCalls, meta.calls);   // ider overlever (v1.218.680)
      _refreshSelDisplay();
      logMsg('sel live: ' + meta.calls.length + ' stopp'
        + (meta.cancelled ? ' · INNSTILT' : meta.delayMins >= 2 ? ' · +' + meta.delayMins + 'min' : ''), 'ok');
    })
    .catch(err => logMsg('sel ✗ ' + err.message, 'err'));
}

function _refreshSelDisplay() {
  const meta = state.lockedJourneyMeta;
  const c    = state.sel;
  if (!c || !meta) return;
  const dir  = _selDir();

  // ── Live status banner (cancellation / delay / platform change) ──
  const statusEl = document.getElementById('s-live-status');
  if (statusEl) {
    const origQuay = c._origQuay || null;
    let html = '';
    if (meta.cancelled) {
      html = '<div class="jny-status-bar jny-status-cancelled">Avgangen er innstilt</div>';
    } else {
      if (meta.delayMins >= 2) {
        html += '<div class="jny-status-bar jny-status-delay">+' + varighetTekst(meta.delayMins) + ' forsinkelse</div>';
      }
      if (meta.quay && origQuay && meta.quay !== origQuay) {
        html += '<div class="jny-status-bar jny-status-quay">Spor endret til ' + meta.quay + '</div>';
      }
    }
    statusEl.innerHTML = html;
  }

  // ── Disable boarding CTA when cancelled ──
  if (meta.cancelled) {
    const primaryBtn = document.querySelector('#s-ctas .cta-btn:first-child');
    if (primaryBtn && !primaryBtn.disabled) primaryBtn.disabled = true;
  }

  // ── Update leaveby countdown with corrected departure time ──
  if (!meta.cancelled) {
    const wk       = _selGang(dir);
    const { mtl, rcls } = _selRekke(c, dir, wk);
    const rekk     = c._rekkLengerNed;
    const depTs    = rekk ? rekk.ms : new Date(c.expectedDepartureTime).getTime();   // det nye stedet når avgangsstedet er endret (v1.218.491)
    const leaveByTs = rekk ? rekk.ms - rekk.gangMin * 60000 : påstigningTs(c) - wk.mins * 60000;
    const ltCls    = _ltCls(rcls);
    const now      = Date.now();
    const hero     = _hero(Math.floor((leaveByTs - now) / 1000), depTs, now, rcls);

    const lbEl = document.querySelector('.leaveby-time');
    if (lbEl) {
      lbEl.className = 'leaveby-time ' + ltCls;
      // Through _hero, not `clk(leaveByTs)`. This line used to replace the
      // countdown with a bare clock face the moment metadata arrived.
      lbEl.innerHTML = esc(String(hero.num))
        + '<span class="lt-unit">' + esc(hero.unit) + '</span>';
    }
    const lbSubEl = document.querySelector('.leaveby-sub');
    if (lbSubEl) {
      lbSubEl.innerHTML = _subLine(rcls, mtl, leaveByTs, depTs, now);
    }
  }
}

// Expose for nav bridges
window._renderSelected = renderSelected;
window._destroySelMap  = destroySelMap;
window._invalidateSelMap = () => { try { if (_selMap) _selMap.invalidateSize(); } catch { /* */ } };
