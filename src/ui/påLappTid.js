/**
 * GANGTIDEN STÅR I PÅ-LAPPEN (v1.218.822). Samme regel som Reisekort: gangtiden står ved stoppet («Mortensrud · 12 min»), ikke som pille på streken (`GANG_PILLE_PÅ` er av, v1.218.234). Avgangsdetaljene hadde gangen som prikker uten tall; tallet sto bare i teksten over kartet. Ren: gir teksten som føyes til PÅ-lappen, eller ''.
 *
 * @param {{mins:number}|null} gang  gangen til påstigningen (`_selGang`)
 * @param {boolean} gangGjelder      at gangen er det du skal gjøre nå (ikke i fart, ikke grå posisjon, ikke avgått)
 * @param {function} tekst           varighetTekst
 */
export function påLappTid(gang, gangGjelder, tekst) {
  if (!gangGjelder || !gang || !Number.isFinite(gang.mins) || gang.mins < 1) return '';
  return ' · ' + tekst(gang.mins);
}
