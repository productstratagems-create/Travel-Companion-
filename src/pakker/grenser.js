/**
 * REALISMEGRENSER (B1): håndheves i VALIDERINGEN, ikke bare i sortering eller visning. Ren modul.
 *
 * Tre grenser, hver med eget bruddkode — og et eget svar på «kan vi vite det?»:
 *   utreise  — E1 (hjemmefra → stopp 1), start → slutt                 BRUDD_UTREISE_FOR_LANG
 *   vent     — ventetid per kollektivetappe (klar tid → avgang)        BRUDD_VENTETID_FOR_LANG
 *   total    — første start → siste slutt                              BRUDD_TOTALVARIGHET_FOR_LANG
 *
 * Fire utfall som aldri blandes:
 *   overskredet  — BEKREFTET (etappene er dokumentert og verdien er over grensen) → bruddkode
 *   innenfor     — verdien er kjent og ≤ grensen (på grensen er innenfor)
 *   ikke_vurdert — informasjonen mangler (etappen er ikke beregnet: se etappens egen status — API-feil og tomt står der, ikke her)
 * En delvis kjede kan likevel bevise overskridelse: er det som ER beregnet allerede over grensen, er grensen brutt.
 */
import { MIN } from './konstanter.js';

export const GRENSEKODE = Object.freeze({ utreise: 'BRUDD_UTREISE_FOR_LANG', vent: 'BRUDD_VENTETID_FOR_LANG', total: 'BRUDD_TOTALVARIGHET_FOR_LANG' });
const min = ms => Math.round((ms / MIN) * 10) / 10;

/** @returns { vurdering:[{navn, maksMin, verdiMin|null, status, grunn?, etappe?}], brudd:[{kode, etappe, tekst, grense}] } */
export function vurderGrenser(etapper, grenser) {
  const es = etapper || [], vurdering = [], brudd = [];
  if (!grenser) return { vurdering, brudd };
  const ok = e => e && e.status === 'ok' && Number.isFinite(e.start) && Number.isFinite(e.slutt);
  const legg = (navn, maks, verdiMs, ekstra = {}) => {
    const v = { navn, maksMin: maks, verdiMin: verdiMs == null ? null : min(verdiMs), ...ekstra };
    if (verdiMs == null) v.status = 'ikke_vurdert';
    else if (verdiMs > maks * MIN) { v.status = 'overskredet'; brudd.push({ kode: GRENSEKODE[navn], etappe: v.etappe ?? null, tekst: `${navn}: ${v.verdiMin} min mot grense ${maks} min`, grense: { navn, maksMin: maks, verdiMin: v.verdiMin } }); }
    else v.status = 'innenfor';
    vurdering.push(v);
  };
  // utreise
  if (Number.isFinite(grenser.maksUtreiseMin)) {
    const e1 = es.find(e => e.id === 'E1');
    if (ok(e1)) legg('utreise', grenser.maksUtreiseMin, e1.slutt - e1.start, { etappe: 'E1' });
    else legg('utreise', grenser.maksUtreiseMin, null, { etappe: 'E1', grunn: e1 ? 'ETAPPE_' + String(e1.status).toUpperCase() : 'ETAPPE_MANGLER' });
  }
  // ventetid per kollektivetappe: hver etappe for seg (største først i rapporten)
  if (Number.isFinite(grenser.maksVentMin)) {
    const kol = es.filter(e => e.type === 'kollektiv' && ok(e) && e.detalj && Number.isFinite(e.detalj.avgang) && Number.isFinite(e.detalj.klarMs));
    if (!kol.length) legg('vent', grenser.maksVentMin, null, { grunn: 'INGEN_KOLLEKTIVETAPPE_MED_KLAR_TID' });
    else for (const e of kol) legg('vent', grenser.maksVentMin, e.detalj.avgang - e.detalj.klarMs, { etappe: e.id });
  }
  // total varighet
  if (Number.isFinite(grenser.maksTotalMin)) {
    const med = es.filter(ok), første = es.find(e => Number.isFinite(e.start)), sist = med[med.length - 1];
    const kjedeFerdig = es.length > 0 && es[es.length - 1].id === 'E3' && ok(es[es.length - 1]);
    if (første && sist) {
      const spenn = sist.slutt - første.start;
      if (spenn > grenser.maksTotalMin * MIN) legg('total', grenser.maksTotalMin, spenn, { etappe: sist.id, delvis: !kjedeFerdig });
      else if (kjedeFerdig) legg('total', grenser.maksTotalMin, spenn);
      else legg('total', grenser.maksTotalMin, null, { grunn: 'KJEDE_UFULLSTENDIG', minstVerdiMin: min(spenn) });
    } else legg('total', grenser.maksTotalMin, null, { grunn: 'INGEN_ETAPPER' });
  }
  return { vurdering, brudd };
}
