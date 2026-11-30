/**
 * RETURALTERNATIVER (B1). Ren modul: Entur nås bare gjennom kallerens `kollektiv(fra, til, ms, n)` (som bruker tripGQL + enturFetch).
 *
 * `tripGQL` STØTTER IKKE arriveBy. Returen søkes derfor framover, i FLERE søkevinduer (klar tid + buffer + 0/45/90/180 min som standard),
 * hvert med et lite antall reiser. Alle unike alternativer vurderes mot to krav: avgangen må rekkes (klar tid + gangbuffer), og FAKTISK ankomst
 * må være ≤ seneste hjemkomst. Av dem som holder, velges tidligste ankomst — så et senere søkevindu kan slå første returnerte alternativ.
 *
 * Dette er IKKE uttømmende og IKKE optimalisert: bare reisene søkene faktisk fikk, og bare de få søkevinduene. Det som ble forespurt, vurdert,
 * valgt og forkastet (med grunn) står i `provenanse`.
 */
import { MIN, RETURSØK_BEGRENSNING } from './konstanter.js';
import { mønsterTider, mønsterNøkkel } from './monster.js';

export const UTFALL = Object.freeze({ VALGT: 'VALGT_TIDLIGSTE_ANKOMST_INNEN_RAMME', FOR_SENT: 'FORKASTET_ANKOMMER_ETTER_SENESTE', REKKER_IKKE: 'FORKASTET_REKKER_IKKE_AVGANGEN',
  SENERE: 'IKKE_VALGT_SENERE_ANKOMST_ENN_VALGT', INGEN_KOLLEKTIV: 'FORKASTET_INGEN_KOLLEKTIV_ETAPPE' });

/**
 * @param o { fra, til, klarMs, bufferMin, senestMs, kollektiv, vinduerMin, antall }
 * @returns { status:'ok'|'tom'|'feil', valgt?:{t,tp,innenforRamme}, kode?, feil?, provenanse }
 */
export async function velgRetur({ fra, til, klarMs, bufferMin, senestMs, kollektiv, vinduerMin = [0, 45, 90, 180], antall = 5 }) {
  const forespurt = [], unike = new Map();
  let førsteReturnerte = null;
  for (const v of vinduerMin) {
    const søkMs = klarMs + (bufferMin + v) * MIN;
    const res = await kollektiv(fra, til, søkMs, antall);
    const rad = { søkMs, vinduMin: v, antall, status: !res || res.status === 'feil' ? 'feil' : 'ok', funnet: 0, ...(res && res.status === 'feil' ? { feil: res.feil || 'ukjent feil' } : {}) };
    if (rad.status === 'ok') for (const tp of res.mønstre || []) {
      const t = mønsterTider(tp); if (!t) continue;
      rad.funnet++;
      const n = t.kollektiv ? mønsterNøkkel(t) : 'GANGE|' + t.start + '|' + t.slutt;
      if (!førsteReturnerte && t.kollektiv) førsteReturnerte = n;
      if (!unike.has(n)) unike.set(n, { nøkkel: n, tp, t, fraSøk: v });
    }
    forespurt.push(rad);
  }
  const alle = forespurt.length > 0 && forespurt.every(f => f.status === 'feil');
  const delvisFeil = forespurt.filter(f => f.status === 'feil').map(f => f.søkMs);
  const vurder = x => {
    if (!x.t.kollektiv) return { utfall: UTFALL.INGEN_KOLLEKTIV };
    if (!(x.t.avgang - bufferMin * MIN >= klarMs)) return { utfall: UTFALL.REKKER_IKKE };      // samme definisjon som canCatch(avgang, buffer, klar)
    if (x.t.slutt > senestMs) return { utfall: UTFALL.FOR_SENT };
    return { utfall: 'KANDIDAT' };
  };
  const alternativer = [...unike.values()].map(x => ({ ...x, vurdering: vurder(x) }));
  const kandidater = alternativer.filter(x => x.vurdering.utfall === 'KANDIDAT').sort((a, b) => a.t.slutt - b.t.slutt || a.t.avgang - b.t.avgang);
  const rekkbare = alternativer.filter(x => x.vurdering.utfall === 'KANDIDAT' || x.vurdering.utfall === UTFALL.FOR_SENT).sort((a, b) => a.t.slutt - b.t.slutt);
  const valgt = kandidater[0] || null, tidligsteForSent = !valgt && rekkbare[0] ? rekkbare[0] : null;
  for (const a of alternativer) if (a.vurdering.utfall === 'KANDIDAT') a.vurdering = a === valgt ? { utfall: UTFALL.VALGT } : { utfall: UTFALL.SENERE, grunn: 'ankomst ' + a.t.slutt + ' ≥ valgt ' + valgt.t.slutt };
  const pick = valgt || tidligsteForSent;
  const provenanse = { begrensning: RETURSØK_BEGRENSNING, forespurt, delvisFeil,
    alternativer: alternativer.map(a => ({ avgang: a.t.avgang, ankomst: a.t.slutt, linjer: a.t.linjer.map(l => l.kode), fraSøkVinduMin: a.fraSøk, vurdering: a.vurdering })),
    valgt: valgt ? { avgang: valgt.t.avgang, ankomst: valgt.t.slutt, fraSøkVinduMin: valgt.fraSøk, innenforRamme: true }
      : tidligsteForSent ? { avgang: tidligsteForSent.t.avgang, ankomst: tidligsteForSent.t.slutt, fraSøkVinduMin: tidligsteForSent.fraSøk, innenforRamme: false, grunn: 'ALLE_REKKBARE_ANKOMMER_ETTER_SENESTE' } : null,
    førsteReturnerteErValgt: førsteReturnerte != null && !!pick && pick.nøkkel === førsteReturnerte,
    antallAlternativer: alternativer.length };
  if (alle) return { status: 'feil', kode: 'API_FEIL_ENTUR', feil: forespurt[0].feil, provenanse };
  if (pick) {
    // Delvis feil og ingen som holder: kan ikke konkludere «for sent» (et feilet søk kunne ha funnet en som rekker).
    if (!valgt && delvisFeil.length) return { status: 'feil', kode: 'API_FEIL_ENTUR', feil: `${delvisFeil.length} av ${forespurt.length} retursøk feilet; de øvrige fant bare reiser som ankommer etter seneste hjemkomst`, provenanse };
    return { status: 'ok', valgt: { t: pick.t, tp: pick.tp, innenforRamme: !!valgt }, provenanse };
  }
  if (delvisFeil.length) return { status: 'feil', kode: 'API_FEIL_ENTUR', feil: `${delvisFeil.length} av ${forespurt.length} retursøk feilet`, provenanse };
  return { status: 'tom', kode: alternativer.length ? 'TOMT_INGEN_AVGANG_ETTER_KLAR_TID' : 'TOMT_RESULTAT_ENTUR', provenanse };
}
