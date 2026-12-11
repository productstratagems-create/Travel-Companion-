// Brukerens valg av hva «anbefalt» optimaliserer for (v1.218.459). Eneste stedet som rører lagring; selve rangeringen er ren (anbefaling.js).
import { storage } from './storage.js';
import { OPTIMALISER } from './anbefaling.js';
const OPT_KEY = 't.optimaliser';
export function lesOptimalisering() { try { const v = storage.get(OPT_KEY); return OPTIMALISER.includes(v) ? v : 'tidligst-framme'; } catch { return 'tidligst-framme'; } }
export function lagreOptimalisering(v) { if (v == null) storage.remove(OPT_KEY); else if (OPTIMALISER.includes(v)) storage.set(OPT_KEY, v); }
