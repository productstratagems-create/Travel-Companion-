/**
 * VALIDERING OG STATUSAVLEDNING (B1; ren, uavhengig av planleggeren). Ingen pakke er gjennomførbar fordi stedene hver for seg kan nås: kronologi,
 * rekking av avganger, opphold, gangegrense, åpningstid, realismegrenser og retur kontrolleres på etappene selv.
 *
 * FIRE KLASSER, ALDRI BLANDET:
 *   feil   API-feil (kode fra etappen, f.eks. API_FEIL_ENTUR, API_FEIL_STEDSSØK)          → USIKKER
 *   tomt   kilden svarte uten noe brukbart — IKKE bevis på umulighet (TOMT_*)               → USIKKER
 *   ukjent data mangler (ÅPNINGSTID_UKJENT_*, ÅPNINGSTID_IKKE_TOLKBAR_*, GANGRUTE_MANGLER…) → USIKKER
 *   brudd  BEKREFTET (BRUDD_*, inkl. realismegrensene BRUDD_UTREISE/VENTETID/TOTALVARIGHET) → IKKE GJENNOMFØRBAR
 * Rekkefølge: KREVER NY KONTROLL → IKKE GJENNOMFØRBAR → USIKKER → GJENNOMFØRBAR.
 */
import { canCatch } from '../reiseberegning.js';
import { MIN, ANTAKELSER, KJEDE, SØK_GYLDIG_MS, RETURSØK_BEGRENSNING } from './konstanter.js';
import { osloKlokke } from './tid.js';
import { vurderGrenser } from './grenser.js';

export const ORD = Object.freeze({ confirmed: 'GJENNOMFØRBAR', unknown: 'USIKKER', not_feasible: 'IKKE GJENNOMFØRBAR', not_checked: 'KREVER NY KONTROLL' });

