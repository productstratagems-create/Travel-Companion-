/** Tidsrammen for søket: valgt dato (Oslo) og starttid, til 20:00 lokal tid. Dagens dato bruker «nå» som tidligste tid hvis starttiden er passert. */
import { osloMs, osloDato } from '../../pakker/tid.js';

export function oppdaterSøkRammer(dato, time, nåMs) {
  const [å, m, d] = dato.split('-').map(Number); let tidligst = osloMs(å, m, d, time, 0); const senest = osloMs(å, m, d, 20, 0);
  if (dato === osloDato(nåMs) && tidligst < nåMs) tidligst = Math.ceil(nåMs / 60000) * 60000;
  return { dato, tidligst, senest };
}
