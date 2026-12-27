/**
 * AVSTIGNINGSVALG (v1.218.610; omdøpt fra avstigning.js i v1.218.611 — `src/api/avstigning.js` er noe annet: hvor du FAKTISK gikk av, målt med GPS) — hvor BØR du gå av? Produktstrategien kap. 8.2 og 8.6.
 * Tre opplysninger holdes adskilt og overskriver aldri hverandre: referansen (stedene), preferansen (foretrukket avstigning) og appens vurdering (denne modulen).
 * Preferansen er et signal, ikke et fasit: et annet avstigningssted anbefales bare når det er VESENTLIG bedre — framme minst `AVVIK_MIN` minutter tidligere — og avviket får en begrunnelse.
 * `AVVIK_MIN` er en HYPOTESE (samme tall som `HJEM_SLAKK_MIN`: et forslag som er mer enn så mye senere framme regnes ikke som et godt forslag); ikke kalibrert mot ekte bruk.
 * Foreløpig bare «framme når»; gangtid videre, knutepunktsverdi og tilbud kommer når datagrunnlaget finnes (kap. 8.2). Rent: søkesvarene sendes inn.
 */
import { varighetTekst } from './ui/fmt.js';
import { HJEM_SLAKK_MIN } from './hjemover.js';
import { framme, legStart, legSlutt } from './etappetid.js';

export const AVVIK_MIN = HJEM_SLAKK_MIN;

/** Tidligste ankomst blant forslagene, eller null. Tidsregelen er `framme` i src/etappetid.js — ikke en egen kopi. */
export function tidligstFramme(mønstre) {
  const t = (mønstre || []).map(framme).filter(Number.isFinite);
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
  if (v.status === 'avvik') return 'Gå av ved ' + a.name + ' — framme ' + klokke(a.framme) + ', ' + varighetTekst(v.forskjellMin) + ' tidligere enn ved foretrukne ' + f.name + ' (' + klokke(f.framme) + ').';
  if (v.status === 'foretrukket') return 'Går av ved ' + f.name + ' (din foretrukne) — framme ' + klokke(f.framme) + '.';
  if (v.status === 'foretrukket-uten-reise') return 'Fant ingen reise til foretrukne ' + f.name + ' herfra nå.';
  return '';
}

/** Mønsteret som er tidligst framme (`framme`, src/etappetid.js), eller null. ÉN definisjon av «raskeste tur»: `sentrumAvstigning` og `avstigningPerTur` (src/avstigningsanbefaling.js) bruker den samme. Ren. */
export function besteMønster(mønstre) {
  const rad = (mønstre || []).map(tp => ({ tp, t: framme(tp) })).filter(x => Number.isFinite(x.t)).sort((a, b) => a.t - b.t)[0];
  return rad ? rad.tp : null;
}

/** Turene (serviceJourney-id) en kollektivetappe i mønsteret kjører. Ren. */
export const turIderI = tp => ((tp && tp.legs) || []).filter(l => l && l.mode && l.mode !== 'foot' && l.serviceJourney && l.serviceJourney.id).map(l => l.serviceJourney.id);

/** ÉN DEFINISJON av «hører til turen» (v1.218.729): mønstrene der en kollektivetappe ER denne turen. En avstigning skal bare nevnes for en avgang når den kommer fra et mønster som inneholder avgangen —
 *  ellers arver et T3-kort avstigningen til en buss (raskeste tur i hele søket). Ingen turId → ingen mønstre. Ren. */
export function mønstreMedTur(mønstre, turId) {
  if (!turId) return [];
  return (mønstre || []).filter(tp => turIderI(tp).includes(turId));
}

/**
 * ÉN DEFINISJON av «avstigningen for en tur» (v1.218.730): stoppet der DEN turen (etappen med `serviceJourney.id === turId`) går av for deg — alltid etappens eget `toPlace`, så stoppet finnes per
 * konstruksjon på linja kortet gjelder. Blant mønstre som inneholder turen brukes det tidligst framme. `ms` = når etappen er ved stoppet (ikke reisens sluttankomst `framme`);
 * `bytte` = en kollektivetappe følger (stoppet er et byttested, ikke endestoppet for reisen); `gangMin` = gangen etter, bare når ingen kollektivetappe følger. Ingen tur/treff → null. Ren.
 * @returns {{navn:string, lat:number|null, lon:number|null, stoppId:string|null, ms:number, framme:number, bytte:boolean, gangMin:number|null}|null}
 */
