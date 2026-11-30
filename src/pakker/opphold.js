/** Opphold per opplevelsestype (SCENARIOANTAKELSER, ikke målt) og om opplevelsen krever åpningstid. Ren. */
import { ANTAKELSER } from './konstanter.js';
import { erKirke } from '../opplevelserScore.js';

const INNENDØRS_UNDER = new Set(['museum', 'galleri', 'kulturhus', 'teater', 'akvarium', 'badeland', 'historisk kirke', 'kirke', 'herregård']);
/** Krever opplevelsen åpningstid for å kunne rekkes? Turruter, utsikt, parker: nei. Innendørs: ja. */
export const erInnendørs = o => (o.under || []).some(u => INNENDØRS_UNDER.has(u)) || erKirke(o);
/** Oppholdet for en opplevelse, som scenarioantakelse. */
export function oppholdFor(o) {
  const u = new Set(o.under || []), h = new Set(o.hoved || []);
  let type = 'annet (standard)';
  if (u.has('museum') || u.has('galleri') || u.has('kulturhus') || u.has('teater') || (h.has('kultur') && !o.rute)) type = 'museum/kultur';
  else if (u.has('park') || u.has('hage') || h.has('park')) type = 'park';
  else if (o.rute || h.has('friluftsliv') || h.has('natur') || u.has('utsiktspunkt') || u.has('topp')) type = 'turrute/utsikt';
  return { type, min: ANTAKELSER.oppholdMin[type], kilde: 'scenarioantakelse' };
}
