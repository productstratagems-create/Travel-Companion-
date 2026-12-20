/**
 * AVSTIGNING (v1.218.610) — hvor er det best å gå av? Produktstrategien kap. 8.2 og 8.6.
 * Tre opplysninger holdes adskilt og overskriver aldri hverandre: referansen (stedene), preferansen (foretrukket avstigning) og appens vurdering (denne modulen).
 * Preferansen er et signal, ikke et fasit: et annet avstigningssted anbefales bare når det er VESENTLIG bedre — framme minst `AVVIK_MIN` minutter tidligere — og avviket får en begrunnelse.
 * `AVVIK_MIN` er en HYPOTESE (samme tall som `HJEM_SLAKK_MIN`: et forslag som er mer enn så mye senere framme regnes ikke som et godt forslag); ikke kalibrert mot ekte bruk.
 * Foreløpig bare «framme når»; gangtid videre, knutepunktsverdi og tilbud kommer når datagrunnlaget finnes (kap. 8.2). Rent: søkesvarene sendes inn.
 */
import { HJEM_SLAKK_MIN } from './hjemover.js';

export const AVVIK_MIN = HJEM_SLAKK_MIN;

const _t = (o, f) => Date.parse((o && (o['expected' + f] || o['aimed' + f])) || '');
/** Når reiseforslaget er framme (siste etappes slutt), eller NaN. */
const _ende = p => { const l = (p && p.legs) || []; return l.length ? _t(l[l.length - 1], 'EndTime') : NaN; };
/** Tidligste ankomst blant forslagene, eller null. */
export function tidligstFramme(mønstre) {
  const t = (mønstre || []).map(_ende).filter(Number.isFinite);
  return t.length ? Math.min(...t) : null;
}

/**
 * @param perMål      [{ mål: {id, name}, mønstre: tripPatterns fra der du er }] — ett søk per kandidat
 * @param foretrukket {id, name} | null — brukerens preferanse
 * @returns {{ status, anbefalt, foretrukket, forskjellMin }}
 *   status: 'ingen-data' | 'ingen-preferanse' | 'foretrukket' | 'avvik' | 'foretrukket-uten-reise'
 *   anbefalt / foretrukket: { id, name, framme(ms)|null }
 */
export function rangerAvstigning(perMål, foretrukket, { terskelMin = AVVIK_MIN } = {}) {
  const alle = (perMål || []).filter(x => x && x.mål && x.mål.id).map(x => ({ id: x.mål.id, name: x.mål.name, framme: tidligstFramme(x.mønstre) }));
  const med = alle.filter(x => x.framme != null).sort((a, b) => a.framme - b.framme);
  if (!med.length) return { status: 'ingen-data', anbefalt: null, foretrukket: foretrukket ? { id: foretrukket.id, name: foretrukket.name, framme: null } : null, forskjellMin: 0 };
  const best = med[0];
  if (!foretrukket || !foretrukket.id) return { status: 'ingen-preferanse', anbefalt: best, foretrukket: null, forskjellMin: 0 };
  const pref = med.find(x => x.id === foretrukket.id);
  if (!pref) return { status: 'foretrukket-uten-reise', anbefalt: best, foretrukket: { id: foretrukket.id, name: foretrukket.name, framme: null }, forskjellMin: 0 };
  const forskjellMin = Math.round((pref.framme - best.framme) / 60_000);
  if (best.id !== pref.id && (pref.framme - best.framme) >= terskelMin * 60_000) return { status: 'avvik', anbefalt: best, foretrukket: pref, forskjellMin };
  return { status: 'foretrukket', anbefalt: pref, foretrukket: pref, forskjellMin };
}

/** Teksten brukeren ser (dempet linje), eller '' når den ikke endrer noe. `klokke(ms)` formaterer tid. Ren. */
export function avstigningTekst(v, klokke) {
  if (!v) return '';
  const f = v.foretrukket, a = v.anbefalt;
  if (v.status === 'avvik') return 'Gå av ved ' + a.name + ' — framme ' + klokke(a.framme) + ', ' + v.forskjellMin + ' min tidligere enn ved foretrukne ' + f.name + ' (' + klokke(f.framme) + ').';
  if (v.status === 'foretrukket') return 'Går av ved ' + f.name + ' (din foretrukne) — framme ' + klokke(f.framme) + '.';
  if (v.status === 'foretrukket-uten-reise') return 'Fant ingen reise til foretrukne ' + f.name + ' herfra nå.';
  return '';
}
