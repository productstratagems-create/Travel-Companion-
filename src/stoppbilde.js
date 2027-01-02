/**
 * BILDE AV STOPPET I GANGRUTA (v1.218.843) — reglene. Rene funksjoner; ingen DOM, ingen nett.
 *
 * Kartet sier hvor du skal gå; bildet sier hva du skal se etter. Lista
 * (`public/data/stoppbilder.json`, bygget av scripts/bygg-stoppbilder.mjs)
 * har bare bilder som er sett og godkjent ett for ett: et feil bilde er verre
 * enn ingen. De fleste busstopp har ingen, og da sies ingenting.
 */

/** Så nær stoppet (gangvei igjen) at det du ser foran deg kan være det på bildet. */
export const BILDE_FRA_M = 200;

/**
 * Stoppet du skal gå PÅ ved, som NSR-id. Plattformens eget stoppested, aldri
 * det overordnede: «Nationaltheatret» er både T-bane, tog og buss, og et bilde
 * av T-baneinngangen er feil bilde for den som skal med bussen.
 */
export function påstigningsId(dep, dir) {
  if (!dep) return null;
  const sted = q => (q && q.stopPlace && q.stopPlace.id) || null;
  if (dep._rekkLengerNed) return dep._rekkLengerNed.stopp.id || null;
  const q = dep.quay, kall = (dep.serviceJourney && dep.serviceJourney.estimatedCalls) || [];
  const samme = q && q.id ? kall.find(c => c && c.quay && c.quay.id === q.id) : null;
  return sted(q) || sted(samme && samme.quay) || (dep._fra && dep._fra.id) || (dir && dir.stopId) || null;
}

/** Filnavnet på Commons for stoppet, eller null. `liste`: { '<nsr-nummer>': filnavn }. */
export function bildeFor(liste, id) {
  const nr = /^NSR:StopPlace:(\d+)$/.exec(id || '');
  return (nr && liste && Object.hasOwn(liste, nr[1]) && liste[nr[1]]) || null;
}

/**
 * Skal bildet stå nå? Fra 200 m, og så til du er framme: et bilde som kommer og
 * går når avstanden vipper rundt grensa, er uro. Uten fersk posisjon vet vi
 * ikke om du er nær, og da står det ikke.
 */
export function visBilde({ restM, fersk, sto }) {
  return !!fersk && (!!sto || (Number.isFinite(restM) && restM <= BILDE_FRA_M));
}
