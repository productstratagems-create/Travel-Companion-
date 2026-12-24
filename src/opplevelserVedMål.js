/**
 * OPPLEVELSER VED MÅLET (v1.218.678): et lite «easter egg» på avgangsdetaljene. Trykket henter (aldri av seg selv) opplevelsene ved ankomststoppet fra samme kilde som Utflukt
 * (`hentOpplevelser`) og viser inntil fem, nærmeste først, i radens språk. Ingen dom («beste»), og det som ikke er kjent sies: tomt og feil er to ulike setninger.
 * Rene funksjoner; hentingen og tegningen ligger i selected.js.
 */
import { hvaTekst, avstandTekst } from './opplevelser.js';

export const OPP_MAKS = 5;
export const OPP_TEKST = Object.freeze({
  knapp: stedNavn => '✦ ved ' + stedNavn,
  tittel: stedNavn => 'Opplevelser ved ' + stedNavn,
  henter: 'Leter etter opplevelser …',
  tom: stedNavn => 'Fant ingen opplevelser i nærheten av ' + stedNavn + '.',
  feil: 'Kunne ikke hente opplevelser nå — prøv igjen.',
  delvis: 'Ikke alle kilder svarte; lista kan være ufullstendig.',
  utflukt: 'Flere muligheter i Utflukt →',
});

/** Stoppets nøkkel (cache, og målet i panelet): ekte id når den finnes, ellers koordinatene. Én definisjon (v1.218.680). Ren. */
export function stoppNøkkel(s) { return s.id || s.lat.toFixed(4) + ',' + s.lon.toFixed(4); }

/** Ankomststoppet: valgt «går av ved» (id), ellers navnet, ellers siste stopp på turen. Må ha id og koordinat, ellers null (knappen skjules). Ren. */
export function målStopp(stopper, { toStopId = null, toName = '' } = {}) {
  const liste = (stopper || []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (!liste.length) return null;
  const s = (toStopId && liste.find(x => x.id === toStopId)) || (toName && liste.find(x => x.name === toName)) || (toStopId || toName ? null : liste[liste.length - 1]);
  return s ? { id: stoppNøkkel(s), navn: s.name, lat: s.lat, lon: s.lon } : null;
}

/** @param res svaret fra hentOpplevelser (eller null/undefined = feil) @returns {{status:'rader'|'tom'|'feil', rader:Array, delvis:boolean}} Ren. */
export function opplevelserForPanel(res, maks = OPP_MAKS) {
  if (!res || !Array.isArray(res.liste)) return { status: 'feil', rader: [], delvis: false };
  const k = res.status || {}, feilet = ['turrute', 'miljodir', 'wikidata'].filter(x => k[x] === 'feil').length;
  if (feilet === 3) return { status: 'feil', rader: [], delvis: false };
  const rader = res.liste.slice().sort((a, b) => (a.luft ?? Infinity) - (b.luft ?? Infinity)).slice(0, maks)
    .map(o => ({ navn: o.navn, hva: hvaTekst(o), avstand: avstandTekst(o) }));
  return { status: rader.length ? 'rader' : 'tom', rader, delvis: feilet > 0 };
}
