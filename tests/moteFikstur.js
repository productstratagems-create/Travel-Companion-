// FIKTIVE data (ikke live Entur): bygger tripPatterns slik Journey Planner svarer, så motoren kan prøves uten nett. Merket fiktive overalt.
export const T0 = Date.parse('2026-12-30T12:00:00Z');
export const m = x => new Date(T0 + x * 60000).toISOString();
const ben = (mode, a, b, kode) => ({ mode, expectedStartTime: m(a), expectedEndTime: m(b), aimedStartTime: m(a), aimedEndTime: m(b),
  fromPlace: { name: 'Fra', latitude: 59.9, longitude: 10.7 }, toPlace: { name: 'Til', latitude: 59.91, longitude: 10.75 },
  serviceJourney: mode === 'foot' ? null : { line: { publicCode: kode || '1', presentation: { colour: '000000', textColour: 'ffffff' } } } });
/** gå (g min) → linje (avgang d, ankomst a) [→ bytte: linje2 fra d2 til a2]. Alle tider i minutter etter T0. */
export const reise = ({ gå = 5, d, a, kode = '1', byt = null }) => ({ legs: [ben('foot', d - gå, d), ben('bus', d, a, kode), ...(byt ? [ben('bus', byt.d, byt.a, byt.kode || '2')] : [])] });
