/**
 * TAKK TIL TJENESTENE (v1.218.711). Tjenestene appen bygger på, og hva de gir deg — varmt, men bare det som er sant. Én definisjon: `logg` binder hver oppføring til tjenestelogg-tabellen
 * (src/api/tjenestelogg.js), og en test krever at alle kalte tjenester står her. Ingen lisens- eller juridiske påstander; teksten er våre egne formuleringer.
 */
import { esc } from './fmt.js';

export const TAKK = Object.freeze([
  { gruppe: 'Trafikk', navn: 'Entur', url: 'https://entur.no', gir: 'Avganger, sanntid, reiseforslag, stoppesteder og kjøretøyposisjoner i hele Norge — selve ryggraden i appen.',
    logg: ['Entur reiseplanlegger', 'Entur geokoder', 'Entur stoppesteder', 'Entur sanntid', 'Entur mobilitet'] },
  { gruppe: 'Kart og rute', navn: 'Kartverket', url: 'https://www.kartverket.no', gir: 'Topografisk kart over hele landet.', logg: ['Kartverket'] },
  { gruppe: 'Kart og rute', navn: 'Geonorge', url: 'https://www.geonorge.no', gir: 'Stedsnavn, kommuner, turløyper og turruter fra de nasjonale kartdataene, og bakkene på veien til stoppet.', logg: ['Geonorge'] },
  { gruppe: 'Kart og rute', navn: 'OpenStreetMap', url: 'https://www.openstreetmap.org', gir: 'Kartdata laget av frivillige over hele verden — grunnlaget for kart, gangruter og mange steder.', logg: ['Overpass'] },
  { gruppe: 'Kart og rute', navn: 'Valhalla', url: 'https://valhalla.github.io/valhalla/', gir: 'Gangruter og gangtid fra deg til stoppet, og trapper underveis.', logg: ['Valhalla'] },
  { gruppe: 'Kart og rute', navn: 'Stadia Maps', url: 'https://stadiamaps.com', gir: 'Det rolige bakgrunnskartet, lyst og mørkt.', logg: ['Kartfliser (Stadia)'] },
  { gruppe: 'Kart og rute', navn: 'OpenRailwayMap', url: 'https://www.openrailwaymap.org', gir: 'Jernbanespor som kartlag.', logg: [] },
  { gruppe: 'Steder og opplevelser', navn: 'Geoapify', url: 'https://www.geoapify.com', gir: 'Steder ved stoppet: kaffe, mat, butikker og kultur.', logg: ['Geoapify'] },
  { gruppe: 'Steder og opplevelser', navn: 'Wikipedia og Wikimedia Commons', url: 'https://www.wikipedia.org', gir: 'Omtale og bilder av severdigheter og opplevelser.', logg: ['Wikipedia/Commons'] },
  { gruppe: 'Steder og opplevelser', navn: 'Wikidata', url: 'https://www.wikidata.org', gir: 'Åpne fakta om steder og severdigheter.', logg: ['Wikidata'] },
  { gruppe: 'Steder og opplevelser', navn: 'Miljødirektoratet', url: 'https://www.miljodirektoratet.no', gir: 'Kartlagte friluftsområder.', logg: ['Miljødirektoratet'] },
  { gruppe: 'Steder og opplevelser', navn: 'Mattilsynet', url: 'https://www.mattilsynet.no', gir: 'Smilefjes for spisesteder.', logg: ['Mattilsynet'] },
  { gruppe: 'Vær og sykkel', navn: 'Open-Meteo', url: 'https://open-meteo.com', gir: 'Været der du er, så du vet hva du bør ha på deg.', logg: ['Open-Meteo'] },
  { gruppe: 'Vær og sykkel', navn: 'Oslo Bysykkel', url: 'https://oslobysykkel.no', gir: 'Bysykkelstasjoner og ledige sykler.', logg: ['Oslo Bysykkel'] },
]);

export const TAKK_INGRESS = 'Reisefølge bygger på åpne data og tjenester andre har lagt ned arbeid i. Her er de, og hva de gir deg.';

/** Innholdet i modalen. Ren; alt escapes, og lenker åpnes i ny fane uten å gi videre noe om oss. */
export function takkHtml(liste = TAKK) {
  const grupper = [...new Set(liste.map(t => t.gruppe))];
  return '<p class="takk-ingress">' + esc(TAKK_INGRESS) + '</p>' + grupper.map(g => '<div class="takk-gruppe">' + esc(g) + '</div>' + liste.filter(t => t.gruppe === g).map(t =>
    '<div class="takk-rad"><b>' + esc(t.navn) + '</b><span class="takk-gir">' + esc(t.gir) + '</span><a class="takk-lenke" href="' + esc(t.url) + '" target="_blank" rel="noopener noreferrer">besøk ' + esc(t.navn) + '</a></div>').join('')).join('');
}
