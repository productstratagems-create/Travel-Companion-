/**
 * REISE: ADAPTEREN mot resten av appen. DETTE ER DEN ENESTE FILA I src/views/reise/ SOM RØRER `state` OG DE EKSISTERENDE MOTORENE (geo, api/*, journey).
 * Resten av visningen får rene data (`lesFakta`) og kaller bare de få, navngitte skrivefunksjonene her (velg/start/avslutt). Ingen egen GPS-watcher, ingen egen reisemotor:
 *   posisjon      posNå() + posState() + posGrå()   (geo.js / position.js, én watcher)
 *   avganger      fetchNearbyStops + hentStoppAvganger → groupDirections (auto.js, ren funksjon; auto.js er allerede lastet av appen)
 *   mot sentrum / hjemover   reiseoppgaver.motSentrum/hjemover (ren)
 *   rekker du den / gangtid  walkMinsTo (geo.js), canCatch via situasjon.rekker
 *   reise         doBoard({c, dir, skjerm:'v-reise'}) (journey.js) → state.jny; clearJny() avslutter
 *   fase          reiseFase (reisefase.js, delt med Underveis)
 *   sanntid       liveness() på state.lockedJourneyMeta.fetchedAt
 * IKKE integrert (dokumentert i docs/reise/arkitektur.md): ombord()-signalet (krever kandidatbygging som bor i auto.js) → `ombord` er alltid null = «etter rutetid»;
 * reisesøk med bytte fra Reise (bruk Auto-reise); alternative avganger underveis.
 */
import { rekker } from './situasjon.js';
import { tilbudPerModus } from './tilbud.js';
import { state } from '../../state.js';
import { posNå, walkMinsTo, haver, loadAutoSort, saveAutoSort, loadForetrukketModus, saveForetrukketModus, loadWalkBuffer } from '../../geo.js';
import { posState, posGrå } from '../../position.js';
import { liveness } from '../../api/liveness.js';
import { fetchNearbyStops, fetchStoppLinjer, stoppInfo, retningsViktig } from '../../api/stops.js';
import { hentStoppAvganger, fetchArrBoard, fetchTripFraPos, geocodeDest } from '../../api/entur.js';
import { reiseRader, kombiRader, KOMBI_SLAKK_MIN } from '../../reiseTil.js';
import { sentrumFor, senterFor } from '../../api/centre.js';
import { reserveFor } from '../../api/reserveSenter.js';
import { vaneMål } from '../auto.js';
import { stoppFram, stoppEtterId, nesteStopp, reiseMeta } from '../../api/ombord.js';
import { hent as hentOmbord, avvis as avvisOmbord } from '../../ombordTilstand.js';
import { predictDest } from '../../api/smart.js';
import { joinJourney, settAvstigning, velgMålIdx, saveJny } from '../../journey.js';
import { overganger, arrBoardSpørsmål, ARR_BOARD_ASK } from '../../overganger.js';
import { turForm } from '../../ui/turForm.js';
import { callPlace } from '../../api/place.js';
import { sikreGang, gangRuteTil } from '../../api/gangTilStopp.js';
import { rangerStopp } from '../../besteStopp.js';
import { stopShortcuts, groupDirections, rankStops, pickStop, stopBand, knutepunkt, filtrerRetninger, utenSkjulteLinjerRetninger, filterModus, linjeNøkkel, knappLinjer, AT_RETNINGER, AT_RETNING_TEKST, AT_RETNING_KEY, lagretRetning, noterValg, lesLogg, MODI_NAVN, SKJULT_NØKKEL, LINJE_SKJULT_NØKKEL, destinations, grunnUtenVane, localCodespace, sortDirs, sortEndLabels, sorterKnappTekst, listeOverskrift } from '../auto.js';
import { storage } from '../../storage.js';
import { loadFreq, depUses } from '../../api/usage.js';
import { lesOptimalisering } from '../../anbefalingValg.js';
import { sikreStedsinfo, radRekkevidde } from '../../stedsinfo.js';
import { tellRekkevidde, passerRekkevidde } from '../../rekkevidde.js';
import { endestopp } from '../../stedsinfo.js';
import { fastFørst } from '../../fasteStopp.js';
import { lesSagt } from '../../profil.js';
import { loadSmartHist } from '../../api/smart.js';
import { reisetidMin, reisetidTekst } from '../../ui/reisetid.js';
import { radAnkomst, } from '../../ui/stoppVelger.js';
import { utenSkjulteReiser } from '../../kartfilter.js';
import { motSentrum, hjemover, gårMotSentrum, retningDom, hjemoverDom, flyDom } from '../../reiseoppgaver.js';
import { nærmesteFlyplass, flyTekst, flyMål } from '../../api/flyplasser.js';
import { filtrerRetning, retningsvalg } from '../../retningsvalg.js';
import { lærtRekkefølge } from '../../retningsminne.js';
import { hjemStopp } from '../../hjemover.js';
import { _journeyProgress } from '../journeyStrip.js';
import { reiseFase, faseFraLegs } from '../../reisefase.js';
import { renderReiseStrip } from '../journeyStrip.js';
import { decodePolyline } from '../../ui/polyline.js';
import { doBoard, clearJny } from '../../journey.js';
import { hvorErDu } from '../../geo.js';
import { retningTekst } from '../../stoppFakta.js';  // ett navn for «hvor du er» (v1.218.428)

export const OPPFRISK_MS = 60_000;    // avganger hentes høyst hvert minutt …
export const FLYTT_M = 150;           // … eller når du har flyttet deg så langt (ikke per fiks)

// ── posisjon og sanntid ──────────────────────────────────────────────────────
export function lesPosisjon(nå) {
  const ps = posState(posNå(nå));
  return { kind: ps.kind, label: ps.label, usable: !!ps.usable, grå: posGrå(ps), acc: ps.acc };
}
export function lesSanntid(nå) {
  if (!state.jny) return null;
  const m = state.lockedJourneyMeta;
  return liveness({ fetchedAt: m && m.fetchedAt, now: nå, online: typeof navigator === 'undefined' || navigator.onLine !== false, failures: 0 }).kind;
}

// ── RO FOR GANGTIDEN ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Gangtiden regnes fra posisjonen og kan flippe et minutt av GPS-støy, og da hopper «gå om 4 / 5 min» og lista bygges på nytt. Den oppdateres derfor først når den har endret seg
// med minst GANG_SLAKK_MIN minutter, eller du har flyttet deg minst GANG_FLYTT_M meter siden forrige oppdatering. Ellers står forrige verdi.
export const GANG_SLAKK_MIN = 2;
export const GANG_FLYTT_M = 40;
const _gang = new Map();
export function _nullstillGang() { _gang.clear(); }
export function stabilGang(nøkkel, g, pos) {
  if (!g || !Number.isFinite(g.mins)) { _gang.delete(nøkkel); return g || null; }
  const f = _gang.get(nøkkel), flyttet = f && pos && f.pos ? haver(pos.lat, pos.lon, f.pos.lat, f.pos.lon) >= GANG_FLYTT_M : false;
  if (!f || flyttet || Math.abs(g.mins - f.g.mins) >= GANG_SLAKK_MIN || g.src !== f.g.src) { _gang.set(nøkkel, { g, pos: pos ? { lat: pos.lat, lon: pos.lon } : null }); return g; }
  return f.g;
}

// ── DISCOVER: avganger nær deg ───────────────────────────────────────────────
const D = { status: 'ingen-posisjon', stopp: [], hentet: 0, fra: null, ventende: false, valgt: null, ingenStopp: false };
export function _discoverTilstand() { return D; }
export function _nullstillDiscover() { D.status = 'ingen-posisjon'; D.stopp = []; D.hentet = 0; D.fra = null; D.ventende = false; D.valgt = null; D.ingenStopp = false; }

const farge = c => (c ? (String(c).startsWith('#') ? c : '#' + c) : null);
export function tilRad(r, stoppId) {
  const l = r.lines && r.lines[0];
  return { id: stoppId + '|' + r.frontText + '|' + ((l && (l.id || l.code)) || ''), linje: { code: l && l.code, bg: l && farge(l.colour), fg: l && l.tekst, mode: l && l.mode, modus: filterModus(l && l.mode) }, mot: r.frontText, nesteMs: r.nextMs, flereMs: (r.alleTider || r.times || []).slice(), call: r.call, raw: r, innstilt: !!r.alleInnstilt };
}

