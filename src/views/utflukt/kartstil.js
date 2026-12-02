/** KARTSTIL for Utflukt-kartet (standarden følger turtypen, se `kartstilFor`): «standard» (grunnkartet) eller «topo» (Kartverkets topografiske kart oppå). Ren lagring i `t.utfluktKartstil` (følger profilen via ALL_KEYS). */
import { storage } from '../../storage.js';

export const KARTSTIL = Object.freeze(['standard', 'topo']);
const NØKKEL = 't.utfluktKartstil';
/** Brukerens uttrykkelige valg, eller null når hen aldri har valgt (ingen skjult standard). */
export function lesKartstil() { try { const v = storage.get(NØKKEL); return KARTSTIL.includes(v) ? v : null; } catch { return null; } }
/** Kartstilen en tur vises med: brukerens uttrykkelige valg vinner; uten valg er standarden topografisk for natur-turer (turrute/utfartsområde, filteret «natur») og ellers standard. Én definisjon for bryteren og kartet. */
export function kartstilFor(tur, valgt) { return KARTSTIL.includes(valgt) ? valgt : tur && Array.isArray(tur.filter) && tur.filter.includes('natur') ? 'topo' : 'standard'; }
export function settKartstil(stil) { if (!KARTSTIL.includes(stil)) return; try { storage.set(NØKKEL, stil); } catch { /* */ } }
