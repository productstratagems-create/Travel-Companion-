/**
 * STEDER VED ET STOPP (v1.218.576): butikker, kafeer, restauranter … innen gangavstand fra ET stopp (orientering: «kan jeg se skiltene?», og bruk: stedet kan være målet).
 * Overpass (OpenStreetMap), samme spørring som `api/places.js`; ingen nøkkel. Strenge grenser: radius (standard 250 m), tak per svar, ÉN henting per stopp og gruppesett,
 * cachet i et døgn (feil i 60 s, så ny prøve). Svaret sier `ok` / `tom` / `feil` — feil er ikke tom (AGENTS.md: si hva du ikke vet). Aldri per tikk; kalleren styrer når.
 * IKKE verifisert mot ekte Overpass fra sandkassen; spørringssyntaksen er den samme som appen bruker i dag.
 */
import { fetchOverpassAround } from './places.js';
import { kategorierFor, gruppeAv } from '../stedsgrupper.js';

export const STEDER_RADIUS_M = 250;
export const STEDER_MAKS = 40;
export const STEDER_CACHE_MS = 24 * 3600000;
export const STEDER_FEIL_MS = 60000;
const _cache = new Map();

export const stederNøkkel = (stopp, ider) => (stopp && stopp.id ? stopp.id : '') + '|' + [...(ider || [])].sort().join(',');
/** Siste kjente svar (eller null) uten å hente. */
export function stederCache(stopp, ider, nå = Date.now()) {
  const v = _cache.get(stederNøkkel(stopp, ider));
  if (!v) return null;
  return nå - v.t < (v.status === 'feil' ? STEDER_FEIL_MS : STEDER_CACHE_MS) ? v : null;
}
/** Treffene som markørdata: gruppe, dedupet på osmId/navn, nærmest først, tak. Ren. */
export function stederTilListe(rå, ider) {
  const ønsket = new Set(ider || []), sett = new Set(), ut = [];
  for (const p of (rå || []).slice().sort((a, b) => (a.dist || 0) - (b.dist || 0))) {
    const g = gruppeAv(p.amenity);
    if (!g || !ønsket.has(g) || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const k = p.osmId || (p.name + '|' + p.lat.toFixed(4));
    if (sett.has(k)) continue; sett.add(k);
    ut.push({ ...p, gruppe: g });
    if (ut.length >= STEDER_MAKS) break;
  }
  return ut;
}
/** Henter (og cacher) stedene. `hent` kan byttes i tester. */
export async function hentStederVedStopp(stopp, ider, { radius = STEDER_RADIUS_M, hent = fetchOverpassAround, nå = Date.now() } = {}) {
  if (!stopp || !Number.isFinite(stopp.lat) || !Number.isFinite(stopp.lon) || !(ider || []).length) return { status: 'tom', steder: [], t: nå };
  const k = stederNøkkel(stopp, ider), c = stederCache(stopp, ider, nå);
  if (c) return c;
  let v;
  try {
    const rå = await hent(stopp.lat, stopp.lon, kategorierFor(ider), radius);
    const steder = stederTilListe(rå, ider);
    v = { status: steder.length ? 'ok' : 'tom', steder, t: nå };
  } catch { v = { status: 'feil', steder: [], t: nå }; }
  _cache.set(k, v);
  return v;
}
export function _tømStederCache() { _cache.clear(); }