/**
 * «BESTE STOPP HERFRA» med samme logikk som Auto-tavle og Auto-reise (src/views/auto.js `_stops()`): rankStops (avstandsbånd, hvilken vei du går, hvor ofte du har brukt stoppet,
 * viktighet) → fastFørst (dine faste stopp) → pickStop (stabilt valg: en utfordrer innen PICK_MARGIN_M bytter ikke ut stoppet du har, så navnet ikke blafrer) → knutepunkt
 * (naboene innen gangavstand med nytt transportmiddel, høyst tre). Ren: alt som leses fra lagring og tilstand sendes inn.
 * @returns { rangert, valgt, endret, hub } der hub = [hovedstopp, ...naboer] (avgangene hentes derfra; hub[0] er utgangspunktet for alt annet)
 */
export function velgStopp({ liste, uses, trail, viktigAv, sagt, nå, forrige, retningTelling = null }) {
  const l = (liste || []).filter(s => s && s.id && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (!l.length) return { rangert: [], valgt: null, endret: false, hub: [] };
  const rangert = rangerStopp({ liste: l, uses, trail, viktigAv, sagt, nå, retningTelling }), { stop, changed } = pickStop(rangert, forrige, false, s => stopBand(s, uses, trail));
  return { rangert, valgt: stop, endret: changed, hub: stop ? knutepunkt(stop, rangert) : [] };
}
/** Kilden Auto bruker: nærmeste stopp fra geo.js (sortert på avstand, med transportmidler), ellers det ene nærmeste. */
export function stoppListe(s = state) { return s.nearestStations && s.nearestStations.length ? s.nearestStations : (s.nearestStation ? [s.nearestStation] : []); }
/** Reserve når geo.js ikke har funnet stopp ennå: geokoderen (samme form som state.nearestStations). */
async function reserveListe(her) {
  const alle = await fetchNearbyStops(her.lat, her.lon), sett = new Map();
  for (const s of alle || []) { const id = String(s.id || '').split('|')[0]; if (!id) continue; const e = sett.get(id); if (e) { for (const m of s.mode ? [s.mode] : []) if (!e.modes.includes(m)) e.modes.push(m); } else sett.set(id, { id, name: s.name, lat: s.lat, lon: s.lon, distM: s.dist, modes: s.mode ? [s.mode] : [] }); }
  return [...sett.values()].sort((a, b) => (a.distM ?? Infinity) - (b.distM ?? Infinity));
}

/** Hent avganger ved de nærmeste stoppene. Ett kall om gangen, høyst hvert OPPFRISK_MS eller ved FLYTT_M flytting; aldri per posisjonsfiks. */
export async function oppdaterDiscover(nå, { tving = false } = {}) {
  const her = hvorErDu().gps;
  if (!her) { if (!D.stopp.length) D.status = 'ingen-posisjon'; return D; }
  if (D.ventende) return D;
  const gammel = !D.hentet || nå - D.hentet >= OPPFRISK_MS, flyttet = !!D.fra && haver(her.lat, her.lon, D.fra.lat, D.fra.lon) >= FLYTT_M;
  if (!tving && !gammel && !flyttet) return D;
  D.ventende = true; if (!D.stopp.length) D.status = 'laster';
  try {
    let liste = stoppListe().map(s => ({ ...s, id: String(s.id || '').split('|')[0] }));
    if (!liste.length) liste = await reserveListe(her);
    // Viktighet (transportmidler, linjer) for de nærmeste stoppene, som Auto: ett kall, husket per stopp.
    try { await fetchStoppLinjer(liste.slice(0, 8).map(s => s.id)); } catch { /* uten viktighet avgjør avstanden */ }
    const v = velgStopp({ liste, uses: depUses(), trail: state.posTrail, viktigAv: retningsViktig(s => stoppInfo(s.id), null), sagt: lesSagt(), nå, forrige: D.valgt });
    D.ingenStopp = !v.valgt; if (v.valgt) D.valgt = v.valgt;
    const stopp = v.hub.map(s => ({ id: s.id, navn: s.name, lat: s.lat, lon: s.lon, dist: s.distM }));
    const ut = await Promise.all(stopp.map(async s => {
      const sp = await hentStoppAvganger(s.id, 25).catch(() => null), rader = sp && Array.isArray(sp.estimatedCalls) ? groupDirections(sp.estimatedCalls, nå) : [];
      return { ...s, navn: (sp && sp.name) || s.navn, raw: rader, rader: rader.map(r => tilRad(r, s.id)) };
    }));
    D.stopp = ut; D.hentet = nå; D.fra = { lat: her.lat, lon: her.lon }; D.status = ut.some(s => s.rader.length) ? 'ok' : 'tom';   // stopp[0] er «beste stopp herfra»
  } catch { if (!D.stopp.length) D.status = 'feil'; }
  finally { D.ventende = false; }
  return D;
}

// ── REISER MED BYTTE (v1.218.488, steg 2): søk fra deg til målet valgt retning peker på; vises som egne rader under avgangene ──
const B = { nøkkel: null, t: 0, tps: null, mål: null, rader: [] };
export const BYTTE_GYLDIG_MS = 3 * 60_000;
export function _byttetilstand() { return B; }
export function _nullstillBytter() { B.nøkkel = null; B.t = 0; B.tps = null; B.mål = null; B.rader = []; }
/** Målet retningsvalget peker på: «mot» = sentrum, «hjem» = første hjemover-stopp, «alle» = det du oftest reiser til. Andre valg: ingen bytte-søk. Ren bortsett fra lagrede lister. */
export function byttemål(retning, her, fraStoppId = null) {
  if (retning === 'mot') { const c = senterFor(her, reserveFor(her)); return c ? { lat: c.lat, lon: c.lon, name: 'sentrum' } : null; }
  if (retning === 'hjem') { const h = hjemStopp().find(x => x && x.id && x.id !== fraStoppId); return h ? { id: h.id, name: h.name } : null; }
  if (retning === 'fly') return flyMål(nærmesteFlyplass(her));   // FLYPLASS (v1.218.561)
  if (retning === 'alle' || !retning) return vaneMål();
  return null;
}
/** Når første kollektivetappe går (ms), eller null. Ren. */
export function avgangAv(tp) {
  const l = tp && (tp.legs || []).find(x => x && x.mode && x.mode !== 'foot');
  const t = l && (l.expectedStartTime || l.aimedStartTime);
  return t ? Date.parse(t) : null;
}
/** Reisene med bytte som rader i Reises form. Samme regler som Auto (`kombiRader`, slakk 10 min, høyst 3); ren. */
// Flyplass: listas ankomster gjelder andre steder; målestokk er bare direkte reiser til flyplassen (v1.218.569).
export const KOMBI_FLY_SLAKK_MIN = 90;
export function byttRader(tps, nå, { besteAnk = null, mål = null, retning = null } = {}) {
  return kombiRader(reiseRader(utenSkjulteReiser(tps), nå, null), { besteAnk: Number.isFinite(besteAnk) ? besteAnk : null, slakkMin: retning === 'fly' ? KOMBI_FLY_SLAKK_MIN : KOMBI_SLAKK_MIN })
    .filter(r => r.gåOm >= 0).sort((a, b) => a.gåOm - b.gåOm)
    .map((r, i) => ({ id: 'bytte:' + i, linjer: r.linjer.map(l => ({ kode: l.kode, farge: farge(l.farge), tekst: l.tekst, modus: l.modus })), bytter: r.bytter, via: r.via || null, gåOm: r.gåOm, avgangMs: avgangAv(r.tp), ankMs: r.ank, fra: r.fra || null, gangMin: r.gangMin,
      fakta: [...r.fakta.filter(f => f !== 'ingen bytte'), ...((retning === 'alle' || retning === 'fly') && mål && mål.name ? ['til ' + mål.name] : [])], tp: r.tp }));
}
/** Henter reisesøket for valgt retning (husket 3 min per stopp og retning). Aldri per posisjonsfiks. */
export async function oppdaterBytter(nå, retning = lesRetning()) {
  const her = hvorErDu().gps, v = D.valgt;
  if (!her || !v) return B;
  const mål = byttemål(retning, her, v.id), nøkkel = v.id + '|' + retning + '|' + (mål ? (mål.id || mål.name) : '-');
  if (!mål) { _nullstillBytter(); return B; }
  if (B.nøkkel === nøkkel && (B.tps === 'henter' || nå - B.t < BYTTE_GYLDIG_MS)) return B;
  B.nøkkel = nøkkel; B.t = nå; B.tps = 'henter'; B.mål = mål;
  try { const tps = await fetchTripFraPos({ lat: her.lat, lon: her.lon }, mål.id ? mål.id : { lat: mål.lat, lon: mål.lon }, nå, retning === 'fly' ? 10 : 6); if (B.nøkkel === nøkkel) { B.tps = tps; B.t = Date.now(); } }
  catch { if (B.nøkkel === nøkkel) { B.tps = 'feil'; B.t = Date.now(); } }
  return B;
}

// ── SØK MED BYTTE (v1.218.489): «Søk etter reisemål» slår opp stedet og søker reiser dit (direkte og med bytte), ikke bare avganger herfra ──
const S = { q: '', mål: null, tps: null, t: 0, rader: [] };
export const SØK_MIN_TEGN = 3, SØK_MAKS = 4;
export function _nullstillSøkReiser() { S.q = ''; S.mål = null; S.tps = null; S.t = 0; S.rader = []; }
/** Reiser til søkestedet som rader: alle alternativene (uttrykkelig ønske), tidligst framme først, høyst SØK_MAKS. Ren. */
export function søkRader(tps, nå, mål) {
  return reiseRader(utenSkjulteReiser(tps), nå, null).filter(r => r.type === 'kollektiv' && r.gåOm >= 0).sort((a, b) => a.ank - b.ank).slice(0, SØK_MAKS)
    .map((r, i) => ({ id: 'søk:' + i, linjer: r.linjer.map(l => ({ kode: l.kode, farge: farge(l.farge), tekst: l.tekst, modus: l.modus })), bytter: r.bytter, via: r.via || null, gåOm: r.gåOm, avgangMs: avgangAv(r.tp), ankMs: r.ank, fra: r.fra || null, gangMin: r.gangMin,
      fakta: [...r.fakta.filter(f => f !== 'minst gange'), ...(mål && mål.name ? ['til ' + mål.name] : [])], tp: r.tp }));
}
/** Slår opp søketeksten og henter reisene dit. Siste spørring vinner (gamle svar ignoreres). Aldri uten posisjon eller under SØK_MIN_TEGN. */
export async function oppdaterSøkReiser(q, nå) {
  const tekst = String(q || '').trim(), her = hvorErDu().gps;
  if (tekst.length < SØK_MIN_TEGN || !her) { _nullstillSøkReiser(); return S; }
  if (S.q === tekst && (S.tps === 'henter' || nå - S.t < BYTTE_GYLDIG_MS)) return S;
  S.q = tekst; S.t = nå; S.tps = 'henter'; S.mål = null; S.rader = [];
  try {
    const steder = await geocodeDest(tekst);
    if (S.q !== tekst) return S;
    const sted = (steder || []).find(x => Number.isFinite(x.lat) && Number.isFinite(x.lon));
    if (!sted) { S.tps = 'ingen-sted'; return S; }
    S.mål = { id: sted.id || null, lat: sted.lat, lon: sted.lon, name: sted.label };
    const tps = await fetchTripFraPos({ lat: her.lat, lon: her.lon }, sted.id ? sted.id : { lat: sted.lat, lon: sted.lon }, nå, 6);
    if (S.q !== tekst) return S;
    S.tps = tps; S.t = Date.now(); S.rader = søkRader(tps, nå, S.mål);
  } catch { if (S.q === tekst) { S.tps = 'feil'; S.t = Date.now(); } }
  return S;
}
/** Til visningen: søkereisene for gjeldende tekst (ellers ingenting). */
export function søkReiseFakta(q, nå) {
  const tekst = String(q || '').trim();
  if (tekst.length < SØK_MIN_TEGN || S.q !== tekst) return { rader: [], status: null, mål: null };
  const rader = Array.isArray(S.tps) ? søkRader(S.tps, nå, S.mål) : [];
  S.rader = rader;
  return { rader, status: S.tps === 'henter' ? 'henter' : S.tps === 'feil' ? 'feil' : S.tps === 'ingen-sted' ? 'ingen-sted' : null, mål: S.mål };
}
export function _søkTilstand() { return S; }

/** Fakta for DISCOVER: radene med gangtid til hvert stopp, og snarveiene mot sentrum/hjemover fra eksisterende rene funksjoner. */
/** «Hvor langt»-valget filtrerer raden på dens rekkevidde; ingen valg = alle (også de uten kjent rekkevidde). Ren. */
export function filtrerRekkevidde(rader, valgt) { return valgt ? rader.filter(r => passerRekkevidde(r.rekkevidde, valgt)) : rader; }   // ukjent filtreres ikke bort (v1.218.514)
let _stedsVarsel = null;
/** Reise tegner på nytt når kommune/fylke for et endestopp kom (async, hentes én gang pr. stopp). */
export function settStedsinfoVarsel(fn) { _stedsVarsel = fn; }
export function discoverFakta(nå, valg = {}) {
  const stopp = D.stopp.map(s => {
    const g = stabilGang('stopp:' + s.id, walkMinsTo({ lat: s.lat, lon: s.lon }), hvorErDu().ll), rader = s.rader.filter(r => Number.isFinite(r.nesteMs) && r.nesteMs >= nå - 30000);
    return { id: s.id, navn: s.navn, lat: s.lat, lon: s.lon, gangM: Number.isFinite(s.dist) ? Math.round(s.dist) : null, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null, retning: retningTekst(hvorErDu().til({ lat: s.lat, lon: s.lon }), { fart: !!hvorErDu().iFart, ombord: !!state.jny }), rader, raw: s.raw };
  });
  const s0 = stopp[0], ktx = s0 ? { her: { lat: s0.lat, lon: s0.lon }, fraNavn: s0.navn, gang: s0.gangMin, nå, hjemListe: hjemStopp(), hjemSøk: null, reiser: null } : null;
  const ids = (fn) => { if (!s0) return []; const sett = new Set(fn(s0.raw || [], ktx).retninger.map(r => r.frontText + '|' + (r.lines && r.lines[0] && (r.lines[0].id || r.lines[0].code) || ''))); return s0.rader.filter(r => sett.has(r.mot + '|' + (r.raw.lines[0] && (r.raw.lines[0].id || r.raw.lines[0].code) || ''))); };
  let mot = [], hjem = [];
  try { mot = ids(motSentrum); hjem = ids(hjemover); } catch { /* snarveiene er et tillegg; feiler de, vises bare avgangene */ }
  // UTVALG (retningsknapper, kartfilter, sortering) og «dit du pleier nå»: samme regler som Auto-tavle/Auto-reise, valgene delt via lagring
  const hjemListe = valg.hjemListe || hjemStopp(), kf = valg.kartfilter || lesKartfilter(), retning = valg.retning || lesRetning(), desc = valg.desc !== undefined ? valg.desc : lesSortering();
  let utvalg = null, rader = null, pleier = [], rekkevidde = null;
  try {
    utvalg = byggUtvalg({ stopp, retning: valg.visHjem ? 'hjem' : retning, desc, skjulteModi: kf.modi, skjulteLinjer: kf.linjer, hjemListe, nå, lært: lærtRekkefølge(lesLogg(), nå) });
    const av = new Map(); stopp.forEach(s => s.rader.forEach(r => av.set(r.raw, { r, s }))); const vanlige = loadFreq('arr');
    rader = utvalg.rekkefølge.map(raw => av.get(raw)).filter(Boolean).map(({ r, s }) => {
      const am = radAnkomst(r.call, { name: s.navn, id: s.id }, vanlige, nå);
      return { ...r, avgangFra: s.navn, gangMin: s.gangMin ?? null, gangKilde: s.gangKilde || null, spor: (r.call && r.call.quay && r.call.quay.publicCode && r.call.quay.publicCode !== '?' && r.call.quay.publicCode) || null,
        gåOm: Number.isFinite(s.gangMin) ? Math.floor((r.nesteMs - s.gangMin * 60000 - nå) / 60000) : null, framme: am ? { navn: am.navn, ms: am.ms } : null };
    });
    if (s0) pleier = byggPleier({ stopp: s0, synlige: utvalg.ktxFor(s0).synlige, freq: vanlige, hist: loadSmartHist(), trail: state.posTrailLang && state.posTrailLang.length ? state.posTrailLang : state.posTrail, nå })
      .map(k => ({ ...k, radId: (av.get(k.raw) || {}).r ? av.get(k.raw).r.id : null }));
    // HVOR LANGT + MERKE PÅ RADEN (trinn 4): samme radRekkevidde som Auto-tavle. Tallene regnes FØR rekkevidde-valget filtrerer, så knappene ikke hopper (som i Auto).
    const her = s0 ? { lat: s0.lat, lon: s0.lon } : null;
    sikreStedsinfo(rader.map(r => (endestopp(r.call) || {}).id), her, () => { if (_stedsVarsel) _stedsVarsel(); });
    rader = rader.map(r => ({ ...r, ...radRekkevidde(r.call, her, r.mot) }));
    rekkevidde = { valgt: valg.rekkevidde || null, tall: tellRekkevidde(rader.map(r => r.rekkevidde)) };
    rader = filtrerRekkevidde(rader, valg.rekkevidde);
  } catch { utvalg = null; rader = null; pleier = []; /* utvalget er et tillegg: feiler det, vises avgangene som før */ }
  const bytter = Array.isArray(B.tps) ? byttRader(B.tps, nå, { besteAnk: (valg.retning || lesRetning()) === 'fly' ? null : Math.min(...(rader || []).map(r => r.framme && r.framme.ms).filter(Number.isFinite), Infinity), mål: B.mål, retning: valg.retning || lesRetning() }) : [], byttStatus = (B.rader = bytter, B.tps === 'henter' ? 'henter' : B.tps === 'feil' ? 'feil' : null);   // B.rader: akkurat de radene som vises, så trykk finner riktig reise
  const sr = søkReiseFakta(valg.søk, nå);
  return { søkReiser: sr.rader, søkStatus: sr.status, søkSted: sr.mål && sr.mål.name || null, bytter, byttStatus, status: D.status, rekkevidde, hentet: D.hentet || null, påNett: typeof navigator === 'undefined' || navigator.onLine !== false, foretrukket: loadForetrukketModus(), stopp, mot, hjem, utvalg: utvalg && { vis: utvalg.vis, aktiv: utvalg.aktiv, knapper: utvalg.knapper, merknad: utvalg.merknad, hjemMangler: utvalg.hjemMangler, sortering: utvalg.sortering }, rader, pleier, overskrift: listeOverskrift(pleier.length > 0), her: s0 ? { navn: s0.navn, gangMin: s0.gangMin } : null, ingenHoldeplass: !!D.ingenStopp };
}

// ── valgt avgang (Reise eier valget; state.sel røres ikke før start) ─────────
/** Bygg «valgt» av en rad: stoppene videre på turen og ankomst, fra avgangens egen stoppliste (ingen ny spørring). null uten grunnlag. */
/** «Ofte brukt» blant stoppene på turen (Autos `stopShortcuts`, samme vanehistorikk), uten påstigningsstoppet (indeks 0). Navn. Ren bortsett fra å lese historikken. */
function ofteNavn(stopp) { return stopShortcuts(stopp, loadFreq('arr')).filter(i => i > 0).map(i => stopp[i].name); }
/** BRUKEREN VELGER ANKOMSTSTOPP før start (som Autos «alle stopp»): gir valgt-objektet med nytt mål og ankomsttid. Ukjent stopp eller påstigningsstoppet → uendret. Ren. */
export function velgAnkomst(valgt, navn) {
  const i = valgt && Array.isArray(valgt.stopp) ? valgt.stopp.findIndex(s => s.navn === navn) : -1;
  if (i < 1) return valgt;
  return { ...valgt, tilNavn: navn, ankomstMs: Number.isFinite(valgt.stopp[i].ms) ? valgt.stopp[i].ms : null };
}
/** Etappens stopp til og med avstigningsstoppet. `legFraMeta` tar med stoppene helt til endestopp, så «N stopp igjen» talte til enden av linja, ikke til målet. Ren. */
export function stopTilMål(l) {
  const st = (l && l.stops) || [], navn = c => (callPlace(c) || {}).name, i = st.map(navn).lastIndexOf(l && l.toStation);
  return i > 0 ? st.slice(0, i + 1) : st;
}
export function byggValgt(rad, stopp, nå) {
  const sjc = rad && rad.call && rad.call.serviceJourney && rad.call.serviceJourney.estimatedCalls;
  if (!Array.isArray(sjc) || sjc.length < 2) return null;
  const navn = c => (callPlace(c) || {}).name || null, fraIdx = Math.max(0, sjc.findIndex(c => navn(c) === stopp.navn)), videre = sjc.slice(fraIdx);
  const siste = videre[videre.length - 1], tid = (c, ank) => { const p = callPlace(c) || {}, t = ank ? (p.arr || p.dep) : (p.dep || p.arr); const ms = t ? new Date(t).getTime() : NaN; return Number.isFinite(ms) ? ms : null; };
  const g = walkMinsTo({ lat: stopp.lat, lon: stopp.lon });
  return { rad: { id: rad.id, linje: rad.linje, mot: rad.mot }, call: rad.call, stoppId: stopp.id, fraNavn: stopp.navn, fraLL: { lat: stopp.lat, lon: stopp.lon }, tilNavn: navn(siste), avgangMs: rad.nesteMs, ankomstMs: tid(siste, true),
    gangM: Number.isFinite(stopp.gangM) ? stopp.gangM : null, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null, quay: (rad.call.quay && rad.call.quay.publicCode && rad.call.quay.publicCode !== '?' && rad.call.quay.publicCode) || null,
    stopp: videre.map(c => { const q = callPlace(c) || {}; return { navn: navn(c), ms: tid(c, true), lat: Number.isFinite(q.lat) ? q.lat : null, lon: Number.isFinite(q.lon) ? q.lon : null }; }), ofte: ofteNavn(videre.map(c => ({ name: navn(c) }))), alternativer: stopp.rader.filter(r => r.id !== rad.id), nå };
}

// ── felles aktiv avgang (trinn 2, v1.218.458) ────────────────────────────────
/** Turen en avgang tilhører (`serviceJourney.id`) — det ene navnet Auto/Rute (`state.sel`) og Reise (`valgt.call`) deler. null uten. Ren. */
export function turId(call) { return (call && call.serviceJourney && call.serviceJourney.id) || null; }
/** Avgangen brukeren alt har valgt i Auto/Rute (`state.sel`), som tur-id. Reise leser den; Reise skriver den ikke (state.sel røres ikke før start). */
export function autoValgtTur() { return turId(state.sel); }
/** Finn raden for en tur blant stoppene Reise viser og bygg `valgt` av den (samme byggValgt som et trykk). null hvis turen ikke er blant dem — da vises ingenting påstått. Ren. */
export function valgtFraTur(sjId, stopp, nå) {
  if (!sjId) return null;
  for (const s of stopp || []) { const rad = (s.rader || []).find(r => turId(r.call) === sjId); if (rad) return byggValgt(rad, s, nå); }
  return null;
}

// ── skrivefunksjoner: de eneste stedene Reise endrer delt tilstand ────────────
/** «Start reisen»: via eksisterende doBoard, men vi blir i Reise (skjerm) og Rutes rute røres ikke (dir gis direkte). */
export function startValgt(valgt) {
  if (!valgt || !valgt.call || !valgt.tilNavn) return false;
  doBoard({ c: valgt.call, dir: { from: valgt.fraNavn, to: valgt.tilNavn, key: 'reise', stopId: valgt.stoppId }, skjerm: 'v-reise' });
  return !!state.jny;
}
/** Avslutt reisen (som «avslutt» i Underveis): clearJny. */
export function avsluttReise() { clearJny(); return !state.jny; }

// ── fakta til visningsmodell og situasjon ────────────────────────────────────
export function lesFakta(nå, lokal = {}) {
  const jny = state.jny || null, posisjon = lesPosisjon(nå), fase = jny ? reiseFase(jny.legs, nå) : null;
  let fremdrift = null;
  if (jny && fase && fase.fase) { const l = jny.legs[fase.fase === 'bytte' ? (fase.next ?? fase.i) : fase.i]; const p = l && Array.isArray(l.stops) && l.stops.length ? _journeyProgress(stopTilMål(l), nå, null) : null; if (p) fremdrift = { next: p.next, left: p.left, at: p.at }; }
  let valgt = lokal.valgt || null;
  if (valgt && valgt.fraLL) { const g = stabilGang('valgt:' + valgt.stoppId, walkMinsTo(valgt.fraLL), hvorErDu().ll); valgt = { ...valgt, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null }; }
  const inn = { buf: loadWalkBuffer(), optimaliser: lesOptimalisering(), vanlige: loadFreq('arr'), nå, posisjon, sanntid: lesSanntid(nå), discover: discoverFakta(nå, { søk: lokal.søk, visHjem: lokal.visHjem, rekkevidde: lokal.rekkevidde || null }), valgt, jny, fase, fremdrift, foran: reiseForan(jny, fase, nå), ombord: ombordForReise(jny, fase), ombordHypotese: jny ? null : hypoteseNå(nå), hypoteseMål: lokal.hypoteseMål || {}, avstigningBekreftet: false, søk: lokal.søk || '' };
  const situasjon = { nå, valgt: !!valgt, aktiv: !!jny, fase: fase ? fase.fase : null, ombord: inn.ombord, bevegelse: 'unknown', posisjon, sanntid: inn.sanntid, avstigningBekreftet: false, hypotese: null };   // `hypotese` her er den gamle «hypotese om mål» (ubrukt); ombord-hypotesen er `inn.ombordHypotese`
  return { inn, situasjon };
}

// ── underveis: stopp foran, overganger fra stoppene, og turens bane ───────────
export const FORAN_MAKS = 8;
/** Så mange stopp foran tilbys som avstigning (lenger enn FORAN_MAKS, så målet kan flyttes lenger fram). */
export const AVSTIGNING_MAKS = 16;
/** Høyst så mange «stille» stopp (uten symbol) i oversikten når tilbudet rundt deg vises. */
export const NØYTRALE_MAKS = 8;
/** Så mange av de nærmeste stoppene foran spørres det om overganger for (og høyst OVERGANG_BUDSJETT kall pr. tur) — aldri pr. sekund. */
export const OVERGANG_STOPP = 3, OVERGANG_BUDSJETT = 8;
const OV = { jid: null, brett: new Map(), pågår: false, brukt: 0 };
export function _nullstillForan() { OV.jid = null; OV.brett = new Map(); OV.pågår = false; OV.brukt = 0; }

/**
 * Stoppene som ligger FORAN på turen (rutetid etter `nå`), tidligst først, og ikke lenger enn avstigningsstoppet (`tilNavn`) når det finnes.
 * Ren: tar etappens estimatedCalls. Samme kilde som Auto-reise (`ombord.stoppFram`).
 * @returns {Array<{id, navn, lat, lon, etaMs}>}
 */
export function stoppForan(stops, nå, maks = FORAN_MAKS, tilNavn = null) {
  if (!Array.isArray(stops) || !stops.length) return [];
  const k = { call: { serviceJourney: { estimatedCalls: stops } } }, alle = [];
  for (let i = 0; i < 60; i++) { const s = stoppFram(k, nå, i); if (!s) break; alle.push({ id: s.id, navn: s.name, lat: s.lat, lon: s.lon, etaMs: s.at }); }
  const til = tilNavn ? alle.findIndex(s => s.navn === tilNavn) : -1;
  return (til >= 0 ? alle.slice(0, til + 1) : alle).slice(0, maks);
}

const kvay = c => (typeof c.quay === 'string' ? c.quay : c.quay && c.quay.publicCode) || null;
/**
 * Stoppene foran regnet fra stoppet GPS-sporet sier er NESTE (ikke rutetiden): fra `nesteId` og framover langs turen, kuttet ved avstigningsstoppet. Ren.
 * Samme kilde som Auto-reise (`ombord.stoppEtterId`). Ukjent id → tom liste (kalleren faller tilbake til rutetid).
 */
export function stoppForanGps(stops, nesteId, nå, maks = FORAN_MAKS, tilNavn = null) {
  if (!Array.isArray(stops) || !stops.length || !nesteId) return [];
  const k = { call: { serviceJourney: { estimatedCalls: stops } } }, alle = [];
  for (let i = 0; i < 60; i++) { const s = stoppEtterId(k, nesteId, i, nå); if (!s) break; alle.push({ id: s.id, navn: s.name, lat: s.lat, lon: s.lon, etaMs: s.at }); }
  const til = tilNavn ? alle.findIndex(s => s.navn === tilNavn) : -1;
  return (til >= 0 ? alle.slice(0, til + 1) : alle).slice(0, maks);
}

/**
 * Er du ifølge den delte tilstanden (GPS-spor mot kandidatbassenget) på akkurat denne turen? Ren.
 * 'ombord' = låst på turen, eller dommen er «ombord» med turen øverst; 'ombord-tvil' = turen er blant flere kandidater; ellers null (vi vet ikke).
 */
export function ombordBekreftelse(snap, jid) {
  if (!snap || !jid) return null;
  if (snap.lås && snap.lås.nøkkel === jid) return 'ombord';
  const d = snap.dom;
  if (!d || !Array.isArray(d.kandidater)) return null;
  if (d.kind === 'ombord' && d.kandidater[0] && d.kandidater[0].nøkkel === jid) return 'ombord';
  if (d.kind === 'ombord-tvil' && d.kandidater.some(k => k.nøkkel === jid)) return 'ombord-tvil';
  return null;
}
/** Bekreftelsen for etappen du er i (til situasjonsmodellen). */
export function ombordForReise(jny, fase) {
  const l = jny && fase && jny.legs ? jny.legs[fase.i] : null;
  return l ? ombordBekreftelse(hentOmbord(), l.journeyId) : null;
}

/**
 * HYPOTESEN (uten startet reise): ser GPS-sporet ut til å følge en tur, og har du ikke avvist den? Én kandidat (eller den låste turen) eller flere ved tvil (maks 3), ingen forhåndsvalgt. null ellers.
 * @returns {{kind:'ombord'|'ombord-tvil', kandidater:Array<{id, linje:{code,bg,fg,mode,modus}, mot, neste}>}|null}
 */
export function hypoteseNå(nå, snap = hentOmbord()) {
  if (!snap) return null;
  const ks = snap.lås && snap.lås.k ? [snap.lås.k] : (snap.dom && (snap.dom.kind === 'ombord' || snap.dom.kind === 'ombord-tvil') ? snap.dom.kandidater : []);
  if (!ks.length) return null;
  const kind = snap.lås ? (snap.lås.kilde === 'gjettet' ? 'ombord-tvil' : 'ombord') : snap.dom.kind;
  return { kind, kandidater: ks.slice(0, 3).map(k => { const ln = (k.call && k.call.serviceJourney && k.call.serviceJourney.line) || {}, n = nesteStopp(k, nå);
    return { id: k.nøkkel, linje: { code: k.linje || ln.publicCode, bg: farge(ln.presentation && ln.presentation.colour), fg: ln.presentation && ln.presentation.textColour, mode: ln.transportMode, modus: filterModus(ln.transportMode) }, mot: k.front, neste: n ? n.name : null, stopp: stoppTilValg(k, nå) }; }) };
}
/** Stoppene foran på kandidatens tur som avstigning kan velges blant: `{navn, ms, ofte}` (ofte = Autos `stopShortcuts` over vanehistorikken). Tom uten turens kall. */
export function stoppTilValg(k, nå) {
  const kall = k && k.call && k.call.serviceJourney && k.call.serviceJourney.estimatedCalls;
  const st = stoppForan(kall, nå, AVSTIGNING_MAKS), fav = new Set(stopShortcuts(st.map(s => ({ name: s.navn, id: s.id })), loadFreq('arr')));
  return st.map((s, i) => ({ navn: s.navn, ms: s.etaMs, ofte: fav.has(i) }));
}
/** «Følg reisen»: starter reisen via Autos `joinJourney` (mot vanemålet når turen går dit, ellers endestopp). Gir false uten grunnlag. */
export function følgTur(nøkkel, nå = Date.now(), tilNavn = null) {
  const s = hentOmbord(), k = s && ((s.lås && s.lås.nøkkel === nøkkel ? s.lås.k : null) || (s.dom && s.dom.kandidater || []).find(x => x.nøkkel === nøkkel));
  const meta = k && reiseMeta(k.call, nå);
  if (!meta || meta.calls.length < 2) return false;
  const mål = predictDest();
  joinJourney(meta, velgMålIdx(meta, tilNavn, mål && mål.toName), { skjerm: 'v-reise' });   // blir i Reise (som startValgt), ikke til Underveis
  return true;
}
/**
 * BRUKEREN VELGER AVSTIGNINGSSTOPP: flytter målet på reisen du følger til stoppet `navn` på samme tur (`journey.settAvstigning`). Turens egne kall kommer fra låsen
 * (eller reisens låste meta). false uten grunnlag (ukjent stopp, annen tur, ingen reise).
 */
export function velgAvstigning(navn, nå = Date.now()) {
  const jny = state.jny, l = jny && jny.legs && jny.legs[jny.legs.length - 1]; if (!l) return false;
  const s = hentOmbord(), k = s && s.lås && s.lås.nøkkel === l.journeyId ? s.lås.k : null;
  const meta = (k && reiseMeta(k.call, nå)) || (state.lockedJourneyMeta && state.lockedJourneyMeta.journeyId === l.journeyId ? state.lockedJourneyMeta : null);
  if (!meta || !meta.calls) return false;
  const idx = meta.calls.findIndex(c => c.name === navn);
  if (idx < 0 || !settAvstigning(jny, meta, idx)) return false;
  saveJny();
  return true;
}
/** «Nei, ikke på denne»: legges i den delte avvist-mengden (gjelder også Auto-reise). */
export function avvisHypotese(nøkler, nå = Date.now()) { avvisOmbord(nøkler, nå); }

/**
 * Fakta om turen foran deg (bare mens du er om bord / nær framme): stoppene foran med ETA, og overgangene på de nærmeste stoppene (Autos `overganger`, med cache pr. stopp og tur,
 * ett kall om gangen, høyst OVERGANG_BUDSJETT pr. tur). Stopp uten svar ennå står som «henter», ikke som «ingen».
 * @returns {{stopp:Array, mangler:boolean}|null}  null utenfor om bord
 */
export function reiseForan(jny, fase, nå, snap = hentOmbord()) {
  if (!jny || !fase || (fase.fase !== 'ombord' && fase.fase !== 'framme')) return null;
  const l = jny.legs && jny.legs[fase.i]; if (!l) return null;
  // GPS-FØRST: sier den delte tilstanden at du ER på denne turen, leses «ved/neste» fra GPS-sporet (og turens egne kall fra låsen når etappen mangler stopp); ellers rutetid.
  const bek = ombordBekreftelse(snap, l.journeyId), gps = bek === 'ombord' && snap && snap.påLinja && snap.påLinja.neste ? snap.påLinja : null;
  // Turens EGNE kall (med stopp-id og tider) fra låsen går foran etappens stopp: en reise startet med «Følg reisen»/joinJourney har etappestopp uten id (journey.legFraMeta), som ikke kan brukes.
  const låsKall = snap && snap.lås && snap.lås.nøkkel === l.journeyId && snap.lås.k && snap.lås.k.call && snap.lås.k.call.serviceJourney ? snap.lås.k.call.serviceJourney.estimatedCalls || [] : [];
  const kilder = låsKall.length ? låsKall : (l.stops || []);
  const jid = l.journeyId || null;
  if (OV.jid !== jid) { OV.jid = jid; OV.brett = new Map(); OV.pågår = false; OV.brukt = 0; }
  const stopp = gps ? stoppForanGps(kilder, gps.neste.id, nå, AVSTIGNING_MAKS) : stoppForan(kilder, nå, AVSTIGNING_MAKS);
  if (!stopp.length) return { stopp: [], mangler: true, kilde: gps ? 'gps' : 'rutetid', ved: null };   // ingen stopp å vise (f.eks. etter gjenoppretting): sier vi, vi gjetter ikke
  const ofte = () => loadFreq('arr').map(p => p.name);
  const fav = new Set(stopShortcuts(stopp, loadFreq('arr')));   // «ofte brukt» (Autos stopShortcuts, samme vanehistorikk)
  return { mangler: false, kilde: gps ? 'gps' : 'rutetid', ved: gps && gps.ved ? gps.ved.name : null, stopp: stopp.map((s, i) => {
    let ov = null;
    if (i < OVERGANG_STOPP && s.id && Number.isFinite(s.etaMs)) {
      let e = OV.brett.get(s.id);
      if (!e && !OV.pågår && OV.brukt < OVERGANG_BUDSJETT) {
        OV.pågår = true; OV.brukt++; OV.brett.set(s.id, e = { status: 'henter' });
        const mine = OV.jid;
        fetchArrBoard(s.id, ARR_BOARD_ASK, arrBoardSpørsmål(s.etaMs))
          .then(res => { if (OV.jid === mine) OV.brett.set(s.id, { status: 'ok', board: (res && res.departures) || [] }); })
          .catch(() => { if (OV.jid === mine) OV.brett.set(s.id, { status: 'feil' }); })
          .finally(() => { if (OV.jid === mine) OV.pågår = false; });
      }
      if (!e) ov = { status: 'venter', rader: [], totalt: 0 };
      else if (e.status === 'ok') {
        const r = overganger(e.board, s.etaMs, { linje: l.lineCode, journeyId: l.journeyId, ofte: ofte(), ekstraMin: loadWalkBuffer() });
        ov = { status: 'ok', totalt: r.totalt, rader: r.rader.map(({ c, mins, rcls, relevant }) => { const ln = c.ln || {}; return { linje: { code: ln.publicCode, bg: farge(ln.presentation && ln.presentation.colour), fg: ln.presentation && ln.presentation.textColour, mode: ln.transportMode, modus: filterModus(ln.transportMode) }, mot: c.dest || '', depMs: c.depTs, mins, spor: kvay(c), dom: rcls, relevant: !!relevant }; }) };
      } else ov = { status: e.status, rader: [], totalt: 0 };
    }
    return { ...s, overganger: ov, mål: s.navn === l.toStation, ofte: fav.has(i) };
  }) };
}

/**
 * Turens BANE for én etappe: den ekte formen (`shape`), ellers formen mellom stoppene fra turens egen geometri (`turForm`, som starter hentingen og gir den på neste tikk),
 * ellers rette streker mellom stoppene. Samme rekkefølge som Underveis (`legShape` i track.js). null uten grunnlag.
 */
export function legForm(l) {
  if (!l) return null;
  if (l.shape) return decodePolyline(l.shape);
  const pts = (l.stops || []).map(c => { const p = callPlace(c); return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { navn: p.name, lat: p.lat, lon: p.lon } : null; }).filter(Boolean);
  if (pts.length < 2) return null;
  const fra = Math.max(0, pts.findIndex(p => p.navn === l.fromStation)), sist = pts.map(p => p.navn).lastIndexOf(l.toStation), til = sist > fra ? sist : pts.length - 1, seg = pts.slice(fra, til + 1);
  if (seg.length < 2) return null;
  return turForm(l.journeyId, seg[0], seg[seg.length - 1]) || seg.map(p => [p.lat, p.lon]);
}

// ── kartfakta (geometri; posisjonen er IKKE med i kartets tema) ───────────────
export function kartFakta(nå, modell, valgt = null) {
  const du = hvorErDu().gps ? { lat: hvorErDu().gps.lat, lon: hvorErDu().gps.lon, acc: state.posAcc, grå: lesPosisjon(nå).grå } : null;
  const jny = state.jny, l0 = jny && jny.legs && jny.legs[0], formler = ((jny && jny.legs) || []).map(legForm).filter(Boolean);
  const f = { du, stopp: [], gange: null, formler, mål: jny && Number.isFinite(jny._toLat) ? { lat: jny._toLat, lon: jny._toLon, navn: jny.dest } : null };
  const d = discoverFakta(nå);
  // Avgangsetikettene (linje + minutter) bare i oversiktstemaet: der kartet viser flere reisemuligheter. Radene er allerede én pr. linje og retning.
  const medAvg = !modell || !modell.kart || modell.kart.fokus === 'oversikt';
  const faseN = jny ? reiseFase(jny.legs, nå) : null, lFørst = jny && faseN && (faseN.fase === 'ombord' || faseN.fase === 'framme') ? jny.legs[faseN.i] : null, foran = lFørst ? stoppForan(lFørst.stops, nå, AVSTIGNING_MAKS) : [];   // ALLE stopp foran (som i «Stopp foran»), ikke kuttet ved målet: målet er bare merket
  if (foran.length) { f.stopp = foran.filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lon)).map(s => ({ navn: s.navn, id: s.id, lat: s.lat, lon: s.lon, foran: true, mål: !!lFørst && s.navn === lFørst.toStation, avg: [{ linje: s.navn, min: Math.floor((s.etaMs - nå) / 60000) }] })); }   // underveis: stoppene foran på turen, ikke stoppene nær deg
  else {
    // ANBEFALT AVGANG (samme som toppkortet): radId fra modellen, ikke regnet på nytt. Rekker/gå om pr. avgang fra den ene definisjonen `rekker` + samme gåOm-formel som radene.
    const anb = modell && modell.neste && Array.isArray(modell.neste.kandidater) ? (modell.neste.kandidater.find(k => k.anbefalt) || {}).knapper : null, anbRad = anb && anb[0] ? anb[0].rad : null, pos = lesPosisjon(nå);
    f.stopp = d.stopp.map(s => {
      const avg = medAvg ? (s.rader || []).filter(r => Number.isFinite(r.nesteMs)).sort((a, b) => a.nesteMs - b.nesteMs).slice(0, 2).map(r => ({ linje: (r.linje && r.linje.code) || '', min: Math.floor((r.nesteMs - nå) / 60000), radId: r.id, rekker: rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon: pos, nå }), gåOm: Number.isFinite(s.gangMin) ? Math.floor((r.nesteMs - s.gangMin * 60000 - nå) / 60000) : null, anbefalt: !!anbRad && r.id === anbRad })) : [];
      return { navn: s.navn, id: s.id, lat: s.lat, lon: s.lon, avg, anbefalt: avg.some(a => a.anbefalt) };
    });
    // TILBUDET RUNDT DEG: nærmeste stopp pr. transportmiddel får modusglyf + gangtid; de andre stoppene foldes til små, stille prikker (høyst NØYTRALE_MAKS, de nærmeste). Ingen avganger = ingen tilbud = som før.
    if (medAvg) {
      const tb = tilbudPerModus(d.stopp, { posisjon: pos, nå }), perStopp = new Map();
      tb.forEach(t => perStopp.set(t.stoppId, [...(perStopp.get(t.stoppId) || []), { modus: t.modus, gangMin: t.gangMin }]));
      f.tilbud = tb;
      if (tb.length) {
        let nøytrale = 0;
        f.stopp.forEach(s => {
          const t = perStopp.get(s.id);
          if (t) {
            s.tilbud = t;
            // BRIKKENE FØLGER SYMBOLET: avgangen for hvert transportmiddel stoppet er nærmeste for (ikke de to tidligste avgangene uansett modus: da tok to busser plassen til T-banen som var anbefalt), pluss anbefalt avgang fra dette stoppet.
            const kilde = d.stopp.find(x => x.id === s.id) || {}, rader = kilde.rader || [], valgt = tb.filter(x => x.stoppId === s.id).map(x => ({ linje: x.linje, min: x.min, radId: x.radId, rekker: x.rekker, gåOm: x.gåOm, anbefalt: !!anbRad && x.radId === anbRad, modus: x.modus }));
            const anbHer = anbRad && !valgt.some(x => x.radId === anbRad) ? rader.find(r => r.id === anbRad) : null;
            if (anbHer) valgt.push({ linje: (anbHer.linje && anbHer.linje.code) || '', min: Math.floor((anbHer.nesteMs - nå) / 60000), radId: anbHer.id, rekker: rekker({ avgangMs: anbHer.nesteMs, gangMin: kilde.gangMin, posisjon: pos, nå }), gåOm: Number.isFinite(kilde.gangMin) ? Math.floor((anbHer.nesteMs - kilde.gangMin * 60000 - nå) / 60000) : null, anbefalt: true });
            s.avg = valgt.sort((a, b) => a.min - b.min).slice(0, 3); s.anbefalt = s.avg.some(x => x.anbefalt);
          } else if (!s.anbefalt) { s.nøytral = nøytrale < NØYTRALE_MAKS; nøytrale++; }
        });
        f.stopp = f.stopp.filter(s => s.tilbud || s.anbefalt || s.nøytral);
      }
    }
  }
  // VALGT AVGANG (før start): linja tegnes fra påstigning til valgt avstigning, med ÉN lapp ved enden («73 mot Ryen · framme 20:31»). Ett tema: den valgte reisen; ingen lapper for andre linjer.
  if (valgt && !jny && Array.isArray(valgt.stopp)) {
    const i = valgt.stopp.findIndex(s => s.navn === valgt.tilNavn), seg = (i > 0 ? valgt.stopp.slice(0, i + 1) : valgt.stopp).filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lon));
    if (seg.length >= 2) {
      f.formler = [seg.map(s => [s.lat, s.lon])]; const e = seg[seg.length - 1], r = valgt.rad || {};
      f.mål = { lat: e.lat, lon: e.lon, navn: valgt.tilNavn, lapp: [r.linje && (typeof r.linje === 'string' ? r.linje : r.linje.code), r.mot ? 'mot ' + r.mot : null].filter(Boolean).join(' ') + (Number.isFinite(valgt.ankomstMs) ? ' · framme ' + new Date(valgt.ankomstMs).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) : '') };
    }
  }
  let fra = valgt && valgt.fraLL ? { ...valgt.fraLL, navn: valgt.fraNavn } : null;
  if (!fra && l0 && Array.isArray(l0.stops) && l0.stops[0]) { const p = callPlace(l0.stops[0]); if (p && Number.isFinite(p.lat)) fra = { lat: p.lat, lon: p.lon, navn: l0.fromStation }; }
  if (fra) { f.fra = fra; if (du && modell.kart && modell.kart.fokus === 'gå') { sikreGang(du, fra); f.gange = gangRuteTil(fra); } }
  // GANGRUTE TIL ANBEFALT STOPP også i oversikten («10 min · gå nå» skal kunne følges på kartet, ikke bare leses): ruten hentes async og tegnes når den kommer (geometriSignatur).
  const anbS = f.stopp.find(x => x.anbefalt);
  if (anbS && du && !f.gange && (!modell || !modell.kart || modell.kart.fokus === 'oversikt')) { const mål = { lat: anbS.lat, lon: anbS.lon }; sikreGang(du, mål); f.gange = gangRuteTil(mål); }
  return f;
}

