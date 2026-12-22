/**
 * AVSTIGNINGSREGNSKAP (v1.218.637, docs/beslutningsmotor.md §5 steg 3): et MÅLEINSTRUMENT, som anbefalingsregnskapet. Hver gang appen slipper turlåsen (du gikk av), avgjør `observertAvstigning` (src/avstigningsUtfall.js) hvor du sannsynligvis gikk av,
 * en liten stund etterpå (så sporet har en gange-hale å lese), og denne modulen lager posten. Endrer, påvirker eller kalibrerer ingenting; ingen terskel, rangering eller visning leser den.
 * Hva den måler: (1) hvor ofte avstigningen er `ukjent` (signalene er for tynne), (2) om den nye avgjørelsen er ENIG med den eksisterende (`lærAvstigning`, api/avstigning.js) — to uavhengige målemetoder, som er det eneste vi kan sjekke uten fasit.
 * IKKE en sammenligning med en anbefalt avstigning: appen lagrer ikke hvilken avstigning som ble vist for en tur (eget ja om det skal lagres).
 * Ren: ingen state, DOM, lagring eller klokke. Posten har stoppnavn og avstand, aldri koordinater eller spor.
 */
import { observertAvstigning, avstigningsUtfall } from './avstigningsUtfall.js';

export const AV_MAKS_POSTER = 100;
export const AV_LAGRING_DAGER = 90;
export const AV_VENT_MS = 100_000;   // HYPOTESE: så lenge etter slippet vi venter før vi leser sporet (20 s mellom fikser i det lange sporet → 3–4 gange-fikser)

/** Turens stopp med anløpstid, fra kallet låsen følger. Ren. */
export function stoppMedTid(k) {
  return ((k && k.call && k.call.serviceJourney && k.call.serviceJourney.estimatedCalls) || []).map(c => {
    const q = c.quay || {}, sp = q.stopPlace || {};
    const tid = Date.parse(c.expectedArrivalTime || c.aimedArrivalTime || c.expectedDepartureTime || c.aimedDepartureTime || '');
    return { id: sp.id || null, name: sp.name || q.name || null, lat: Number.isFinite(sp.latitude) ? sp.latitude : q.latitude, lon: Number.isFinite(sp.longitude) ? sp.longitude : q.longitude, ...(Number.isFinite(tid) ? { tid } : {}) };
  }).filter(s => s.name && Number.isFinite(s.lat) && Number.isFinite(s.lon));
}

const nøkkel = s => (s && (s.id || (s.name && String(s.name).trim().toLowerCase()))) || null;

/**
 * Posten for én avstigning, eller null når det ennå ikke er tid (venter AV_VENT_MS) eller turen ikke er identifiserbar.
 * @param {{k:object, hendelse:string, spor:Array, slippTid:number, nå:number, lært?:{id,name}|null, anbefalt?:{id,name}|null}} inn  `lært` = det eksisterende stoppet (lærAvstigning), eller null/undefined; `anbefalt` = avstigningen appen viste for denne turen (src/avstigningsanbefaling.js), eller null = ingen anbefaling vist
 */
export function vurderAvstigning({ k, hendelse, spor, slippTid, nå, lært = null, anbefalt = null } = {}) {
  if (!k || !Number.isFinite(slippTid) || !Number.isFinite(nå) || nå < slippTid + AV_VENT_MS) return null;
  const sj = k.call && k.call.serviceJourney;
  const turId = (sj && sj.id) || k.nøkkel || null;
  if (!turId) return null;
  const fikser = (spor || []).filter(f => f && Number.isFinite(f.at) && f.at <= slippTid + AV_VENT_MS);   // aldri en senere tur etter slippet
  const o = observertAvstigning({ stopp: stoppMedTid(k), spor: fikser });
  const a = nøkkel(lært), b = nøkkel(o.stopp);
  const anb = anbefalt && (anbefalt.id || anbefalt.name) ? { id: anbefalt.id || null, name: anbefalt.name || null } : null;
  const u = anb ? avstigningsUtfall({ stopp: stoppMedTid(k), spor: fikser, anbefalt: anb }) : null;
  return { id: turId + '|' + slippTid, turId, linje: k.linje || '', hendelse: String(hendelse || ''), tid: slippTid,
    kategori: o.kategori, stopp: o.stopp, konfidens: o.konfidens, signaler: o.signaler, grunn: o.grunn || null,
    enigMedLåsen: a && b ? a === b : null,
    anbefalt: anb, utfall: u ? u.kategori : null };
}

/** Legger posten til (samme id oppdaterer), tak AV_MAKS_POSTER. Ren. */
export function leggTilAv(logg, post) {
  if (!post) return logg;
  const l = Array.isArray(logg) ? logg : [];
  const i = l.findIndex(p => p.id === post.id);
  return (i >= 0 ? l.map((p, j) => (j === i ? post : p)) : [...l, post]).slice(-AV_MAKS_POSTER);
}

/** Fjerner poster eldre enn AV_LAGRING_DAGER. Ren. */
export function ryddAv(logg, nå) {
  const fra = nå - AV_LAGRING_DAGER * 86_400_000, l = Array.isArray(logg) ? logg : [];
  const ut = l.filter(p => p && p.tid >= fra);
  return ut.length === l.length ? logg : ut;
}

/** Tellinger for senere lesing (vises ikke i dag): observert, ukjent, og enighet med den eksisterende metoden der begge har svart. Ren. */
export function sammendragAv(logg, nå, dager = 30) {
  const fra = nå - dager * 86_400_000, l = (logg || []).filter(p => p && p.tid >= fra);
  const med = l.filter(p => p.enigMedLåsen != null);
  return { antall: l.length, observert: l.filter(p => p.kategori === 'observert').length, ukjent: l.filter(p => p.kategori === 'ukjent').length,
    sammenlignet: med.length, enige: med.filter(p => p.enigMedLåsen).length,
    // Fulgte du anbefalingen? (v1.218.644) Bare turer der en anbefalt avstigning faktisk ble vist.
    fulgt: l.filter(p => p.utfall === 'fulgt-sannsynlig').length, annet: l.filter(p => p.utfall === 'annet-sannsynlig').length,
    ukjentMedAnbefaling: l.filter(p => p.utfall === 'ukjent').length, utenAnbefaling: l.filter(p => p.utfall == null).length };
}
