/**
 * REISEFASEN (ren): hvor i en reise (`state.jny.legs`) vi er, fra klokka og etappenes tider. ÉN definisjon for Underveis (views/track.js) og Reise (views/reise/).
 *
 * `faseFraLegs` er den gamle `computeState` fra track.js, flyttet hit uendret: riding (i en etappe) / platform (bytte mellom etapper) / arrived.
 * `reiseFase` legger til det Underveis ikke trenger: «vent» (før første avgang) og «framme» (siste etappe, høyst NAER_FRAMME_MINS igjen).
 * Ingen gjetting: uten kjent første avgang og gyldig klokke er fasen null.
 */
import { minutterIgjen } from './api/alight.js';

/** Samme tall som avstigningskortet og ankomstpanelet leser (track.js), så «nærmer seg» betyr det samme overalt. */
export const NAER_FRAMME_MINS = 5;

const ms = x => (x && x.time ? new Date(x.time).getTime() : null);

/** @returns {{phase: 'riding'|'platform'|'arrived', i: number, next?: number}} */
export function faseFraLegs(legs, now) {
  if (!legs || !legs.length) return { phase: 'arrived', i: 0 };
  for (let i = 0; i < legs.length; i++) {
    const arrTs = legs[i].arrTime ? new Date(legs[i].arrTime.time).getTime() : null;
    if (arrTs === null || now < arrTs) return { phase: 'riding', i };
    if (i === legs.length - 1) return { phase: 'arrived', i };
    const nextDepTs = legs[i + 1] && legs[i + 1].depTime ? new Date(legs[i + 1].depTime.time).getTime() : null;
    if (nextDepTs === null || now < nextDepTs) return { phase: 'platform', i, next: i + 1 };
  }
  return { phase: 'arrived', i: legs.length - 1 };
}

/** @returns {{fase: 'vent'|'ombord'|'bytte'|'framme'|'ferdig'|null, i: number, next?: number, minIgjen: number|null}} */
export function reiseFase(legs, nå) {
  const ingen = { fase: null, i: 0, minIgjen: null };
  if (!Array.isArray(legs) || !legs.length || !Number.isFinite(nå)) return ingen;
  const førsteAvgang = ms(legs[0].depTime);
  if (!Number.isFinite(førsteAvgang)) return ingen;
  const sisteAnk = ms(legs[legs.length - 1].arrTime), minIgjen = Number.isFinite(sisteAnk) ? minutterIgjen(sisteAnk, nå) : null;
  if (nå < førsteAvgang) return { fase: 'vent', i: 0, minIgjen };
  const cs = faseFraLegs(legs, nå);
  if (cs.phase === 'arrived') return { fase: 'ferdig', i: cs.i, minIgjen };
  if (cs.phase === 'platform') return { fase: 'bytte', i: cs.i, next: cs.next, minIgjen };
  const sist = cs.i === legs.length - 1, m = minutterIgjen(ms(legs[cs.i].arrTime), nå);
  return { fase: sist && m != null && m <= NAER_FRAMME_MINS ? 'framme' : 'ombord', i: cs.i, minIgjen };
}
