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
import { posNå, walkMinsTo, haver } from '../../geo.js';
import { posState, posGrå } from '../../position.js';
import { liveness } from '../../api/liveness.js';
import { fetchNearbyStops } from '../../api/stops.js';
import { hentStoppAvganger } from '../../api/entur.js';
import { callPlace } from '../../api/place.js';
import { sikreGang, gangRuteTil } from '../../api/gangTilStopp.js';
import { groupDirections } from '../auto.js';
import { motSentrum, hjemover } from '../../reiseoppgaver.js';
import { hjemStopp } from '../../hjemover.js';
import { _journeyProgress } from '../journeyStrip.js';
import { reiseFase, faseFraLegs } from '../../reisefase.js';
import { renderReiseStrip } from '../journeyStrip.js';
import { decodePolyline } from '../../ui/polyline.js';
import { doBoard, clearJny } from '../../journey.js';

export const OPPFRISK_MS = 60_000;    // avganger hentes høyst hvert minutt …
export const FLYTT_M = 150;           // … eller når du har flyttet deg så langt (ikke per fiks)
const NÆRE_STOPP = 2;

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

// ── DISCOVER: avganger nær deg ───────────────────────────────────────────────
const D = { status: 'ingen-posisjon', stopp: [], hentet: 0, fra: null, ventende: false };
export function _discoverTilstand() { return D; }
export function _nullstillDiscover() { D.status = 'ingen-posisjon'; D.stopp = []; D.hentet = 0; D.fra = null; D.ventende = false; }

const farge = c => (c ? (String(c).startsWith('#') ? c : '#' + c) : null);
function tilRad(r, stoppId) {
  const l = r.lines && r.lines[0];
  return { id: stoppId + '|' + r.frontText + '|' + ((l && (l.id || l.code)) || ''), linje: { code: l && l.code, bg: l && farge(l.colour), fg: l && l.tekst, mode: l && l.mode }, mot: r.frontText, nesteMs: r.nextMs, flereMs: (r.alleTider || r.times || []).slice(), call: r.call, raw: r, innstilt: !!r.alleInnstilt };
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
    const alle = await fetchNearbyStops(her.lat, her.lon), sett = new Set(), stopp = [];
    for (const s of alle || []) { const id = String(s.id || '').split('|')[0]; if (!id || sett.has(id)) continue; sett.add(id); stopp.push({ id, navn: s.name, lat: s.lat, lon: s.lon, dist: s.dist }); if (stopp.length >= NÆRE_STOPP) break; }
    const ut = await Promise.all(stopp.map(async s => {
      const sp = await hentStoppAvganger(s.id, 25).catch(() => null), rader = sp && Array.isArray(sp.estimatedCalls) ? groupDirections(sp.estimatedCalls, nå) : [];
      return { ...s, navn: (sp && sp.name) || s.navn, raw: rader, rader: rader.map(r => tilRad(r, s.id)) };
    }));
    D.stopp = ut; D.hentet = nå; D.fra = { lat: her.lat, lon: her.lon }; D.status = ut.some(s => s.rader.length) ? 'ok' : 'tom';
  } catch { if (!D.stopp.length) D.status = 'feil'; }
  finally { D.ventende = false; }
  return D;
}

/** Fakta for DISCOVER: radene med gangtid til hvert stopp, og snarveiene mot sentrum/hjemover fra eksisterende rene funksjoner. */
export function discoverFakta(nå) {
  const stopp = D.stopp.map(s => {
    const g = walkMinsTo({ lat: s.lat, lon: s.lon }), rader = s.rader.filter(r => Number.isFinite(r.nesteMs) && r.nesteMs >= nå - 30000);
    return { id: s.id, navn: s.navn, lat: s.lat, lon: s.lon, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null, rader, raw: s.raw };
  });
  const s0 = stopp[0], ktx = s0 ? { her: { lat: s0.lat, lon: s0.lon }, fraNavn: s0.navn, gang: s0.gangMin, nå, hjemListe: hjemStopp(), hjemSøk: null, reiser: null } : null;
  const ids = (fn) => { if (!s0) return []; const sett = new Set(fn(s0.raw || [], ktx).retninger.map(r => r.frontText + '|' + (r.lines && r.lines[0] && (r.lines[0].id || r.lines[0].code) || ''))); return s0.rader.filter(r => sett.has(r.mot + '|' + (r.raw.lines[0] && (r.raw.lines[0].id || r.raw.lines[0].code) || ''))); };
  let mot = [], hjem = [];
  try { mot = ids(motSentrum); hjem = ids(hjemover); } catch { /* snarveiene er et tillegg; feiler de, vises bare avgangene */ }
  return { status: D.status, stopp, mot, hjem };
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
    gangMin: g ? g.mins : null, gangKilde: g ? g.src : null, quay: (rad.call.quay && rad.call.quay.publicCode && rad.call.quay.publicCode !== '?' && rad.call.quay.publicCode) || null,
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
  if (valgt && valgt.fraLL) { const g = walkMinsTo(valgt.fraLL); valgt = { ...valgt, gangMin: g ? g.mins : null, gangKilde: g ? g.src : null }; }
  const inn = { nå, posisjon, sanntid: lesSanntid(nå), discover: discoverFakta(nå), valgt, jny, fase, fremdrift, ombord: null, avstigningBekreftet: false, hypotese: null, søk: lokal.søk || '' };
  const situasjon = { nå, valgt: !!valgt, aktiv: !!jny, fase: fase ? fase.fase : null, ombord: null, bevegelse: 'unknown', posisjon, sanntid: inn.sanntid, avstigningBekreftet: false, hypotese: null };
  return { inn, situasjon };
}

// ── kartfakta (geometri; posisjonen er IKKE med i kartets tema) ───────────────
export function kartFakta(nå, modell, valgt = null) {
  const du = state.homeLL ? { lat: state.homeLL.lat, lon: state.homeLL.lon, acc: state.posAcc, grå: lesPosisjon(nå).grå } : null;
  const jny = state.jny, l0 = jny && jny.legs && jny.legs[0], formler = ((jny && jny.legs) || []).map(l => l.shape ? decodePolyline(l.shape) : null).filter(Boolean);
  const f = { du, stopp: [], gange: null, formler, mål: jny && Number.isFinite(jny._toLat) ? { lat: jny._toLat, lon: jny._toLon, navn: jny.dest } : null };
  const d = discoverFakta(nå);
  f.stopp = d.stopp.map(s => ({ navn: s.navn, lat: s.lat, lon: s.lon }));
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
  return { discover: { ...discover, stopp, mot: discover.mot.filter(treffer), hjem: discover.hjem.filter(treffer) }, treff: stopp.reduce((a, s) => a + s.rader.length, 0) };
}

/** Er Reise den åpne visningen? (tikken tegner bare da) */
export function reiseErÅpen() { return state.view === 'reise'; }
/** Fremdriftsstripa (journeyStrip) for den aktive reisen, i et gitt element. Tidsdrevet; skjuler seg selv uten nok data. */
export function tegnStrip(el, nå) { if (el && state.jny) renderReiseStrip(el, state.jny.legs, faseFraLegs(state.jny.legs, nå), nå, null); }
