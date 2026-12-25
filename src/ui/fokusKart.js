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

/** Hovedstoppets markør/lapp skjules når anbefalingen går fra et ANNET stopp (det tegnes som anbefalt stopp): kort og kart sier da det samme. */
export const fokusSkjulHoved = (aktiv, anbefalt, stopp) => !!(aktiv && anbefalt && stopp && anbefalt.stoppId !== stopp.id);
