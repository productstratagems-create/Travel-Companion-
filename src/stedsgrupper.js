/**
 * STEDER VED STOPPET: GRUPPENE (v1.218.576). Seks grupper i stedet for 25 kategorier — den som skrur laget av/på ser kaffe, mat, bar, dagligvare, butikker og kultur.
 * Én definisjon: gruppene peker på kategoriene i src/api/places.js (Geoapify-/OSM-kategorier), og både kartlaget og fold-chipsene leser denne filen.
 * Valget er globalt og lagret (`t.stederGrupper`); ingen valgt = laget er av. Ren bortsett fra lagringen.
 */
import { storage } from './storage.js';

export const STEDER_NØKKEL = 't.stederGrupper';
export const STEDSGRUPPER = Object.freeze([
  { id: 'kaffe', label: 'Kaffe & bakst', kort: 'kaffe', emoji: '☕', kat: ['catering.cafe', 'catering.bakery'] },
  { id: 'mat', label: 'Mat', kort: 'mat', emoji: '🍽', kat: ['catering.restaurant', 'catering.fast_food', 'catering.ice_cream'] },
  { id: 'bar', label: 'Bar & pub', kort: 'bar', emoji: '🍺', kat: ['catering.bar', 'catering.pub', 'catering.biergarten'] },
  { id: 'dagligvare', label: 'Dagligvare & apotek', kort: 'dagligvare', emoji: '🛒', kat: ['commercial.supermarket', 'commercial.convenience', 'healthcare.pharmacy'] },
  { id: 'butikker', label: 'Butikker', kort: 'butikker', emoji: '🛍', kat: ['commercial.clothing', 'commercial.shoes', 'commercial.sport', 'commercial.books', 'commercial.electronics', 'commercial.shopping_mall', 'commercial.department_store', 'commercial.gift', 'commercial.jewelry'] },
  { id: 'kultur', label: 'Kultur', kort: 'kultur', emoji: '🎭', kat: ['entertainment.museum', 'entertainment.cinema', 'entertainment.theatre', 'entertainment.arts_centre', 'education.library'] },
]);
const IDER = new Set(STEDSGRUPPER.map(g => g.id));

/** Gruppen en kategori hører til, eller null. */
export const gruppeAv = cat => (STEDSGRUPPER.find(g => g.kat.includes(cat)) || {}).id || null;
/** Kategoristrengen (kommaseparert) for et sett grupper, i fast rekkefølge. */
export const kategorierFor = ider => STEDSGRUPPER.filter(g => (ider || []).includes(g.id)).flatMap(g => g.kat).join(',');
export const emojiFor = id => (STEDSGRUPPER.find(g => g.id === id) || {}).emoji || '🛍';

/** Stedsvelgeren i grensesnittet (Innstillinger → «steder ved stoppet»): standard synlig; skjult = ingen fold og ingen lag, men gruppevalget huskes. */
export const STEDER_VELGER_NØKKEL = 't.stederVelger';
export function stederVelgerSynlig() { try { return storage.get(STEDER_VELGER_NØKKEL) !== 'av'; } catch { return true; } }
export function settStederVelger(synlig) { try { storage.set(STEDER_VELGER_NØKKEL, synlig ? 'på' : 'av'); } catch { /* */ } }
/** Gruppene som faktisk gjelder: ingen når velgeren er skjult (ellers ville laget stå på uten at noe i grensesnittet viser det). */
export const gjeldendeGrupper = () => (stederVelgerSynlig() ? lesValgteGrupper() : []);

export function lesValgteGrupper() {
  try { const v = JSON.parse(storage.get(STEDER_NØKKEL) || '[]'); return Array.isArray(v) ? v.filter(x => IDER.has(x)) : []; } catch { return []; }
}
export function skrivValgteGrupper(ider) {
  try { storage.set(STEDER_NØKKEL, JSON.stringify(STEDSGRUPPER.map(g => g.id).filter(id => (ider || []).includes(id)))); } catch { /* */ }
}
/** Trykk på en chip: på/av for én gruppe. Ren. */
export function veksleGruppe(valgte, id) {
  const s = new Set(valgte || []); if (s.has(id)) s.delete(id); else if (IDER.has(id)) s.add(id);
  return STEDSGRUPPER.map(g => g.id).filter(x => s.has(x));
}
/** «kaffe, mat» — tom når laget er av. Ren. */
export const stederOppsummering = valgte => STEDSGRUPPER.filter(g => (valgte || []).includes(g.id)).map(g => g.kort).join(', ');
