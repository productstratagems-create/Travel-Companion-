/**
 * KARTET I FOKUSVISNING (v1.218.695): i Fokus viser kartet bare det anbefalte — deg, stoppet anbefalingen går fra, gangruta dit og avgangens egen linje. Én definisjon av «hva er relevant her»; auto.js leser den.
 * Ren: ingen DOM, ingen kart. Uten anbefaling, om bord eller i bil-modus er kartet som før («Si hva du ikke vet»: ikke tomt).
 */

/** Skal kartet filtreres? Fokus på + kortformen + en anbefaling + ikke om bord/bil. */
export function fokusKartAktiv({ fokus, reisekort, ombord, bil, anbefalt } = {}) {
  return !!(fokus && reisekort && !ombord && !bil && anbefalt && anbefalt.stoppId);
}

/** Beina som tegnes (de går ALLTID fra ankerstoppet): bare den anbefalte avgangens linje, og bare når anbefalingen går fra ankeret. Går den fra et annet stopp, eller ingen bein matcher, tegnes ingen — kartet sier bare det kortet sier. */
export function fokusBein(bein, anbefalt, ankerId) {
  if (!anbefalt || anbefalt.stoppId !== ankerId || !Number.isFinite(anbefalt.ms)) return [];
  const m = Math.floor(anbefalt.ms / 60000);
  return (bein || []).filter(b => Number.isFinite(b.ms) && Math.floor(b.ms / 60000) === m);
}

/** KARTKNAPPEN I FOKUS (v1.218.757): avgang ⇄ ankomst. Ankomst = de siste stoppene på den anbefalte linja inn mot avstigningen/endestoppet. Ingen koordinater eller ingen linje: null — ingenting gjettes. Ren. */
import { ZOOM } from './kartRamme.js';
export const ANKOMST_STOPP = 4;
export function ankomstRamme(linje) {
  const med = (linje || []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  return med.length ? { pts: med.slice(-ANKOMST_STOPP).map(s => [s.lat, s.lon]), maksZoom: ZOOM.NÆRHET } : null;
}
export const nesteSide = side => (side === 'ankomst' ? 'avgang' : 'ankomst');
/** Hva et trykk gjør, eller sier at ankomsten er ukjent. */
export function sideTekst(side, harMål) {
  if (!harMål) return 'ankomst ukjent';
  return side === 'ankomst' ? 'vis avgang' : 'vis ankomst';
}
