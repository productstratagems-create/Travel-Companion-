/** Tid i Europe/Oslo (ren). Maskinen kan stå i UTC: alt som leser «dag» og «klokkeslett» går gjennom disse. */
import { MIN } from './konstanter.js';

const OSLO = 'Europe/Oslo';
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: OSLO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
/** Veggtid i Oslo for et tidspunkt: { år, mnd, dag, time, min, sek, ukedag } der ukedag er 0 = mandag … 6 = søndag. */
export function osloDeler(ms) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).filter(x => x.type !== 'literal').map(x => [x.type, +x.value]));
  return { år: p.year, mnd: p.month, dag: p.day, time: p.hour, min: p.minute, sek: p.second, ukedag: (new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() + 6) % 7 };
}
export const osloKlokke = ms => (Number.isFinite(ms) ? new Date(ms).toLocaleTimeString('nb-NO', { timeZone: OSLO, hour: '2-digit', minute: '2-digit' }) : '–');
export const osloDato = ms => new Date(ms).toLocaleDateString('sv-SE', { timeZone: OSLO });
/** Oslo-veggtid → ms (to runder, for sommertid). */
export function osloMs(år, mnd, dag, time = 0, min = 0) {
  const mål = Date.UTC(år, mnd - 1, dag, time, min);
  let ms = mål;
  for (let i = 0; i < 2; i++) { const p = osloDeler(ms); ms -= Date.UTC(p.år, p.mnd - 1, p.dag, p.time, p.min) - mål; }
  return ms;
}
/** Neste lørdag (etter `nå`, Oslo-dag) som { dato, tidligst, senest }. */
export function nesteLørdag(nå, fra = [10, 0], til = [20, 0]) {
  const d0 = new Date(osloDato(nå) + 'T12:00:00Z');
  const dagerTil = ((6 - d0.getUTCDay()) + 7) % 7 || 7;
  const d = new Date(d0.getTime() + dagerTil * 86_400_000);
  const [å, m, dd] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
  return { dato: `${å}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, tidligst: osloMs(å, m, dd, ...fra), senest: osloMs(å, m, dd, ...til) };
}
export { MIN };
