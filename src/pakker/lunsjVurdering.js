/**
 * LUNSJEGNETHET, POPULARITET OG DATAGRUNNLAG — TRE VURDERINGER, INGEN SCORE (v1.218.744). Ren modul over data appen alt mottar (OSM-tagger via Overpass og Geoapify `datasource.raw`).
 *  - `lunsjegnet`: passer stedet som lunsjstopp for AKKURAT dette stoppet? Kjøkkenet vurderes mot HELE oppholdet (ankomst til ankomst + oppholdMin), ikke bare ankomsten.
 *  - `popularitet`: bare dokumenterte vurderinger (antall). Kapasitet, nettside, reservasjon og antall kilder er fasiliteter og dokumentasjon — de sier lite om etterspørsel og står under `datagrunnlag`.
 *  - `datagrunnlag`: hvor mye vi faktisk vet om stedet.
 * «Har lunsjtilbud» (et generelt tag) er ikke «serverer lunsj nå»: det siste sies aldri. MANGLENDE DATA ER «ukjent», ALDRI «lav». Rangeringen (`lunsj.js`, `planlegg.js`) og arket (`turmodell.js`) leser samme resultat.
 */
import { åpningVedMåltid } from './apning.js';

const MIN = 60000, STOR_VURDERING = 100, GAMMEL_ÅR = 3;
const osloKl = ms => new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo', hourCycle: 'h23' }).format(ms);
const desimal = n => String(n).replace('.', ',');

/** Bare https-lenker vises som meny; innholdet hentes eller tolkes aldri. */
export const trygtMenyUrl = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' && !!x.hostname; } catch { return false; } };

/**
 * Kjøkkenets åpningstid mot hele stoppet. status: 'åpent_hele_stoppet' | 'stenger_for_tidlig' | 'åpner_etter_ankomst' | 'stengt' | 'ukjent'.
 * Samme Oslo-tidstolker som lunsjkontrollen (`apning.js`); uten kjøkkentid er svaret `ukjent` (nøytralt: aldri diskvalifiserende).
 */
export function kjøkkenVedStopp(s, ankomstMs, oppholdMin) {
  if (!s || !s.kitchenHours) return { status: 'ukjent' };
  const dur = Number.isFinite(oppholdMin) && oppholdMin > 0 ? oppholdMin : 1;
  const r = åpningVedMåltid(s.kitchenHours, ankomstMs, dur);
  if (r.status === 'åpen') return { status: 'åpent_hele_stoppet', til: osloKl(r.åpenTilMs) };
  if (r.status === 'stenger-for-tidlig') return { status: 'stenger_for_tidlig', til: osloKl(r.stengerMs), minMangler: Math.max(1, Math.round((ankomstMs + dur * MIN - r.stengerMs) / MIN)) };
  if (r.status === 'stengt') return r.åpnerMs && r.åpnerMs - ankomstMs < dur * MIN ? { status: 'åpner_etter_ankomst', fra: osloKl(r.åpnerMs) } : { status: 'stengt' };
  return { status: 'ukjent' };
}
export const KJØKKEN_MISLIKT = new Set(['stenger_for_tidlig', 'åpner_etter_ankomst', 'stengt']);

const harVurderinger = s => s.vurderinger && Number.isFinite(s.vurderinger.antall) && s.vurderinger.antall > 0;
const sitter = s => (Number.isFinite(s.capacity) && s.capacity > 0) || s.indoorSeating === true || s.outdoor === true;