export function valider(etapper, { nå, søkt, senest, maksGangMin = ANTAKELSER.maksGangMin, grenser = null, kjede = KJEDE.V1, retur = null, avbrutt = null } = {}) {
  const brudd = [], feil = [], tomt = [], ukjent = [];
  const b = (kode, etappe, tekst) => brudd.push({ kode, etappe, tekst });
  const es = etapper || [];
  for (const e of es) {
    const d = e.detalj || {};
    if (e.status === 'feil') feil.push({ kode: d.kode || 'API_FEIL_' + String(e.kilde || '').toUpperCase(), etappe: e.id, tekst: d.feil || 'feil' });
    else if (e.status === 'tom') tomt.push({ kode: d.kode || 'TOMT_RESULTAT_' + String(e.kilde || '').toUpperCase(), etappe: e.id, tekst: d.tekst || 'tomt svar — ikke bevis på umulighet' });
    else if (e.status === 'ukjent') ukjent.push({ kode: d.kode || 'UKJENT', etappe: e.id, tekst: d.tekst || 'ukjent' });
    if (e.åpningstid && e.åpningstid.status === 'ukjent') ukjent.push({ kode: e.åpningstid.kode, etappe: e.id, tekst: e.åpningstid.label });
    if (e.åpningstid && (e.åpningstid.status === 'stengt' || e.åpningstid.status === 'stenger-for-tidlig')) b('BRUDD_ÅPNINGSTID', e.id, e.åpningstid.label);
  }
  for (let i = 0; i < es.length; i++) {
    const e = es[i], prev = es[i - 1];
    if (Number.isFinite(e.start) && Number.isFinite(e.slutt) && e.slutt < e.start) b('BRUDD_KRONOLOGI_NEGATIV', e.id, 'slutter før den begynner');
    if (prev && Number.isFinite(prev.slutt) && Number.isFinite(e.start) && e.start < prev.slutt) b('BRUDD_KRONOLOGI_OVERLAPP', e.id, `begynner ${osloKlokke(e.start)} før ${prev.id} er ferdig ${osloKlokke(prev.slutt)}`);
    const o = e.detalj && e.detalj.opphold;
    if (o && Number.isFinite(e.start) && Number.isFinite(e.slutt) && (e.slutt - e.start) < o.min * MIN) b('BRUDD_OPPHOLD_FOR_KORT', e.id, `${Math.round((e.slutt - e.start) / MIN)} min av ${o.min} planlagt`);
    if (e.type === 'kollektiv' && e.status === 'ok' && e.detalj && e.detalj.klarMs != null && !canCatch(e.detalj.avgang, e.detalj.bufferMin || 0, e.detalj.klarMs)) b('BRUDD_REKKER_IKKE_AVGANG', e.id, `avgang ${osloKlokke(e.detalj.avgang)} rekkes ikke fra ${osloKlokke(e.detalj.klarMs)} + buffer`);
    if (e.type === 'gå' && e.status === 'ok' && e.detalj.gangMin > maksGangMin) b('BRUDD_MAKS_GANGTID', e.id, `${e.detalj.gangMin} min gange, maks ${maksGangMin}`);
  }
  // Retur: FAKTISK ankomsttid mot seneste hjemkomst (ikke uttømmende — se RETURSØK_BEGRENSNING).
  const e3 = es.find(e => e.id === 'E3');
  if (e3 && e3.status === 'ok' && Number.isFinite(senest) && e3.slutt > senest) b('BRUDD_RETUR_FOR_SENT', 'E3', `returen ankommer ${osloKlokke(e3.slutt)}, seneste hjemkomst ${osloKlokke(senest)} — for de ${(retur && retur.antallAlternativer) ?? e3.detalj.egnet ?? '?'} reisene søkene fant (ikke uttømmende)`);
  // Fortsatt på vei UT etter seneste hjemkomst: returen kan ikke ha begynt innen rammen (bekreftet av etappene selv, ikke et søk).
  const forSent = Number.isFinite(senest) ? es.find(e => e.id !== 'E3' && e.status === 'ok' && Number.isFinite(e.slutt) && e.slutt > senest) : null;
  if (forSent) b('BRUDD_FOR_SENT_FØR_RETUR', forSent.id, `${forSent.id} er ferdig ${osloKlokke(forSent.slutt)}, etter seneste hjemkomst ${osloKlokke(senest)}, og returen er ikke begynt`);
  // Realismegrenser (bekreftet overskridelse = brudd; manglende info = ikke_vurdert, ikke brudd).
  const g = vurderGrenser(es, grenser);
  for (const x of g.brudd) brudd.push(x);
  const ids = new Set(es.map(e => e.id)), manglende = (kjede || KJEDE.V1).filter(id => !ids.has(id)), ufullstendig = manglende.length > 0;
  if (ufullstendig) ukjent.push({ kode: 'KJEDE_UFULLSTENDIG', etappe: null, tekst: 'etapper ikke beregnet: ' + manglende.join(', ') + (avbrutt ? ` (avbrutt: ${avbrutt.kode})` : '') });
  const førsteAvgang = es.filter(e => e.type === 'kollektiv' && e.status === 'ok').map(e => e.detalj.avgang).filter(Number.isFinite).sort((x, y) => x - y)[0];
  const utløpt = Number.isFinite(nå) && ((Number.isFinite(søkt) && nå - søkt > SØK_GYLDIG_MS) || (Number.isFinite(førsteAvgang) && førsteAvgang < nå));
  const status = utløpt ? 'not_checked' : brudd.length ? 'not_feasible' : (feil.length || tomt.length || ukjent.length) ? 'unknown' : 'confirmed';
  return { status, ord: ORD[status], brudd, feil, tomt, ukjent, grenser: g.vurdering, søkt: søkt ?? null, ufullstendig, retursøk: RETURSØK_BEGRENSNING };
}

/** Nøkkeltall fra etappene (aldri hardkodet). */
export function nøkkeltall(etapper) {
  const dur = e => (Number.isFinite(e.start) && Number.isFinite(e.slutt) ? Math.round((e.slutt - e.start) / MIN) : 0);
  const es = etapper || [], f = es.find(e => Number.isFinite(e.start)), s = [...es].reverse().find(e => Number.isFinite(e.slutt));
  return { totalMin: f && s ? Math.round((s.slutt - f.start) / MIN) : null,
    reiseMin: es.filter(e => e.type === 'kollektiv').reduce((a, e) => a + dur(e), 0), gangMin: es.filter(e => e.type === 'gå').reduce((a, e) => a + dur(e), 0),
    bytter: es.filter(e => e.type === 'kollektiv').reduce((a, e) => a + ((e.detalj && e.detalj.bytter) || 0), 0), ventMin: es.filter(e => e.type === 'kollektiv').reduce((a, e) => a + ((e.detalj && e.detalj.ventMin) || 0), 0) };
}
