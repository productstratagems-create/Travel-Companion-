/**
 * ÅPNINGSTID-LENKER (ren): hva brukeren kan trykke på for å slå opp åpningstiden til et sted med ukjent åpningstid. Én definisjon som sjekkliste, tidslinje og opplevelsesark deler.
 * Bare det vi har: nettside (kun http/https; skjema uten https får https), kart (navn + koordinater, kodet) og telefon (renset). Aldri en lenke med farlig skjema, aldri en gjettet adresse.
 * Appen sender ingenting selv; navn og posisjon går til kartleverandøren først når brukeren trykker.
 * @returns [{ type: 'nettside'|'kart'|'telefon', tekst, href }] i rekkefølgen nettside, kart, telefon.
 */
export const LENKETEKST = Object.freeze({ nettside: 'Nettside', kart: 'Se åpningstid i kart', telefon: 'Ring' });

const nettside = w => {
  if (typeof w !== 'string') return null; const t = w.trim(); if (!t) return null;
  const medSkjema = /^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[a-z0-9.-]+:\d+(\/|$)/i.test(t);   // «sted.no:8080» er en vert med port, ikke et skjema
  try { const u = new URL(medSkjema ? t : 'https://' + t.replace(/^\/\//, '')); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null; } catch { return null; }
};
const telefon = p => { if (typeof p !== 'string') return null; const t = p.split(/[;,]/)[0].replace(/[^\d+]/g, '').replace(/(?!^)\+/g, ''); return t.replace(/\D/g, '').length >= 5 ? t : null; };

/** Én definisjon av kartsøket (navn + koordinater, kodet, 5 desimaler); null uten navn eller gyldige koordinater. Åpningstid-lenken og «Åpne i kartapp» for et sted deler den. */
function kartSøk(navn, lat, lon) {
  if (typeof navn !== 'string' || !navn.trim() || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${navn.trim()} ${+lat.toFixed(5)},${+lon.toFixed(5)}`);
}

export function åpningsLenker({ navn, lat, lon, website, phone } = {}) {
  const ut = [], w = nettside(website), p = telefon(phone);
  if (w) ut.push({ type: 'nettside', tekst: LENKETEKST.nettside, href: w });
  // Koordinater med 5 desimaler (≈1 m): ingen flyttallsstøy i lenken.
  const k = kartSøk(navn, lat, lon); if (k) ut.push({ type: 'kart', tekst: LENKETEKST.kart, href: k });
  if (p) ut.push({ type: 'telefon', tekst: LENKETEKST.telefon, href: 'tel:' + p });
  return ut;
}

/** «Åpne gangruta i kartapp»: Google Maps med fra, til og gange. Bare koordinater (ingen gjetting av adresser); 5 desimaler. null uten gyldige punkter. Kartappen beregner sin egen rute og tid, som kan avvike fra tiden i turen. */
export function gangLenke(fra, til) {
  const ok = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon), f = p => `${+p.lat.toFixed(5)},${+p.lon.toFixed(5)}`;
  if (!ok(fra) || !ok(til)) return null;
  return { type: 'gangrute', tekst: 'Åpne i kartapp', href: 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(f(fra)) + '&destination=' + encodeURIComponent(f(til)) + '&travelmode=walking' };
}

/** «Åpne i kartapp» for et sted på turen (opplevelse eller lunsj): kartsøk på navn + koordinater. null uten begge (ingen gjetting). */
export function stedLenke({ navn, lat, lon } = {}) { const href = kartSøk(navn, lat, lon); return href ? { type: 'sted', tekst: 'Åpne i kartapp', href } : null; }
