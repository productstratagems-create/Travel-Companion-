/**
 * LUNSJEGNETHET OG POPULARITET — TO VURDERINGER, IKKE EN SCORE (v1.218.743). Ren modul over data appen allerede mottar (OSM-tagger via Overpass og Geoapify `datasource.raw`).
 *  - `lunsjegnet`: passer stedet som lunsjstopp NÅ (serverer lunsj, kjøkkenet åpent ved ankomst, sitteplasser)?
 *  - `popularitet`: etterprøvbare tegn på at stedet er etablert (kapasitet, reservasjon, meny/nettside, flere kilder, og vurderinger bare hvis en kilde har dem).
 *    Et populært sted er ikke nødvendigvis et godt lunsjstopp: de to blandes aldri, og ingen sammensatt tall finnes.
 * MANGLENDE DATA ER «ukjent», ALDRI «lav»: det betyr ikke at stedet er dårlig. Dagens kilder har ingen vurderinger; `vurderinger` er et valgfritt felt for en evt. senere kilde.
 */
import { åpningVedMåltid } from './apning.js';

const NIVÅ_SIKKERHET = ['lav', 'middels', 'høy'];
const STOR_KAPASITET = 40, MANGE_VURDERINGER = 100, GAMMEL_ÅR = 3;
const osloKl = ms => new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo', hourCycle: 'h23' }).format(ms);
const desimal = n => String(n).replace('.', ',');

/** Kjøkkenets åpningstid ved ankomst, tolket av samme (Oslo-tid) tolker som lunsjkontrollen (`apning.js`). null = ingen/uforståelig tid. */
function kjøkken(s, ankomst) {
  if (!s || !s.kitchenHours) return null;
  const r = åpningVedMåltid(s.kitchenHours, +ankomst, 1);
  if (r.status === 'åpen') return { åpent: true, til: osloKl(r.åpenTilMs) };
  if (r.status === 'stenger-for-tidlig') return { åpent: true, til: osloKl(r.stengerMs) };
  return r.status === 'stengt' ? { åpent: false, til: null } : null;
}
const sitter = s => (Number.isFinite(s.capacity) && s.capacity > 0) || s.indoorSeating === true || s.outdoor === true;
const harVurderinger = s => s.vurderinger && Number.isFinite(s.vurderinger.antall) && s.vurderinger.antall > 0;

/** @param s kandidat (felt fra places.js: lunch, kitchenHours, capacity, indoorSeating, outdoor, reservation, menuUrl, website, sources, sjekket, cuisine, rawHours, vurderinger?) */
export function lunsjVurdering(s, { ankomst = new Date() } = {}) {
  s = s || {};
  const kj = kjøkken(s, ankomst), lb = [], pb = [];
  // Lunsjegnethet
  if (s.lunch === true) lb.push('serverer lunsj'); else if (s.lunch === false) lb.push('serverer ikke lunsj');
  if (kj) lb.push(kj.åpent ? 'kjøkkenet er åpent' : 'kjøkkenet er stengt ved ankomst');
  if (sitter(s)) lb.push('sitteplasser');
  let lnivå = 'ukjent';
  if (s.lunch === false || (kj && !kj.åpent)) lnivå = 'lav';
  else { const pos = (s.lunch === true ? 1 : 0) + (kj && kj.åpent ? 1 : 0); lnivå = pos >= 2 ? 'høy' : pos === 1 ? 'middels' : 'ukjent'; }
  // Popularitet: bare det som kan etterprøves
  let tegn = 0;
  if (harVurderinger(s)) {
    const n = s.vurderinger.antall;
    if (n >= MANGE_VURDERINGER) { pb.push(n + ' vurderinger'); tegn += 3; } else pb.push('få vurderinger (' + n + ')');
    if (Number.isFinite(s.vurderinger.snitt)) pb.push('snittvurdering ' + desimal(s.vurderinger.snitt));   // står for seg: løfter hverken popularitet eller lunsjegnethet
  }
  if (Number.isFinite(s.capacity) && s.capacity >= STOR_KAPASITET) { pb.push('kapasitet ' + s.capacity); tegn++; }
  if (s.reservation === true) { pb.push('kan reserveres'); tegn++; }
  if (s.menuUrl || s.website) { pb.push(s.menuUrl ? 'meny på nett' : 'nettside'); tegn++; }
  if ((s.sources || 1) >= 2) { pb.push('finnes i flere kilder'); tegn++; }
  const pnivå = harVurderinger(s) && s.vurderinger.antall >= MANGE_VURDERINGER ? 'sterk' : tegn >= 3 ? 'noe' : pb.length ? 'begrenset' : 'ukjent';
  // Sikkerhet: hvor mye vi faktisk vet; gammel kontroll gir et trinn ned
  const kjent = [s.lunch != null, !!kj || !!s.rawHours, sitter(s), s.reservation != null || !!s.menuUrl, !!s.cuisine].filter(Boolean).length;
  let si = kjent >= 4 ? 2 : kjent >= 2 ? 1 : 0;
  const år = typeof s.sjekket === 'string' ? Number(s.sjekket.slice(0, 4)) : null;
  if (år && ankomst.getFullYear() - år >= GAMMEL_ÅR) { si = Math.max(0, si - 1); lb.push('sist kontrollert ' + år); }
  return { lunsjegnet: { nivå: lnivå, belegg: lb }, popularitet: { nivå: pnivå, belegg: pb }, sikkerhet: NIVÅ_SIKKERHET[si] };
}

/** Inntil tre korte opplysninger til arket, i prioritert rekkefølge. Tom data gir én ærlig linje, aldri «dårlig». */
export function lunsjFakta(s, { ankomst = new Date() } = {}) {
  s = s || {};
  const kj = kjøkken(s, ankomst), f = [];
  if (s.lunch === true) f.push('Serverer lunsj');
  if (kj) f.push(kj.åpent ? (kj.til ? 'Kjøkkenet er åpent til ' + kj.til : 'Kjøkkenet er åpent') : 'Kjøkkenet er stengt når du kommer');
  if (s.outdoor === true) f.push('Har uteservering');
  if (s.reservation === true) f.push('Bord kan reserveres');
  if (harVurderinger(s) && s.vurderinger.antall >= MANGE_VURDERINGER) f.push('Har mange brukervurderinger');
  if (s.menuUrl) f.push('Meny på nett');
  return f.length ? f.slice(0, 3) : ['Begrenset informasjon tilgjengelig'];
}
