/**
 * SKJULT FRA HJEM (v1.218.481) — strekninger brukeren har valgt bort fra «Mest brukt» og «Nylige» på Hjem.
 * Nivå 1, «det du har sagt»: ligger til du viser dem igjen, uten samtykkebryter. Rører IKKE vanene eller favorittene
 * (rangeringen i Auto/Rute er uendret); bare Hjem leser listen. Ingen koordinater, bare to stedsnavn.
 */
import { storage } from '../storage.js';
import { strekningsnøkkel } from '../strekningsnøkkel.js';

const KEY = 't.hjemSkjult';
function les() {
  try { const v = JSON.parse(storage.get(KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && typeof x.k === 'string') : []; } catch { return []; }
}
function skriv(l) { try { storage.set(KEY, JSON.stringify(l)); } catch { /* fullt lager */ } }

/** Til Hjem: mengden skjulte nøkler. */
export function skjulteNøkler() { return new Set(les().map(x => x.k)); }
/** Til innstillinger: alt som er skjult, med navn. */
export function skjulteStrekninger() { return les().map(x => ({ nøkkel: x.k, fra: x.fra || '', til: x.til || '' })); }
export function skjulFraHjem(fra, til) {
  const k = strekningsnøkkel(fra, til);
  if (!fra || !til) return false;
  const l = les(); if (l.some(x => x.k === k)) return false;
  l.push({ k, fra: String(fra), til: String(til) }); skriv(l); return true;
}
export function visPåHjem(nøkkel) {
  const l = les(), igjen = l.filter(x => x.k !== nøkkel);
  if (igjen.length === l.length) return false;
  skriv(igjen); return true;
}

/** Lagrede reiser («Dine reiser») skjules med egen nøkkel, så de ikke kolliderer med strekninger (v1.218.500). */
export const reiseNøkkel = id => 'reise:' + id;
export function skjulReiseFraHjem(id, fra, til) {
  if (!id) return false;
  const k = reiseNøkkel(id), l = les(); if (l.some(x => x.k === k)) return false;
  l.push({ k, fra: String(fra || ''), til: String(til || '') }); skriv(l); return true;
}