export function avstigningForTur(mønstre, turId) {
  const tp = besteMønster(mønstreMedTur(mønstre, turId));
  if (!tp) return null;
  const legs = tp.legs || [];
  const i = legs.findIndex(l => l && l.mode && l.mode !== 'foot' && l.serviceJourney && l.serviceJourney.id === turId);
  const l = legs[i], til = l && l.toPlace;
  if (!til || !til.name) return null;
  const etter = legs.slice(i + 1), bytte = etter.some(x => x && x.mode && x.mode !== 'foot');
  const gangMs = bytte ? 0 : etter.reduce((a, x) => a + (legSlutt(x) - legStart(x) || 0), 0);
  return { navn: til.name, lat: Number.isFinite(til.latitude) ? til.latitude : null, lon: Number.isFinite(til.longitude) ? til.longitude : null,
    stoppId: (til.quay && til.quay.stopPlace && til.quay.stopPlace.id) || null, ms: legSlutt(l), framme: framme(tp), bytte, gangMin: bytte ? null : Math.round(gangMs / 60_000) };
}

/** Linja under kortene for en TUR (v1.218.730): «Går av ved X — N min gange til sentrum, framme 16:25.» eller, ved bytte, «Går av ved X for å bytte — der 16:10.». Tom uten avstigning. Ren. */
export function turAvstigningTekst(v, klokke) {
  if (!v) return '';
  if (v.bytte) return 'Går av ved ' + v.navn + ' for å bytte — der ' + klokke(v.ms) + '.';
  return 'Går av ved ' + v.navn + ' — ' + (v.gangMin > 0 ? varighetTekst(v.gangMin) + ' gange til sentrum, ' : '') + 'framme ' + klokke(v.framme) + '.';
}

/** hjem/jobb: avstigningen gjelder turen bare når det RANGERTE målets mønstre inneholder den. Ren. */
export function avstigningGjelderTur(v, perMål, turId) {
  const m = v && v.anbefalt ? (perMål || []).find(x => x && x.mål && x.mål.id === v.anbefalt.id) : null;
  return !!m && mønstreMedTur(m.mønstre, turId).length > 0;
}

/**
 * MOT SENTRUM som intensjon (v1.218.613, kap. 8.1/8.2): hvor går du av, og hvor langt er det til sentrum? Raskeste tur (tidligst framme) blant turene til sentrumspunktet:
 * siste kollektivetappes sluttstopp + gangen etter den. Ingen vurdering av kvalitet (tilbud/knutepunkt) — bare det turen alt sier. Ren.
 * @returns {{ navn, gangMin, framme }} | null
 */
export function sentrumAvstigning(mønstre) {
  const tp = besteMønster(mønstre);
  if (!tp) return null;
  const rad = { tp, t: framme(tp) };
  const legs = rad.tp.legs || [];
  let i = legs.length - 1;
  while (i >= 0 && legs[i].mode === 'foot') i--;
  const av = legs[i];
  const navn = av && av.toPlace && av.toPlace.name;
  if (!navn) return null;
  const gangMs = legs.slice(i + 1).reduce((a, l) => a + (legSlutt(l) - legStart(l) || 0), 0);
  const til = av.toPlace;   // koordinatene brukes til «steder ved avstigningen» (v1.218.706)
  return { navn, gangMin: Math.round(gangMs / 60_000), framme: rad.t, lat: Number.isFinite(til.latitude) ? til.latitude : null, lon: Number.isFinite(til.longitude) ? til.longitude : null };
}
/** Avstigningen kortet i Fokusvisning kan stå inne for: bare `avvik` (annet sted anbefalt) og `foretrukket` er en anbefaling; «fant ingen reise» og «ingen data» er det ikke. {navn, ms} eller null. Ren. */
export function avstigningMål(v) {
  if (!v || !v.anbefalt || (v.status !== 'avvik' && v.status !== 'foretrukket')) return null;
  return v.anbefalt.name && Number.isFinite(v.anbefalt.framme) ? { navn: v.anbefalt.name, ms: v.anbefalt.framme, lat: Number.isFinite(v.anbefalt.lat) ? v.anbefalt.lat : null, lon: Number.isFinite(v.anbefalt.lon) ? v.anbefalt.lon : null } : null;
}
export function sentrumAvstigningTekst(v, klokke) {
  if (!v) return '';
  return 'Går av ved ' + v.navn + ' — ' + (v.gangMin > 0 ? varighetTekst(v.gangMin) + ' gange til sentrum, ' : '') + 'framme ' + klokke(v.framme) + '.';
}
