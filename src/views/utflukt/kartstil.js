/** KARTSTIL for Utflukt-kartet: «standard» (grunnkartet) eller «topo» (Kartverkets topografiske kart oppå). Ren lagring i `t.utfluktKartstil` (følger profilen via ALL_KEYS). */
import { storage } from '../../storage.js';

export const KARTSTIL = Object.freeze(['standard', 'topo']);
const NØKKEL = 't.utfluktKartstil';
export function lesKartstil() { try { const v = storage.get(NØKKEL); return KARTSTIL.includes(v) ? v : 'standard'; } catch { return 'standard'; } }
export function settKartstil(stil) { if (!KARTSTIL.includes(stil)) return; try { storage.set(NØKKEL, stil); } catch { /* */ } }