// ── søk etter reisemål: direkte avganger fra stoppene du er ved (ingen nye kall; reisesøk med bytte hører hjemme i Auto-reise) ───────────────────
const norm = s => String(s || '').trim().toLowerCase();
/** Rader som står i stoppene videre på turen (eller i målteksten) og matcher `q`. Ren. @returns { discover, treff } der treff er antall rader (null uten søk). */
export function filtrerSøk(discover, q) {
  const n = norm(q); if (!n) return { discover, treff: null };
  const treffer = r => norm(r.mot).includes(n) || ((r.call && r.call.serviceJourney && r.call.serviceJourney.estimatedCalls) || []).some(c => norm((callPlace(c) || {}).name).includes(n));
  const stopp = discover.stopp.map(s => ({ ...s, rader: s.rader.filter(treffer) }));
  const rader = discover.rader ? discover.rader.filter(treffer) : discover.rader;
  return { discover: { ...discover, stopp, rader, mot: discover.mot.filter(treffer), hjem: discover.hjem.filter(treffer) }, treff: rader ? rader.length : stopp.reduce((a, s) => a + s.rader.length, 0) };
}

/** Er Reise den åpne visningen? (tikken tegner bare da) */
export function reiseErÅpen() { return state.view === 'reise'; }
/** Fremdriftsstripa (journeyStrip) for den aktive reisen, i et gitt element. Tidsdrevet; skjuler seg selv uten nok data. */
export function tegnStrip(el, nå) { if (el && state.jny) renderReiseStrip(el, state.jny.legs, faseFraLegs(state.jny.legs, nå), nå, null); }

