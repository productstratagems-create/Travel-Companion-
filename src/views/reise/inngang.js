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
import { state } from '../../state.js';
import { posNå, walkMinsTo, haver, loadAutoSort, saveAutoSort, loadForetrukketModus, saveForetrukketModus } from '../../geo.js';
import { posState, posGrå } from '../../position.js';
import { liveness } from '../../api/liveness.js';
import { fetchNearbyStops, fetchStoppLinjer, stoppInfo, retningsViktig } from '../../api/stops.js';
import { hentStoppAvganger } from '../../api/entur.js';
import { callPlace } from '../../api/place.js';
import { sikreGang, gangRuteTil } from '../../api/gangTilStopp.js';
import { groupDirections, rankStops, pickStop, stopBand, knutepunkt, filtrerRetning, filtrerRetninger, utenSkjulteLinjerRetninger, filterModus, linjeNøkkel, knappLinjer, AT_RETNINGER, AT_RETNING_TEKST, AT_RETNING_KEY, lagretRetning, MODI_NAVN, SKJULT_NØKKEL, LINJE_SKJULT_NØKKEL, destinations, grunnUtenVane, localCodespace, sortDirs, sortEndLabels, sorterKnappTekst, listeOverskrift } from '../auto.js';
import { storage } from '../../storage.js';
import { loadFreq, depUses } from '../../api/usage.js';
import { fastFørst } from '../../fasteStopp.js';
import { lesSagt } from '../../profil.js';
import { loadSmartHist } from '../../api/smart.js';
import { reisetidMin, reisetidTekst } from '../../ui/reisetid.js';
import { radAnkomst, } from '../../ui/stoppVelger.js';
import { motSentrum, hjemover, gårMotSentrum, hjemoverDom } from '../../reiseoppgaver.js';
import { hjemStopp } from '../../hjemover.js';
import { _journeyProgress } from '../journeyStrip.js';
import { reiseFase, faseFraLegs } from '../../reisefase.js';
import { renderReiseStrip } from '../journeyStrip.js';
import { decodePolyline } from '../../ui/polyline.js';
import { doBoard, clearJny } from '../../journey.js';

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
export function velgStopp({ liste, uses, trail, viktigAv, sagt, nå, forrige }) {
  const l = (liste || []).filter(s => s && s.id && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (!l.length) return { rangert: [], valgt: null, endret: false, hub: [] };
  const rangert = fastFørst(rankStops(l, uses, trail, viktigAv), sagt, nå), { stop, changed } = pickStop(rangert, forrige, false, s => stopBand(s, uses, trail));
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
  const her = state.homeLL;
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

/** Fakta for DISCOVER: radene med gangtid til hvert stopp, og snarveiene mot sentrum/hjemover fra eksisterende rene funksjoner. */
export function discoverFakta(nå, valg = {}) {
  const stopp = D.stopp.map(s => {
    const g = stabilGang('stopp:' + s.id, walkMinsTo({ lat: s.lat, lon: s.lon }), state.homeLL), rader = s.rader.filter(r => Number.isFinite(r.nesteMs) && r.nesteMs >= nå - 30000);
    return { id: s.id, navn: s.navn, lat: s.lat, lon: s.lon, gangM: Number.isFinite(s.dist) ? Math.round(s.dist) : null, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null, rader, raw: s.raw };
  });
  const s0 = stopp[0], ktx = s0 ? { her: { lat: s0.lat, lon: s0.lon }, fraNavn: s0.navn, gang: s0.gangMin, nå, hjemListe: hjemStopp(), hjemSøk: null, reiser: null } : null;
  const ids = (fn) => { if (!s0) return []; const sett = new Set(fn(s0.raw || [], ktx).retninger.map(r => r.frontText + '|' + (r.lines && r.lines[0] && (r.lines[0].id || r.lines[0].code) || ''))); return s0.rader.filter(r => sett.has(r.mot + '|' + (r.raw.lines[0] && (r.raw.lines[0].id || r.raw.lines[0].code) || ''))); };
  let mot = [], hjem = [];
  try { mot = ids(motSentrum); hjem = ids(hjemover); } catch { /* snarveiene er et tillegg; feiler de, vises bare avgangene */ }
  // UTVALG (retningsknapper, kartfilter, sortering) og «dit du pleier nå»: samme regler som Auto-tavle/Auto-reise, valgene delt via lagring
  const hjemListe = valg.hjemListe || hjemStopp(), kf = valg.kartfilter || lesKartfilter(), retning = valg.retning || lesRetning(), desc = valg.desc !== undefined ? valg.desc : lesSortering();
  let utvalg = null, rader = null, pleier = [];
  try {
    utvalg = byggUtvalg({ stopp, retning: valg.visHjem ? 'hjem' : retning, desc, skjulteModi: kf.modi, skjulteLinjer: kf.linjer, hjemListe, nå });
    const av = new Map(); stopp.forEach(s => s.rader.forEach(r => av.set(r.raw, { r, s }))); const vanlige = loadFreq('arr');
    rader = utvalg.rekkefølge.map(raw => av.get(raw)).filter(Boolean).map(({ r, s }) => {
      const am = radAnkomst(r.call, { name: s.navn, id: s.id }, vanlige, nå);
      return { ...r, avgangFra: s.navn, gangMin: s.gangMin ?? null, gangKilde: s.gangKilde || null, spor: (r.call && r.call.quay && r.call.quay.publicCode && r.call.quay.publicCode !== '?' && r.call.quay.publicCode) || null,
        gåOm: Number.isFinite(s.gangMin) ? Math.floor((r.nesteMs - s.gangMin * 60000 - nå) / 60000) : null, framme: am ? { navn: am.navn, ms: am.ms } : null };
    });
    if (s0) pleier = byggPleier({ stopp: s0, synlige: utvalg.ktxFor(s0).synlige, freq: vanlige, hist: loadSmartHist(), trail: state.posTrailLang && state.posTrailLang.length ? state.posTrailLang : state.posTrail, nå })
      .map(k => ({ ...k, radId: (av.get(k.raw) || {}).r ? av.get(k.raw).r.id : null }));
  } catch { utvalg = null; rader = null; pleier = []; /* utvalget er et tillegg: feiler det, vises avgangene som før */ }
  return { status: D.status, foretrukket: loadForetrukketModus(), stopp, mot, hjem, utvalg: utvalg && { vis: utvalg.vis, aktiv: utvalg.aktiv, knapper: utvalg.knapper, merknad: utvalg.merknad, hjemMangler: utvalg.hjemMangler, sortering: utvalg.sortering }, rader, pleier, overskrift: listeOverskrift(pleier.length > 0), her: s0 ? { navn: s0.navn, gangMin: s0.gangMin } : null, ingenHoldeplass: !!D.ingenStopp };
}

// ── valgt avgang (Reise eier valget; state.sel røres ikke før start) ─────────
/** Bygg «valgt» av en rad: stoppene videre på turen og ankomst, fra avgangens egen stoppliste (ingen ny spørring). null uten grunnlag. */
export function byggValgt(rad, stopp, nå) {
  const sjc = rad && rad.call && rad.call.serviceJourney && rad.call.serviceJourney.estimatedCalls;
  if (!Array.isArray(sjc) || sjc.length < 2) return null;
  const navn = c => (callPlace(c) || {}).name || null, fraIdx = Math.max(0, sjc.findIndex(c => navn(c) === stopp.navn)), videre = sjc.slice(fraIdx);
  const siste = videre[videre.length - 1], tid = (c, ank) => { const p = callPlace(c) || {}, t = ank ? (p.arr || p.dep) : (p.dep || p.arr); const ms = t ? new Date(t).getTime() : NaN; return Number.isFinite(ms) ? ms : null; };
  const g = walkMinsTo({ lat: stopp.lat, lon: stopp.lon });
  return { rad: { id: rad.id, linje: rad.linje, mot: rad.mot }, call: rad.call, stoppId: stopp.id, fraNavn: stopp.navn, fraLL: { lat: stopp.lat, lon: stopp.lon }, tilNavn: navn(siste), avgangMs: rad.nesteMs, ankomstMs: tid(siste, true),
    gangM: Number.isFinite(stopp.gangM) ? stopp.gangM : null, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null, quay: (rad.call.quay && rad.call.quay.publicCode && rad.call.quay.publicCode !== '?' && rad.call.quay.publicCode) || null,
    stopp: videre.map(c => ({ navn: navn(c), ms: tid(c, false) })), alternativer: stopp.rader.filter(r => r.id !== rad.id), nå };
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
  if (jny && fase && fase.fase) { const l = jny.legs[fase.fase === 'bytte' ? (fase.next ?? fase.i) : fase.i]; const p = l && Array.isArray(l.stops) && l.stops.length ? _journeyProgress(l.stops, nå, null) : null; if (p) fremdrift = { next: p.next, left: p.left, at: p.at }; }
  let valgt = lokal.valgt || null;
  if (valgt && valgt.fraLL) { const g = stabilGang('valgt:' + valgt.stoppId, walkMinsTo(valgt.fraLL), state.homeLL); valgt = { ...valgt, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null }; }
  const inn = { nå, posisjon, sanntid: lesSanntid(nå), discover: discoverFakta(nå, { visHjem: lokal.visHjem }), valgt, jny, fase, fremdrift, ombord: null, avstigningBekreftet: false, hypotese: null, søk: lokal.søk || '' };
  const situasjon = { nå, valgt: !!valgt, aktiv: !!jny, fase: fase ? fase.fase : null, ombord: null, bevegelse: 'unknown', posisjon, sanntid: inn.sanntid, avstigningBekreftet: false, hypotese: null };
  return { inn, situasjon };
}

// ── kartfakta (geometri; posisjonen er IKKE med i kartets tema) ───────────────
export function kartFakta(nå, modell, valgt = null) {
  const du = state.homeLL ? { lat: state.homeLL.lat, lon: state.homeLL.lon, acc: state.posAcc, grå: lesPosisjon(nå).grå } : null;
  const jny = state.jny, l0 = jny && jny.legs && jny.legs[0], formler = ((jny && jny.legs) || []).map(l => l.shape ? decodePolyline(l.shape) : null).filter(Boolean);
  const f = { du, stopp: [], gange: null, formler, mål: jny && Number.isFinite(jny._toLat) ? { lat: jny._toLat, lon: jny._toLon, navn: jny.dest } : null };
  const d = discoverFakta(nå);
  // Avgangsetikettene (linje + minutter) bare i oversiktstemaet: der kartet viser flere reisemuligheter. Radene er allerede én pr. linje og retning.
  const medAvg = !modell || !modell.kart || modell.kart.fokus === 'oversikt';
  f.stopp = d.stopp.map(s => ({ navn: s.navn, lat: s.lat, lon: s.lon, avg: medAvg ? (s.rader || []).filter(r => Number.isFinite(r.nesteMs)).sort((a, b) => a.nesteMs - b.nesteMs).slice(0, 2).map(r => ({ linje: (r.linje && r.linje.code) || '', min: Math.floor((r.nesteMs - nå) / 60000), radId: r.id })) : [] }));
  let fra = valgt && valgt.fraLL ? { ...valgt.fraLL, navn: valgt.fraNavn } : null;
  if (!fra && l0 && Array.isArray(l0.stops) && l0.stops[0]) { const p = callPlace(l0.stops[0]); if (p && Number.isFinite(p.lat)) fra = { lat: p.lat, lon: p.lon, navn: l0.fromStation }; }
  if (fra) { f.fra = fra; if (du && modell.kart && modell.kart.fokus === 'gå') { sikreGang(du, fra); f.gange = gangRuteTil(fra); } }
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
export function lesRetning() { const v = lagretRetning(); return AT_RETNINGER.includes(v) ? v : 'alle'; }
/** Lagre valgt retning (bare gyldige verdier; brukerens trykk). */
export function lagreRetning(v) { if (AT_RETNINGER.includes(v)) { try { storage.set(AT_RETNING_KEY, v); return true; } catch { /* */ } } return false; }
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
export function byggUtvalg({ stopp, retning = 'alle', desc = false, skjulteModi = new Set(), skjulteLinjer = new Set(), hjemListe = [], nå }) {
  const per = stopp.map(s => {
    const alle = s.raw || [], etterModus = filtrerRetninger(alle, skjulteModi), synlige = utenSkjulteLinjerRetninger(etterModus, skjulteLinjer);
    const ktx = { her: { lat: s.lat, lon: s.lon }, fraNavn: s.navn, gang: s.gangMin ?? null, nå, hjemListe };
    return { s, alle, etterModus, synlige, gruppe: d => (gårMotSentrum(d, ktx) ? 'mot' : null), hjem: d => !!hjemoverDom(d, ktx).hjem };
  });
  // «skjult i kartets filter»: modus først, så linjer (som i Tavla)
  const navn = [];
  for (const p of per) {
    for (const m of new Set(p.alle.filter(d => !p.etterModus.includes(d)).map(d => filterModus(d.lines && d.lines[0] && d.lines[0].mode)))) { const t = MODI_NAVN[m] || m; if (!navn.includes(t)) navn.push(t); }
    for (const d of p.alle.filter(d => !p.synlige.includes(d) && p.etterModus.includes(d))) { const l = (d.lines && d.lines[0]) || {}; if (skjulteLinjer.has(linjeNøkkel(l.id, l.code))) { const t = 'linje ' + l.code; if (!navn.includes(t)) navn.push(t); } }
  }
  const alleSynlige = per.flatMap(p => p.synlige), harRader = per.some(p => p.alle.length);
  const merknad = !harRader ? null : !alleSynlige.length ? 'alt herfra er skjult i kartets filter' : navn.length ? 'skjult i kartets filter: ' + navn.join(', ') : null;
  const harBegge = per.some(p => { const g = p.synlige.map(d => p.gruppe(d)); return (g.some(v => v === 'mot') && g.some(v => v !== 'mot')); }) || hjemListe.length > 0;
  const linjerI = k => unik(per.flatMap(p => filtrerRetning(p.synlige, k, p.gruppe, p.hjem).map(kode)));
  const knappValg = AT_RETNINGER.filter(k => k === 'alle' || k === 'hjem' || linjerI(k).length > 0);
  const aktiv = harBegge && knappValg.includes(retning) ? retning : 'alle';
  const valgte = new Set(per.flatMap(p => filtrerRetning(p.synlige, aktiv, p.gruppe, p.hjem)));
  const lokal = localCodespace(alleSynlige), ender = sortEndLabels(alleSynlige, lokal);
  const rekkefølge = sortDirs(alleSynlige.filter(d => valgte.has(d)), desc, lokal);
  return {
    vis: harBegge, aktiv, valgte, rekkefølge, merknad,
    knapper: knappValg.map(k => ({ id: k, tekst: AT_RETNING_TEKST[k], linjer: k === 'alle' ? '' : knappLinjer(linjerI(k)) })),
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
