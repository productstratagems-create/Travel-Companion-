/**
 * AVSTIGNINGEN SOM SIER HVA DEN IKKE VET (v1.218.752). Jobbover og hjemover skal vise «Av: …». Når avstigningen mangler, leses stillhet som «alt er i orden».
 * Én definisjon av tilstandene og ordlyden; ren (ingen api/ui). Sier hva usikkerheten betyr for valget, ikke hvordan søket gikk.
 */
export const LETER_FORSINKELSE_MS = 1500;   // «leter» vises først etter dette, så korte søk ikke blafrer
const STED = { jobb: ['mot jobb', 'til jobb'], hjem: ['hjemover', 'hjem'] };

/**
 * @param {{retning:string, harForetrukket:boolean, søkFinnes:boolean, v:object|null, kjent:boolean, ventetMs:number}} o
 * @returns {{tilstand:'ingen-sted'|'leter'|'ingen-reise'|'annen-tur', tekst:string}|null} null = kjent avstigning, eller ikke jobb/hjem, eller for tidlig å si «leter»
 */
export function avstigningTilstand({ retning, harForetrukket, søkFinnes, v, kjent, ventetMs = 0 }) {
  const s = STED[retning];
  if (!s || kjent) return null;
  if (!harForetrukket) return { tilstand: 'ingen-sted', tekst: 'Velg hvor du går av ' + s[0] };
  if (!søkFinnes) return ventetMs >= LETER_FORSINKELSE_MS ? { tilstand: 'leter', tekst: 'Leter etter hvor du går av …' } : null;
  if (!v || !v.anbefalt || v.status === 'ingen-data' || v.status === 'foretrukket-uten-reise') return { tilstand: 'ingen-reise', tekst: 'Fant ingen reise ' + s[1] + ' herfra' };
  return { tilstand: 'annen-tur', tekst: 'Vet ikke hvor denne går av ' + s[0] };
}