// ── UTVALG FRA AUTO-TAVLE OG AUTO-REISE (Reise steg 1) ───────────────────────────────────────────────────────────────────────────────────
// Retningsknappene («alle · mot sentrum · hjemover · andre» med linjene bak), kartets filter, «dit du pleier nå» og sorteringen kommer fra de samme rene funksjonene som Tavla og Auto-reise.
// DELTE VALG: retning (`t.autoTavleRetning`) og sortering (`t.autoSort`) deles med Auto-tavle; Reise skriver dem BARE når brukeren trykker. Vaner (`t.freqArr`, `t.smartHist`) leses, aldri skrives.

const lesSett = nøkkel => { try { return new Set(JSON.parse(storage.get(nøkkel) || '[]')); } catch { return new Set(); } };
/** Retningen som er valgt (delt med Auto-tavle). Områdevalg («omr:…») hører til Auto-tavle og leses som «alle». */
/** Har brukeren sagt hva hjemover er (innstillinger)? */
export function harHjemStopp() { return hjemStopp().length > 0; }
export function lesRetning() { const v = lagretRetning(); return AT_RETNINGER.includes(v) && v !== 'jobb' ? v : 'alle'; }   // jobbover står foreløpig bare i Reisekort/Auto-tavle (v1.218.608)
/** Lagre valgt retning (bare gyldige verdier; brukerens trykk). */
export function lagreRetning(v) { if (AT_RETNINGER.includes(v)) { try { storage.set(AT_RETNING_KEY, v); noterValg(v, v !== 'alle'); return true; } catch { /* */ } } return false; }
export function lesSortering() { return !!loadAutoSort().desc; }
export function lagreSortering(desc) { saveAutoSort(!!desc); }
/** Foretrukket transportmiddel (delt i t.autoSort med Tavla/Auto-reise): trykk på «Foretrekk». Samme modus igjen fjerner valget. Retningen bevares. */
export function lesForetrukket() { return loadForetrukketModus(); }
export function lagreForetrukket(modus) { saveForetrukketModus(modus === loadForetrukketModus() ? null : modus); return loadForetrukketModus(); }
export function lesKartfilter() { return { modi: lesSett(SKJULT_NØKKEL), linjer: lesSett(LINJE_SKJULT_NØKKEL) }; }

