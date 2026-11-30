/**
 * Reisetid om bord: fra avgang til ankomst (v1.218.344). ÉN definisjon.
 *
 * Samme tall som Entur, Google Maps og Apple Maps viser per alternativ
 * («30 min»). Regnes av klokkene kortet alt har; ingen nye kall. Dør-til-dør
 * (gangen med) er en egen størrelse og står ikke her.
 *
 * Ingenting vises for en reise vi ikke kan stå inne for: manglende eller
 * uleselig ankomst, ankomst på eller før avgang, eller over et døgn.
 */
export const REISETID_MAKS_MIN = 24 * 60;

/** Hele minutter fra avgang til ankomst (ms eller ISO-tekst), ellers null. */
export function reisetidMin(dep, arr) {
  const d = typeof dep === 'number' ? dep : new Date(dep).getTime();
  const a = typeof arr === 'number' ? arr : new Date(arr).getTime();
  if (!Number.isFinite(d) || !Number.isFinite(a) || arr == null || dep == null) return null;
  const min = Math.round((a - d) / 60000);
  return min >= 1 && min <= REISETID_MAKS_MIN ? min : null;
}

/** «30 min», «1 t», «1 t 5 min». */
export function reisetidTekst(min) {
  if (!Number.isFinite(min) || min < 1) return '';
  if (min < 60) return min + ' min';
  const h = Math.floor(min / 60), r = min % 60;
  return h + ' t' + (r ? ' ' + r + ' min' : '');
}