/** @param s kandidat  @param o { ankomstMs, oppholdMin } */
export function lunsjVurdering(s, { ankomstMs = Date.now(), oppholdMin = 60 } = {}) {
  s = s || {};
  const kj = kjøkkenVedStopp(s, ankomstMs, oppholdMin), lb = [], pb = [], kjent = [];
  if (s.lunch === true) lb.push('har lunsjtilbud'); else if (s.lunch === false) lb.push('serverer ikke lunsj');
  const tekstKj = { åpent_hele_stoppet: 'kjøkkenet er åpent hele stoppet', stenger_for_tidlig: 'kjøkkenet stenger for tidlig', åpner_etter_ankomst: 'kjøkkenet åpner etter ankomst', stengt: 'kjøkkenet er stengt ved ankomst' }[kj.status];
  if (tekstKj) lb.push(tekstKj);
  let nivå = 'ukjent';
  if (s.lunch === false || KJØKKEN_MISLIKT.has(kj.status)) nivå = 'lav';
  else { const pos = (s.lunch === true ? 1 : 0) + (kj.status === 'åpent_hele_stoppet' ? 1 : 0); nivå = pos >= 2 ? 'høy' : pos === 1 ? 'middels' : 'ukjent'; }
  // Popularitet: bare dokumenterte vurderinger
  if (harVurderinger(s)) {
    const n = s.vurderinger.antall; pb.push(n >= STOR_VURDERING ? n + ' vurderinger' : 'få vurderinger (' + n + ')');
    if (Number.isFinite(s.vurderinger.snitt)) pb.push('snittvurdering ' + desimal(s.vurderinger.snitt));   // står for seg
  }
  const pnivå = harVurderinger(s) ? (s.vurderinger.antall >= STOR_VURDERING ? 'sterk' : 'begrenset') : 'ukjent';
  // Datagrunnlag: hva vi vet (også fasilitetsfelt hører hjemme her, ikke i popularitet)
  if (s.lunch != null) kjent.push('lunsj'); if (s.kitchenHours) kjent.push('kjøkkentid'); if (s.rawHours) kjent.push('åpningstid'); if (sitter(s)) kjent.push('sitteplasser');
  if (s.reservation != null) kjent.push('reservasjon'); if (s.menuUrl && trygtMenyUrl(s.menuUrl)) kjent.push('meny'); if (s.cuisine) kjent.push('kjøkkentype');
  let si = kjent.length >= 5 ? 2 : kjent.length >= 3 ? 1 : 0;
  const år = typeof s.sjekket === 'string' ? Number(s.sjekket.slice(0, 4)) : null;
  if (år && new Date(ankomstMs).getFullYear() - år >= GAMMEL_ÅR) { si = Math.max(0, si - 1); kjent.push('sist kontrollert ' + år); }
  return { lunsjegnet: { nivå, kjøkken: kj, belegg: lb }, popularitet: { nivå: pnivå, belegg: pb }, datagrunnlag: { nivå: ['lav', 'middels', 'høy'][si], kjent } };
}

/** Inntil tre korte opplysninger til arket. Sier bare det dataene dekker; tom data gir én ærlig linje. */
export function lunsjFakta(s, o = {}) {
  s = s || {};
  const v = lunsjVurdering(s, o), kj = v.lunsjegnet.kjøkken, f = [];
  if (s.lunch === true) f.push('Har lunsjtilbud');
  if (kj.status === 'åpent_hele_stoppet') f.push('Kjøkkenet er åpent hele lunsjstoppet (til ' + kj.til + ')');
  else if (kj.status === 'stenger_for_tidlig') f.push('Kjøkkenet stenger ' + kj.til + ' – for tidlig for hele stoppet');
  else if (kj.status === 'åpner_etter_ankomst') f.push('Kjøkkenet åpner ' + kj.fra + ' – etter at du kommer');
  else if (kj.status === 'stengt') f.push('Kjøkkenet er stengt når du kommer');
  if (s.outdoor === true) f.push('Har uteservering');
  if (s.reservation === true) f.push('Bord kan reserveres');
  if (harVurderinger(s) && s.vurderinger.antall >= STOR_VURDERING) f.push('Har mange brukervurderinger');
  if (s.menuUrl && trygtMenyUrl(s.menuUrl)) f.push('Meny på nett');
  return f.length ? f.slice(0, 3) : ['Begrenset informasjon tilgjengelig'];
}