const kode = d => d.lines && d.lines[0] && d.lines[0].code;
const unik = l => [...new Set(l.filter(Boolean))];

/**
 * Utvalget i DISCOVER, bygget av radene fra hvert stopp (ren; alt som leses fra lagring sendes inn).
 * Samme regler som Auto-tavle: kartets filter gjelder lista og sier det; knappene står bare når valget betyr noe (noe går mot sentrum og noe annet, eller du har sagt hva hjemover er);
 * en knapp uten linjer herfra står ikke («alle» og «hjemover» alltid); tallene bak knappene er LINJENE, høyst fire og «+N».
 * @param stopp [{ id, navn, lat, lon, gangMin, raw: [groupDirections-rad] }]
 * @returns { vis, knapper:[{id,tekst,linjer}], aktiv, rekkefølge:[raw], valgte:Set<raw>, merknad, hjemMangler, sortering:{desc,tekst,meningsfull} }
 */
export function byggUtvalg({ stopp, retning = 'alle', desc = false, skjulteModi = new Set(), skjulteLinjer = new Set(), hjemListe = [], nå, lært = [] }) {
  const flyplass = stopp.length ? nærmesteFlyplass(stopp[0]) : null;   // ÉN flyplass for hele knutepunktet (v1.218.557)
  const per = stopp.map(s => {
    const alle = s.raw || [], etterModus = filtrerRetninger(alle, skjulteModi), synlige = utenSkjulteLinjerRetninger(etterModus, skjulteLinjer);
    const ktx = { her: { lat: s.lat, lon: s.lon }, fraNavn: s.navn, gang: s.gangMin ?? null, nå, hjemListe, senter: reserveFor({ lat: s.lat, lon: s.lon }), flyplass };
    return { s, alle, etterModus, synlige, ktx, gruppe: d => retningDom(d, ktx), hjem: d => !!hjemoverDom(d, ktx).hjem, fly: d => flyDom(d, ktx) };
  });
  // «skjult av filteret»: modus først, så linjer (som i Tavla)
  const navn = [];
  for (const p of per) {
    for (const m of new Set(p.alle.filter(d => !p.etterModus.includes(d)).map(d => filterModus(d.lines && d.lines[0] && d.lines[0].mode)))) { const t = MODI_NAVN[m] || m; if (!navn.includes(t)) navn.push(t); }
    for (const d of p.alle.filter(d => !p.synlige.includes(d) && p.etterModus.includes(d))) { const l = (d.lines && d.lines[0]) || {}; if (skjulteLinjer.has(linjeNøkkel(l.id, l.code))) { const t = 'linje ' + l.code; if (!navn.includes(t)) navn.push(t); } }
  }
  const alleSynlige = per.flatMap(p => p.synlige), harRader = per.some(p => p.alle.length);
  const merknad = !harRader ? null : !alleSynlige.length ? 'alt herfra er skjult av filteret' : navn.length ? 'skjult av filteret: ' + navn.join(', ') : null;
  // ÉN MODELL (src/retningsvalg.js, v1.218.516): samme regler som Auto-tavle (alltid-synlig «mot sentrum»/«hjemover», ukjent retning filtreres ikke bort, dempede tomme chips).
  const rv = retningsvalg({ per, hjemListe, rekkefølge: lært, flyNavn: flyplass ? flyTekst(flyplass) : null, senterKjent: per.some(p => !!senterFor(p.ktx.her, p.ktx.senter)) });
  const harBegge = rv.vis, linjerI = rv.linjerI, knappValg = rv.knappValg;
  const aktiv = harBegge && knappValg.includes(retning) ? retning : 'alle';
  const valgte = new Set(per.flatMap(p => filtrerRetning(p.synlige, aktiv, p.gruppe, p.hjem, () => null, p.fly)));
  const lokal = localCodespace(alleSynlige), ender = sortEndLabels(alleSynlige, lokal);
  const rekkefølge = sortDirs(alleSynlige.filter(d => valgte.has(d)), desc, lokal);
  return {
    vis: harBegge, aktiv, valgte, rekkefølge, merknad,
    knapper: rv.chips.map(c => ({ id: c.id, tekst: c.tekst || AT_RETNING_TEKST[c.id], linjer: c.id === 'alle' ? '' : knappLinjer(c.linjer), tom: c.tom, forklaring: c.forklaring })),
    ukjent: rv.ukjent, ukjentTekst: rv.ukjentTekst,
    hjemMangler: aktiv === 'hjem' && !hjemListe.length,
    sortering: { desc: !!desc, meningsfull: !!ender.meaningful, tekst: sorterKnappTekst(ender, !!desc) },
    ktxFor: s => per.find(p => p.s === s),
  };
}

