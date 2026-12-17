/**
 * GLOBALT FILTER FOR TRANSPORTMIDLER OG LINJER (v1.218.571). Bestilt med skjermbilde: filteret lå bak en kartknapp, men styrer lista og alle reiseforslag.
 * Nå bor det i kortet (Reisekort/Auto-tavle/Reise), og ÉN definisjon (denne filen) sier hva som er skjult — lagret i de to gamle nøklene
 * (`t.autoKartSkjult` / `t.autoKartSkjulteLinjer`), så brukerens valg overlever. Ren bortsett fra lagringen. Ingen import fra views (ingen sykler).
 */
import { storage } from './storage.js';
import { normMode } from './api/stopCats.js';

export const SKJULT_NØKKEL = 't.autoKartSkjult';
export const LINJE_SKJULT_NØKKEL = 't.autoKartSkjulteLinjer';
export const MODI_NAVN_FILTER = { metro: 'T-bane', tram: 'Trikk', rail: 'Tog', bus: 'Buss', water: 'Båt' };

/** Transportmiddelet filteret bruker (ÉN regel for kart, liste og reiseforslag). */
export const modusFor = m => normMode(m) || 'bus';
/** Én nøkkel for en linje: id, ellers nummeret. */
export const linjeNøkkelFor = (id, kode) => id || (kode != null ? 'kode:' + kode : null);

const les = n => { try { return new Set(JSON.parse(storage.get(n) || '[]')); } catch { return new Set(); } };
export const lesSkjulteModi = () => les(SKJULT_NØKKEL);
export const lesSkjulteLinjer = () => les(LINJE_SKJULT_NØKKEL);
export function skrivFilter(modi, linjer) {
  try { storage.set(SKJULT_NØKKEL, JSON.stringify([...modi])); storage.set(LINJE_SKJULT_NØKKEL, JSON.stringify([...linjer])); } catch (_) { /* */ }
}
export const nullstillFilter = () => skrivFilter([], []);
export const filterAktivt = (modi = lesSkjulteModi(), linjer = lesSkjulteLinjer()) => modi.size > 0 || linjer.size > 0;

/** En reise (Enturs tripPattern) er skjult når NOEN kollektivetappe er et skjult transportmiddel eller en skjult linje. Ren. */
export function reiseSkjult(tp, modi = lesSkjulteModi(), linjer = lesSkjulteLinjer()) {
  if (!tp || !modi || !linjer || (!modi.size && !linjer.size)) return false;
  return (tp.legs || []).some(l => {
    if (!l || !l.mode || l.mode === 'foot') return false;
    const ln = l.serviceJourney && l.serviceJourney.line;
    return modi.has(modusFor(l.mode)) || linjer.has(linjeNøkkelFor(ln && ln.id, ln && ln.publicCode));
  });
}
/** Reiseforslag/rader uten de skjulte. `rader` har `tp`; `tps` er rå tripPatterns. */
export const utenSkjulteReiser = (liste, modi, linjer) => (liste || []).filter(r => !reiseSkjult(r && r.tp ? r.tp : r, modi, linjer));

/** «uten trikk · linje 71 skjult» — tom når ingenting er skjult. Ren. `kodeFor(nøkkel)` gir linjenummer hvis kjent. */
export function filterOppsummering(modi, linjer, kodeFor = () => null) {
  const m = [...(modi || [])].map(x => (MODI_NAVN_FILTER[x] || x).toLowerCase());
  // Ukjent kode (linja finnes ikke i dagens retninger, f.eks. skjult et annet sted): siste del av id-en, «RUT:Line:30» → «30».
  const l = [...(linjer || [])].map(k => kodeFor(k) || String(k).replace(/^kode:/, '').split(':').pop()).filter(Boolean);
  const deler = [];
  if (m.length) deler.push('uten ' + m.join(', '));
  if (l.length) deler.push((l.length === 1 ? 'linje ' : 'linjene ') + l.join(', ') + ' skjult');
  return deler.join(' · ');
}
