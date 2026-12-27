// «Når ble avgangene hentet?» — én definisjon for Auto og Reise (trinn 4, v1.218.461). «Si hva du ikke vet»: frakoblet og gammelt sies høyt, ikke som stillhet. Ren.
import { clk, varighetTekst } from './ui/fmt.js';
export const OPPDATERT_GAMMEL_MIN = 3;
/** @returns {{tekst:string, gammel:boolean}|null} null når hentetid er ukjent (ingenting påstås). */
export function oppdatertTekst(hentetMs, nå, påNett = true) {
  if (!Number.isFinite(hentetMs)) return null;
  const alder = Math.floor((nå - hentetMs) / 60000);
  if (!påNett) return { tekst: 'frakoblet · tidene er fra ' + clk(hentetMs), gammel: true };
  if (alder >= OPPDATERT_GAMMEL_MIN) return { tekst: 'oppdatert for ' + varighetTekst(alder) + ' siden · trykk ↻', gammel: true };
  return { tekst: 'oppdatert ' + clk(hentetMs), gammel: false };
}