/**
 * «Dit du pleier nå»: målkortene fra vaner (destinations), uten reisesøk: framme-tid og reisetid fra turens egne kall.
 * @returns [{ navn, framme, reisetid, grunn, vane, linje, mot, spor, gåOm, flere, raw }] høyst DEST_BLOCK (Auto-reises tak, 2); tomt uten vaner (ingen tom boks).
 */
export function byggPleier({ stopp, synlige, freq, hist, trail = [], nå }) {
  if (!stopp || !synlige) return [];   // uten vaner (tom freq) gir destinations() selv tomt
  const live = synlige.map((d, i) => ({ d, i })), modell = { her: { lat: stopp.lat, lon: stopp.lon }, hist: hist || [] };
  return destinations(live, freq, stopp.gangMin ?? null, nå, stopp.navn, trail, modell).map(x => {
    const o = x.options[0], ln = (o.d.lines && o.d.lines[0]) || {}, rt = reisetidMin(o.ms, o.at), g = Number.isFinite(stopp.gangMin) ? Math.floor((o.ms - stopp.gangMin * 60000 - nå) / 60000) : null;
    return { navn: x.name, framme: o.at, reisetid: rt ? reisetidTekst(rt) : null, grunn: x.grunn || grunnUtenVane(x.uses), vane: !!x.vane, retning: x.retning,
      linje: { code: ln.code, bg: farge(ln.colour), fg: ln.tekst, mode: ln.mode, modus: filterModus(ln.mode) }, mot: o.d.frontText, nesteMs: o.ms, spor: (o.call && o.call.quay && o.call.quay.publicCode && o.call.quay.publicCode !== '?' && o.call.quay.publicCode) || null,
      gåOm: g, flere: x.options.length - 1, raw: o.d };
  });
}
