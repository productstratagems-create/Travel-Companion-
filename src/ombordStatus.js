/**
 * «DU ER UNDERVEIS» — STATUSLINJENE (v1.218.578). Brukerens rangering av hva som trengs når hen sitter på: 1) når jeg går av (målet og klokkeslett), 2) bytter videre, 3) avvik, 4) hva som er ved avstigningen.
 * Denne modulen gir 1): neste stopp og når turen er der, og avstigningen — stoppet du pleier å reise til på denne turen (`ofte`, navnene i `loadFreq('arr')`), ellers turens siste stopp.
 * Ren; ordene kommer fra src/ui/stoppOrd.js (én betegnelse). Appen vet ikke hvor DU skal av uten et kjent mål, og sier hvilket det er («Av ved …» / «Siste stopp …»).
 */
import { varighetTekst } from './ui/fmt.js';
import { stopperFram } from './api/ombord.js';
import { stopKey } from './stopId.js';
import { NESTE_STOPP, stoppIgjenTekst } from './ui/stoppOrd.js';

/** @returns {{neste:{name,minTil}|null, av:{name,at,stoppIgjen,sluttstopp:boolean}|null}|null} null uten tur eller uten stopp igjen */
export function underveisStatus({ k, nå, ofte = [] } = {}) {
  const igjen = k ? stopperFram(k, nå) : [];
  if (!igjen.length) return null;
  const n = igjen[0], mål = new Set((ofte || []).map(stopKey).filter(Boolean));
  const i = igjen.findIndex(s => mål.has(stopKey(s.name)));
  const avI = i >= 0 ? i : igjen.length - 1, a = igjen[avI];
  return {
    neste: { name: n.name, minTil: Math.max(0, Math.round((n.at - nå) / 60000)) },
    av: { name: a.name, at: a.at, stoppIgjen: avI + 1, sluttstopp: i < 0 },
  };
}
/** Teksten på to linjer. `klokke(ms)` → «09:58». Ren. */
export function underveisTekst(s, klokke) {
  if (!s) return null;
  const nå = s.neste.minTil < 1 ? 'nå' : 'om ' + varighetTekst(s.neste.minTil);
  const igjen = stoppIgjenTekst(s.av.stoppIgjen);
  return { neste: NESTE_STOPP[0].toUpperCase() + NESTE_STOPP.slice(1) + ': ' + s.neste.name + ' · ' + nå,
    av: (s.av.sluttstopp ? 'Siste stopp ' : 'Av ved ') + s.av.name + ' ' + klokke(s.av.at) + (s.av.stoppIgjen > 1 ? ' · ' + igjen : '') };
}
