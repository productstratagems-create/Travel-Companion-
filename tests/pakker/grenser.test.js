/** Realismegrenser (src/pakker/grenser.js + scenario.js): rett under, på og rett over hver grense; bekreftet ≠ manglende ≠ feil ≠ tomt. */
import { describe, it, expect } from 'vitest';
import { vurderGrenser, GRENSEKODE } from '../../src/pakker/grenser.js';
import { STANDARD_GRENSER, GRENSE_BEGRUNNELSE } from '../../src/pakker/konstanter.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { valider } from '../../src/pakker/valider.js';
import { lagKjede, MIN, START, RAMME_VERDIER } from './hjelp.js';

const G = { maksUtreiseMin: 90, maksVentMin: 60, maksTotalMin: 480 };
const kodene = r => r.brudd.map(b => b.kode);
const status = (r, navn) => r.vurdering.filter(v => v.navn === navn).map(v => v.status);

describe('standardverdiene har begrunnelse i B0-resultatene', () => {
  it('90 / 60 / 480, hver med begrunnelse som nevner de observerte tallene', () => {
    expect(STANDARD_GRENSER).toEqual(G);
    expect(GRENSE_BEGRUNNELSE.maksUtreiseMin).toMatch(/74.*116/); expect(GRENSE_BEGRUNNELSE.maksVentMin).toMatch(/52.*77/); expect(GRENSE_BEGRUNNELSE.maksTotalMin).toMatch(/402.*501/);
  });
});

describe('maksimal utreisetid (E1)', () => {
  it.each([[89, 'innenfor', []], [90, 'innenfor', []], [91, 'overskredet', ['BRUDD_UTREISE_FOR_LANG']]])('E1 = %i min → %s', (min, st, koder) => {
    const r = vurderGrenser(lagKjede({ e1Min: min }), G);
    expect(status(r, 'utreise')).toEqual([st]); expect(kodene(r).filter(k => k === GRENSEKODE.utreise)).toEqual(koder);
  });
  it('verdi og grense står i bruddet (sporbart)', () => {
    const b = vurderGrenser(lagKjede({ e1Min: 116 }), G).brudd[0];
    expect(b).toMatchObject({ kode: 'BRUDD_UTREISE_FOR_LANG', etappe: 'E1', grense: { navn: 'utreise', maksMin: 90, verdiMin: 116 } });
  });
});

describe('maksimal ventetid (per kollektivetappe)', () => {
  it.each([[59, 'innenfor'], [60, 'innenfor'], [61, 'overskredet']])('E2-ventetid = %i min → %s', (min, st) => {
    const r = vurderGrenser(lagKjede({ ventE2: min }), G);
    expect(r.vurdering.find(v => v.navn === 'vent' && v.etappe === 'E2').status).toBe(st);
    expect(kodene(r).includes('BRUDD_VENTETID_FOR_LANG')).toBe(st === 'overskredet');
  });
  it('også returens ventetid (E3) teller, og hver etappe vurderes for seg', () => {
    const r = vurderGrenser(lagKjede({ ventE2: 10, ventE3: 77 }), G);
    expect(r.brudd.map(b => [b.kode, b.etappe])).toEqual([['BRUDD_VENTETID_FOR_LANG', 'E3']]);
    expect(r.vurdering.filter(v => v.navn === 'vent').map(v => v.status)).toEqual(['innenfor', 'overskredet']);
  });
});

describe('maksimal total varighet', () => {
  // Total = E1 + 5+60+5+60+5 + E2(vent+20) + 5+60+5 + E3(vent+e3Min); e3Min justeres til ønsket total.
  const kjedeMedTotal = tot => { const base = lagKjede({ e3Min: 0 }); const brukt = (base[base.length - 1].slutt - base[0].start) / MIN; return lagKjede({ e3Min: tot - brukt }); };
  it.each([[479, 'innenfor'], [480, 'innenfor'], [481, 'overskredet']])('total = %i min → %s', (min, st) => {
    const es = kjedeMedTotal(min), r = vurderGrenser(es, G);
    expect(Math.round((es[es.length - 1].slutt - es[0].start) / MIN)).toBe(min);
    expect(status(r, 'total')).toEqual([st]); expect(kodene(r).includes(GRENSEKODE.total)).toBe(st === 'overskredet');
  });
});

