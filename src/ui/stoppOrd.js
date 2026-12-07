/**
 * ÉN BETEGNELSE FOR «NESTE STOPP» (v1.218.365). Auto-reise sa «neste stasjon» og «N stasjoner igjen», Underveis og Reise «neste stopp» og «N stopp igjen»:
 * samme tur, tre ord. Brukeren valgte «stopp» overalt (også T-bane og tog). Ren; alle visninger leser ordene herfra.
 */
export const NESTE_STOPP = 'neste stopp';
/** «N stopp igjen» (0 → «siste stopp», null → null). */
export function stoppIgjenTekst(n) { return n == null || !Number.isFinite(n) ? null : n <= 0 ? 'siste stopp' : n + ' stopp igjen'; }
/** «neste stopp» / «om N stopp» for stopp fram regnet fra toget (1 = neste). */
export function omStoppTekst(fram) { return fram === 1 ? NESTE_STOPP : 'om ' + fram + ' stopp'; }
/** «Neste stopp: X» */
export function nesteStoppTekst(navn) { return 'Neste stopp: ' + navn; }
