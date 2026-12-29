/**
 * STEDVALIDERING FOR MØTEPLANLEGGEREN (v1.218.769). Ren logikk, ingen DOM: visningen og testene bruker de samme funksjonene (én definisjon).
 * Bakgrunn: dagens skjema tok første geokodertreff uten å si hva det valgte, ignorerte «eget møtested» stille når det ikke fantes, og slo «fant ikke» og «nettfeil» sammen.
 * «Si hva du ikke vet»: ukjent (feilet) er ikke det samme som ingen (søket svarte tomt).
 */
import { haver } from '../haversine.js';

export const MIN_TEGN = 3, MAKS_TEGN = 120, KLYNGE_M = 300, SAMME_M = 200, MAKS_ALTERNATIVER = 3;
/** Norge med margin (Enturs dekning). */
export const NORGE = { latMin: 57.5, latMaks: 71.5, lonMin: 4, lonMaks: 31.5 };

/** @returns { ok:true, tekst } | { feil:'tom'|'kort'|'lang'|'tegn' } */
export function sjekkTekst(tekst) {
  const t = String(tekst == null ? '' : tekst).trim();
  if (!t) return { feil: 'tom' };
  if (/[\u0000-\u001f\u007f]/.test(t)) return { feil: 'tegn' };
  if (t.length < MIN_TEGN) return { feil: 'kort' };
  if (t.length > MAKS_TEGN) return { feil: 'lang' };
  return { ok: true, tekst: t };
}
export const FEILTEKST = Object.freeze({
  tom: 'Skriv et sted eller en adresse', kort: 'Skriv minst ' + MIN_TEGN + ' tegn', lang: 'For lang tekst (maks ' + MAKS_TEGN + ' tegn)', tegn: 'Teksten har tegn appen ikke kan søke på',
});

export const utenforDekning = p => !(p && p.lat >= NORGE.latMin && p.lat <= NORGE.latMaks && p.lon >= NORGE.lonMin && p.lon <= NORGE.lonMaks);
export const samme = (a, b) => !!a && !!b && haver(a.lat, a.lon, b.lat, b.lon) < SAMME_M;

/** Treff som ligger innen KLYNGE_M fra et tidligere treff er samme sted (geokoderen gir ofte flere rader per sted). Rekkefølgen beholdes. */
export function klynger(treff) {
  const ut = [];
  for (const t of treff || []) {
    if (!t || !Number.isFinite(t.lat) || !Number.isFinite(t.lon)) continue;
    if (ut.every(u => haver(u.lat, u.lon, t.lat, t.lon) >= KLYNGE_M)) ut.push(t);
  }
  return ut;
}

/** GeolocationPositionError.code → klartekst (avslått ≠ utilgjengelig ≠ for lang tid). */
export function posisjonsFeil(kode) {
  return kode === 1 ? 'avslått (gi appen tilgang til posisjon, eller skriv et sted)' : kode === 2 ? 'posisjonen er utilgjengelig akkurat nå' : kode === 3 ? 'det tok for lang tid å finne posisjonen' : 'posisjonen kunne ikke hentes';
}

const _cache = new Map();
export function _nullstillStedCache() { _cache.clear(); }
/**
 * @param søk async (tekst) → [{label, lat, lon}]  (appen: geocodePlace)
 * @returns { status:'ok'|'ingen'|'feil'|'utenfor'|'ugyldig', valgt?, alternativer?, feil? }
 */
export async function løsSted(tekst, { søk }) {
  const s = sjekkTekst(tekst);
  if (!s.ok) return { status: 'ugyldig', feil: s.feil };
  const nøkkel = s.tekst.toLowerCase();
  if (_cache.has(nøkkel)) return _cache.get(nøkkel);
  let treff;
  try { treff = await søk(s.tekst); } catch { return { status: 'feil' }; }   // ikke bufret: nettfeil kan gå over
  const k = klynger(treff);
  let ut;
  if (!k.length) ut = { status: 'ingen' };
  else if (utenforDekning(k[0])) ut = { status: 'utenfor', valgt: k[0] };
  else ut = { status: 'ok', valgt: k[0], alternativer: k.slice(1).filter(x => !utenforDekning(x)).slice(0, MAKS_ALTERNATIVER) };
  _cache.set(nøkkel, ut);
  return ut;
}

/** Statuslinjen under feltet: { tone:'ok'|'feil', tekst }. `tekst` er det brukeren leser; `valgt.label` er det appen forstod. */
export function statusTekst(res, innTekst = '') {
  if (!res) return null;
  if (res.status === 'ugyldig') return { tone: 'feil', tekst: FEILTEKST[res.feil] };
  if (res.status === 'ingen') return { tone: 'feil', tekst: 'Fant ikke «' + String(innTekst).trim() + '». Sjekk stavemåten, eller prøv en adresse.' };
  if (res.status === 'feil') return { tone: 'feil', tekst: 'Kunne ikke søke nå (nettet svarte ikke). Prøv igjen.' };
  if (res.status === 'utenfor') return { tone: 'feil', tekst: 'Dette ser ut til å være utenfor Norge (' + (res.valgt && res.valgt.label || 'ukjent sted') + '). Reiseplanleggeren dekker bare Norge.' };
  return { tone: 'ok', tekst: '✓ ' + (res.valgt.label || 'sted funnet') };
}
