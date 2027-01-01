/**
 * FELLES SYMBOLSPRÅK PÅ KARTENE (v1.218.830): Reisekort og Avgangsdetaljer tegnet «hvor går jeg av» og «målet» med hvert sitt ord («av her · Navn» mot «AV · plattform X», og «Destinasjon» som gjetning). Her står ordene ÉN gang. Ren, ingen domeneimport.
 */
export const AV_ORD = 'av her';
/** Lappen ved avstigningen: «av her · Navn[ · plattform X]». */
export function avLappTekst(navn, { plattform } = {}) {
  const n = String(navn || '').trim();
  return AV_ORD + (n ? ' · ' + n : '') + (plattform ? ' · plattform ' + plattform : '');
}
/** Lappen ved målet: navnet, ellers ingenting (aldri et oppdiktet ord). */
export function målLappTekst(navn) {
  const n = String(navn || '').trim();
  return n || null;
}