describe('bekreftet overskridelse ≠ manglende informasjon ≠ API-feil ≠ tomt', () => {
  it('E1 mangler: utreise er ikke_vurdert (INGEN brudd), grunnen er maskinlesbar', () => {
    const r = vurderGrenser(lagKjede().filter(e => e.id !== 'E1'), G);
    expect(r.vurdering.find(v => v.navn === 'utreise')).toMatchObject({ status: 'ikke_vurdert', grunn: 'ETAPPE_MANGLER' }); expect(kodene(r)).not.toContain('BRUDD_UTREISE_FOR_LANG');
  });
  it('E1 er feil/tom: ikke_vurdert med etappens status som grunn; feilen og tomt-svaret står på etappen, ikke som grensebrudd', () => {
    for (const st of ['feil', 'tom']) {
      const es = lagKjede().map(e => (e.id === 'E1' ? { ...e, status: st, slutt: null, detalj: { kode: st === 'feil' ? 'API_FEIL_ENTUR' : 'TOMT_RESULTAT_ENTUR' } } : e)).slice(0, 1);
      const r = vurderGrenser(es, G);
      expect(r.vurdering.find(v => v.navn === 'utreise')).toMatchObject({ status: 'ikke_vurdert', grunn: 'ETAPPE_' + st.toUpperCase() }); expect(r.brudd).toEqual([]);
      const k = valider(es, { grenser: G });
      expect(st === 'feil' ? k.feil.map(f => f.kode) : k.tomt.map(f => f.kode)).toEqual([st === 'feil' ? 'API_FEIL_ENTUR' : 'TOMT_RESULTAT_ENTUR']);
      expect(k.brudd).toEqual([]); expect(k.ord).toBe('USIKKER');
    }
  });
  it('ufullstendig kjede kan likevel bevise at total varighet er overskredet (det som er beregnet er alt for langt)', () => {
    const delvis = lagKjede({ e1Min: 500 }).slice(0, 4);
    const r = vurderGrenser(delvis, G);
    expect(r.vurdering.find(v => v.navn === 'total')).toMatchObject({ status: 'overskredet', delvis: true });
    expect(kodene(r)).toContain('BRUDD_TOTALVARIGHET_FOR_LANG'); expect(kodene(r)).toContain('BRUDD_UTREISE_FOR_LANG');
  });
  it('ufullstendig kjede under grensen er ikke_vurdert (KJEDE_UFULLSTENDIG) med minste kjente verdi — ikke innenfor', () => {
    const r = vurderGrenser(lagKjede().slice(0, 4), G);
    expect(r.vurdering.find(v => v.navn === 'total')).toMatchObject({ status: 'ikke_vurdert', grunn: 'KJEDE_UFULLSTENDIG' });
    expect(r.vurdering.find(v => v.navn === 'total').minstVerdiMin).toBeGreaterThan(0); expect(r.brudd).toEqual([]);
  });
  it('uten grenser vurderes ingenting (B0-oppførsel)', () => { expect(vurderGrenser(lagKjede({ e1Min: 999 }), null)).toEqual({ vurdering: [], brudd: [] }); });
});

describe('grensene håndheves i valideringen (ikke bare sortering)', () => {
  const k = (o, g = G) => valider(lagKjede(o), { nå: Date.parse('2026-12-05T08:00:00Z'), søkt: Date.parse('2026-12-05T08:00:00Z'), senest: Date.parse('2026-12-05T19:00:00Z'), grenser: g });
  it('innenfor alle grenser → GJENNOMFØRBAR', () => { expect(k({}).ord).toBe('GJENNOMFØRBAR'); });
  it('hver grense gir sin egen bruddkode og IKKE GJENNOMFØRBAR', () => {
    expect(k({ e1Min: 116 }).brudd.map(b => b.kode)).toEqual(['BRUDD_UTREISE_FOR_LANG']);
    expect(k({ ventE2: 119 }).brudd.map(b => b.kode)).toEqual(['BRUDD_VENTETID_FOR_LANG']);
    expect(k({ padMin: 200 }).brudd.map(b => b.kode)).toEqual(['BRUDD_TOTALVARIGHET_FOR_LANG']);
    for (const o of [{ e1Min: 116 }, { ventE2: 119 }, { padMin: 200 }]) expect(k(o).ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('grenseverdiene kan overstyres per scenario, og de overstyrte verdiene gir andre utfall', () => {
    expect(k({ e1Min: 116 }, { ...G, maksUtreiseMin: 120 }).ord).toBe('GJENNOMFØRBAR');
    expect(k({ e1Min: 80 }, { ...G, maksUtreiseMin: 60 }).brudd.map(b => b.kode)).toEqual(['BRUDD_UTREISE_FOR_LANG']);
  });
  it('vurderingen av hver grense følger resultatet (sporbart)', () => { expect(k({}).grenser.map(g => g.navn)).toEqual(['utreise', 'vent', 'vent', 'total']); });
});

describe('scenario: konfigurerbart, validert og sporbart', () => {
  const sc = (o = {}) => lagScenario({ start: START, ...RAMME_VERDIER, ...o });
  it('standardverdier når ingenting er overstyrt, og provenansen sier hva som er overstyrt', () => {
    expect(sc().grenser).toEqual(G); expect(sc().provenanse.overstyrt).toEqual([]);
    const s = sc({ grenser: { maksUtreiseMin: 120 }, lunsj: { radiusM: 900 } });
    expect(s.grenser).toEqual({ ...G, maksUtreiseMin: 120 }); expect(s.provenanse.overstyrt).toEqual(['grenser.maksUtreiseMin', 'lunsj.radiusM']);
    expect(s.provenanse.begrunnelse).toBe(GRENSE_BEGRUNNELSE);
  });
  it('scenarioet er frosset', () => { expect(Object.isFrozen(sc())).toBe(true); });
  it('ugyldige verdier kaster (en feil grense blir aldri «ingen grense» i det stille)', () => {
    for (const o of [{ grenser: { maksUtreiseMin: 0 } }, { grenser: { maksVentMin: -5 } }, { grenser: { maksTotalMin: NaN } }, { grenser: { maksTotalMin: '480' } }, { lunsj: { radiusM: 0 } }, { lunsj: { maksKontroll: 1.5 } },
      { lunsj: { områder: ['ukjent'] } }, { lunsj: { områder: [] } }, { retur: { vinduerMin: [] } }, { retur: { vinduerMin: [-1] } }, { maksGangMin: 0 }, { senest: RAMME_VERDIER.tidligst }])
      expect(() => sc(o), JSON.stringify(o)).toThrow(/UGYLDIG_SCENARIO/);
    expect(() => lagScenario({ ...RAMME_VERDIER })).toThrow(/start/);
  });
});
