/**
 * KARTETS ZOOMNIVÅER (v1.218.129). Flyttet fra views/auto.js da Rute-kartet
 * fikk samme zoomknapp: «La Rute kartet få samme zoom og
 * kartstørrelsesknapper som Auto-reise.» Én definisjon for begge kartene.
 * Rent: ingen DOM, ingen kart.
 */
// Zoomtrinnene fra kartreglene (v1.218.188, docs/kartregler.md §2).
import { ZOOM } from './kartRamme.js';
export const KART_FOKUS = ['oversikt', 'vei', 'spor'];
/**
 * HELE RUTER (v1.218.112), bare i Auto-tavle. Spurt: «utforske et nytt fast
 * zoom-nivå for den syklende zoomknappen som viser hele ruter og med
 * endstasjon navngitt». Auto-reise beholder sine tre.
 */
export const KART_FOKUS_TAVLE = ['oversikt', 'vei', 'spor', 'ruter'];
/** Underveis (v1.218.228): «steg» først — kartet følger etappen (src/kartSteg.js). */
export const KART_FOKUS_UNDERVEIS = ['steg', 'oversikt', 'vei', 'spor'];
/** Om bord i Reisekort (v1.218.630): «steg» følger deg (deg + neste stopp, fart-zoom); «oversikt» viser hele resten av turen. Vei og spor handler om å gå til et stopp, ikke om å sitte på. */
export const KART_FOKUS_OMBORD = ['steg', 'oversikt'];
/** Teksten for hva et trykk gjør nå. */
export const OMBORD_FOKUS_TEKST = { steg: '◱ hele resten av turen', oversikt: '➤ følg meg' };
/** Så bred en endestasjonslapp om lag er, til marginen i «hele ruter». */
export const HELE_RUTER_LAPP_PX = 25;
/**
 * AVGANGSDETALJENES SYKLUS (v1.218.825). Rapportert: «kartfokus-knappen er totalt ubrukelig»: «hopper til feil utsnitt». Fra startutsnittet (gangen) gikk første trykk ut til hele reisen, så gangen igjen, så plattform. Nå tre steder i fast rekkefølge: gangen (bare når den gjelder) → stoppet → hele reisen. 'utsnitt' = gangen. Ren.
 */
export const KART_FOKUS_AVGANG = ['utsnitt', 'spor', 'oversikt'];
export function avgangSyklus(gangGjelder) { return gangGjelder ? KART_FOKUS_AVGANG : KART_FOKUS_AVGANG.filter(f => f !== 'utsnitt'); }
export function nesteAvgangFokus(f, gangGjelder) { return nesteFokus(f, avgangSyklus(gangGjelder)); }
/** Hva neste trykk gir, i ord (tittel/aria-label på knappen). */
export function avgangFokusNeste(f, gangGjelder) {
  return { utsnitt: 'gangen til stoppet', spor: 'stoppet', oversikt: 'hele reisen' }[nesteAvgangFokus(f, gangGjelder)] || 'hele reisen';
}
export function nesteFokus(f, liste = KART_FOKUS) {
  const i = liste.indexOf(f);
  return liste[(i + 1) % liste.length];
}
export const FOKUS_TEKST = { steg: '➤ følger reisen', oversikt: '◎ vei til stoppet', vei: '▤ plattform', spor: '◱ oversikt', ruter: '◱ oversikt' };
/** Teksten for NESTE steg (knappen sier hva et trykk gjør). */
export function fokusTekst(f, tavle) {
  return tavle && f === 'spor' ? '⤧ hele ruter' : FOKUS_TEKST[f];
}

/** Ikonet for nivået du står på. */
export const FOKUS_IKON = { steg: '\u27A4', oversikt: '\u25CE', vei: '\u25A4', spor: '\u25F1', ruter: '\u2927' };

/** Rammen for et fokus: punktene og hvor nær. null: den vanlige rammen. Ren. */
export function fokusRamme(f, { du, stopp, gang, inngang, plattform, plattformer, bein } = {}) {
  const ll = p => [p.lat, p.lon];
  if (f === 'vei') {
    if (!du || !stopp) return stopp ? { pts: [ll(stopp)], maksZoom: ZOOM.NÆRHET } : null;
    return { pts: [ll(du), ...(gang || []), ...(inngang ? [ll(inngang)] : []), ll(stopp)], maksZoom: ZOOM.GANG };
  }
  if (f === 'ruter') {
    const pts = (bein || []).flatMap(b => [...(b.stopp || []), ...(b.rester || []).flat()]).filter(p => p && p.lat != null).map(ll);
    if (stopp) pts.push(ll(stopp));
    if (du) pts.push(ll(du));
    return pts.length ? { pts, maksZoom: ZOOM.RUTER } : null;
  }
  if (f === 'spor') {
    if (plattform) return { pts: [ll(plattform), ...(inngang ? [ll(inngang)] : [])], maksZoom: ZOOM.PLATTFORM };
    if (plattformer && plattformer.length) return { pts: plattformer.map(ll), maksZoom: ZOOM.PLATTFORM };
    return stopp ? { pts: [ll(stopp)], maksZoom: ZOOM.GANG, ukjent: true } : null;
  }
  return null;
}


/**
 * Det avgangsdetaljene vet om utsnittene, fra avgangen (v1.218.165): stoppet
 * og sporet der du går på, og gangen dit. Rapportert: «Den knappen ser ikke ut
 * til å endre noe» — ruteFokusData leste stoppet fra Rute-ruta. Ren.
 */
export function detaljFokusData(dep, du, gang) {
  const l0 = dep && ((dep._legs && dep._legs[0]) || null);
  const fp = l0 && l0.fromPlace;
  const c0 = dep && dep.serviceJourney && (dep.serviceJourney.estimatedCalls || [])[0];
  const q = c0 && c0.quay;
  const ll = (la, lo) => (Number.isFinite(la) && Number.isFinite(lo) ? { lat: la, lon: lo } : null);
  const plattform = (fp && ll(fp.latitude, fp.longitude)) || (q && ll(q.latitude, q.longitude));
  const sp = (fp && fp.quay && fp.quay.stopPlace) || (q && q.stopPlace) || null;
  const stopp = (sp && ll(sp.latitude, sp.longitude)) || plattform;
  return { du: du || null, stopp, gang: (gang || []).map(p => Array.isArray(p) ? p : [p.lat, p.lon]), inngang: null, plattform, plattformer: [] };
}
