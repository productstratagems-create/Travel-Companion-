/**
 * KARTET I FOKUSVISNING (v1.218.695): i Fokus viser kartet bare det anbefalte — deg, stoppet anbefalingen går fra, gangruta dit og avgangens egen linje. Én definisjon av «hva er relevant her»; auto.js leser den.
 * Ren: ingen DOM, ingen kart. Uten anbefaling, om bord eller i bil-modus er kartet som før («Si hva du ikke vet»: ikke tomt).
 */

/** Skal kartet filtreres? Fokus på + kortformen + en anbefaling + ikke om bord/bil. */
export function fokusKartAktiv({ fokus, reisekort, ombord, bil, anbefalt } = {}) {
  return !!(fokus && reisekort && !ombord && !bil && anbefalt && anbefalt.stoppId);
}

/** Beina som tegnes: bare den anbefalte avgangen (samme minutt). Finnes ingen slik, beholdes alle — et kart uten linje sier ikke hva det ikke vet. */
export function fokusBein(bein, anbefalt) {
  const alle = bein || [];
  if (!anbefalt || !Number.isFinite(anbefalt.ms)) return alle;
  const m = Math.floor(anbefalt.ms / 60000), de = alle.filter(b => Number.isFinite(b.ms) && Math.floor(b.ms / 60000) === m);
  return de.length ? de : alle;
}

/** Hovedstoppets markør/lapp skjules når anbefalingen går fra et ANNET stopp (det tegnes som anbefalt stopp): kort og kart sier da det samme. */
export const fokusSkjulHoved = (aktiv, anbefalt, stopp) => !!(aktiv && anbefalt && stopp && anbefalt.stoppId !== stopp.id);
