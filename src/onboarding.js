/**
 * ONBOARDING FOR DEN SOM FÅR LENKEN PÅ SMS (v1.218.334). Rene tekster og regler — ingen state, DOM eller nett.
 *
 * IKKE VERIFISERT PÅ EKTE TELEFONER: plattformdeteksjon er heuristikk på user-agent, og stegene for å slå på stedstjenester
 * følger vanlig iOS/Android-oppsett (menynavn endres mellom versjoner og nettlesere). Teksten lover derfor ikke noe annet enn «slik er det vanligvis».
 */

/** 'ios' | 'android' | 'annet'. iPadOS 13+ melder seg som Mac med berøring (`berøring` > 1). */
export function plattform(ua, berøring = 0) {
  const s = String(ua || '');
  if (/iPhone|iPad|iPod/i.test(s) || (/Macintosh/i.test(s) && Number(berøring) > 1)) return 'ios';
  if (/Android/i.test(s)) return 'android';
  return 'annet';
}

/** Kort steg-for-steg for å slå på stedstjenester igjen. Ærlig om at menynavn varierer. */
export function stedstjenesteSteg(p) {
  if (p === 'ios') return 'På iPhone: Innstillinger → Personvern og sikkerhet → Stedstjenester → velg nettleseren din (Safari) → «Mens du bruker appen». Last siden på nytt etterpå.';
  if (p === 'android') return 'På Android: trykk på lås-/innstillingsikonet ved adressen → Tillatelser → Posisjon → Tillat. Last siden på nytt etterpå.';
  return 'Slå på posisjon for denne siden i nettleserens innstillinger, og last siden på nytt.';
}

/** Nøkkelen som husker at velkomstlinjen er vist (nivå 1, følger profilen). */
export const VELKOMMEN_KEY = 't.velkommenSett';

/** Nøkler som bare finnes hos den som har brukt appen før (historikk, favoritter, svar). */
export const BRUKT_NØKLER = Object.freeze(['t.smartHist', 't.dep', 't.dest', 't.favs', 't.recentDests', 't.fasteStoppAvvist', 't.spurtDag', 't.posForklart', 't.linjeSvar']);
/** Har denne profilen aldri brukt appen? `hent(nøkkel)` leser lageret. Eksisterende brukere skal ikke få en velkomstlinje etter en oppdatering. Ren. */
export function erNyBruker(hent) {
  try { return !BRUKT_NØKLER.some(k => { const v = hent(k); return v != null && v !== '' && v !== '[]' && v !== '{}'; }); } catch { return true; }
}
