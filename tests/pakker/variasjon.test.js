/**
 * Topp-N og variasjon i type (valgfritt: utvalg.variasjonVindu, standard 1 = uendret). Skrevet FØR implementasjonen.
 * Regelen (forklarbar, ingen ny rangeringsmotor): ved hvert par velges blant de N beste ved stoppene (1) en attraksjon som ikke alt er brukt i retningen, så (2) en annen typegruppe enn opplevelse A, så (3) beste rang.
 */
import { describe, it, expect } from 'vitest';
import { parKombinasjon, typeGruppe, opplevelseNøkkel } from '../../src/pakker/sammensetning.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { STANDARD_UTVALG } from '../../src/pakker/utvalg.js';
import { søkPakker, byggPakker } from '../../src/pakker/pakke.js';
import { scenario, START } from './hjelp.js';
import { kilderMed } from '../c1/scenarier.js';

const o = (navn, kat, sterk = true, ekstra = {}) => ({ navn, lat: 63.4 + navn.length * 0.001, lon: 10.4, luft: 200, kat: [{ k: kat, u: kat, sterk }], hoved: [kat], under: [kat], kilder: [{ kilde: 'wikidata', sitelinks: 5 }], sitelinks: 5, ...ekstra });
const ved = m => new Map(Object.entries(m).map(([id, liste]) => [id, { status: 'ok', liste }]));
const P = id => ({ id, navn: id, lat: 63.4, lon: 10.4 });

describe('typeGruppe: to enkle grupper fra opplevelsens egne kategorier', () => {
  it('kultur/severdighet/attraksjon → kultur; natur/friluftsliv/bading/park → natur; ukjent → natur (minst forutsetning)', () => {
    expect(typeGruppe(o('a', 'kultur'))).toBe('kultur'); expect(typeGruppe(o('a', 'severdighet'))).toBe('kultur'); expect(typeGruppe(o('a', 'attraksjon'))).toBe('kultur');
    for (const k of ['natur', 'friluftsliv', 'bading', 'park']) expect(typeGruppe(o('a', k))).toBe('natur'); expect(typeGruppe({ navn: 'x' })).toBe('natur'); expect(typeGruppe({ navn: 'x', kat: [] })).toBe('natur');
  });
  it('opplevelseNøkkel er navnet (små bokstaver, trimmet): samme attraksjon ved to stopp er én nøkkel', () => { expect(opplevelseNøkkel({ navn: ' Ringve Museum ' })).toBe(opplevelseNøkkel({ navn: 'ringve museum' })); });
});

describe('parKombinasjon: vindu 1 er dagens oppførsel (uendret)', () => {
  it('uten valg og med vindu 1 gir nøyaktig samme par som før (toppvalget ved hvert stopp, B ≠ A)', () => {
    const v = ved({ s1: [o('Fjellet', 'natur'), o('Kirka', 'kultur'), o('Parken', 'park')], s2: [o('Fjellet', 'natur'), o('Museet', 'kultur')] });
    const a = parKombinasjon(P('s1'), P('s2'), v), b = parKombinasjon(P('s1'), P('s2'), v, { vindu: 1, brukt: new Set(['fjellet']) });
    expect(b).toEqual(a); expect(a.A.navn).not.toBe(a.B.navn);
  });
});

describe('parKombinasjon: vindu N — ubrukt først, så annen type, så rang', () => {
  const v = () => ved({ s1: [o('Fjell A', 'natur'), o('Kirke A', 'kultur'), o('Park A', 'park')], s2: [o('Fjell B', 'natur'), o('Museum B', 'kultur'), o('Park B', 'park')], s3: [o('Fjell A', 'natur'), o('Fjell B', 'natur'), o('Museum B', 'kultur')] });
  it('A er den beste ubrukte i vinduet; er alle brukt, faller den tilbake til toppvalget', () => {
    const k1 = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set() }); expect(k1.A.navn).toBe('Fjell A');
    const k2 = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set(['fjell a']) }); expect(k2.A.navn).not.toBe('Fjell A');
    const k3 = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set(['fjell a', 'kirke a', 'park a']) }); expect(k3.A.navn).toBe('Fjell A');
  });
  it('B velges som en annen typegruppe enn A når en slik finnes i vinduet (natur + kultur), selv om en natur-B har bedre rang', () => {
    const k = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set() }); expect(typeGruppe(k.A)).toBe('natur'); expect(k.B.navn).toBe('Museum B'); expect(typeGruppe(k.B)).toBe('kultur');
  });
  it('ubrukt går FØR annen type: er kultur-B alt brukt, velges en ubrukt natur-B', () => {
    const k = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set(['museum b']) }); expect(k.B.navn).not.toBe('Museum B');
  });
  it('B er aldri samme attraksjon som A (også ved stopp som deler attraksjoner)', () => {
    const k = parKombinasjon(P('s1'), P('s3'), v(), { vindu: 3, brukt: new Set() }); expect(k.A.navn).not.toBe(k.B.navn);
  });
  it('gir null når B ikke finnes (bare ett navn ved stopp 2 som er likt A); er deterministisk (samme inn → samme ut, uavhengig av innsettingsrekkefølgen i «brukt»)', () => {
    const smal = ved({ s1: [o('Ene', 'natur')], s2: [o('Ene', 'natur')] }); expect(parKombinasjon(P('s1'), P('s2'), smal, { vindu: 3, brukt: new Set() })).toBeNull();
    const x = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set(['a', 'b', 'c']) }), y = parKombinasjon(P('s1'), P('s2'), v(), { vindu: 3, brukt: new Set(['c', 'b', 'a']) }); expect(x).toEqual(y);
  });
});

describe('scenario: variasjonVindu er et positivt heltall, standard 1', () => {
  it('standardutvalget har variasjonVindu 1; 0, negative og desimaler avvises (en feil grense blir aldri «av» i det stille)', () => {
    expect(STANDARD_UTVALG.variasjonVindu).toBe(1); expect(scenario().utvalg.variasjonVindu).toBe(1); expect(scenario({ utvalg: { variasjonVindu: 3 } }).utvalg.variasjonVindu).toBe(3);
    for (const v of [0, -1, 1.5, NaN]) expect(() => lagScenario({ start: START, tidligst: 1, senest: 2e9, utvalg: { variasjonVindu: v } }), String(v)).toThrow(/UGYLDIG_SCENARIO/);
  });
});

describe('søkPakker med vindu 3: flere distinkte attraksjoner med SAMME antall pakker', () => {
  const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 12 };
  const stopp = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:V' + i, navn: 'V' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
  // Hvert stopp har tre kandidater: en fjellrute (høyest rang), en kirke og en park; navnene er unike pr. stopp, så ubrukt-regelen har noe å velge mellom.
  const kilder = () => { const k = kilderMed(stopp(5)); k.opplevelser = async s => ({ status: 'ok', liste: [o('Fjell ' + s.navn, 'natur', true, { lat: s.lat + 0.002, lon: s.lon + 0.002 }), o('Kirke ' + s.navn, 'kultur', false, { lat: s.lat + 0.003, lon: s.lon + 0.001 }), o('Park ' + s.navn, 'park', false, { lat: s.lat + 0.001, lon: s.lon + 0.003 })] }); return k; };
  const kjør = async vindu => { const sc = scenario({ utvalg: { ...UBEGR, variasjonVindu: vindu } }); const r = await byggPakker(sc, kilder()); const navn = new Set(r.pakker.flatMap(p => p.opplevelser.map(x => x.navn))), grupper = r.pakker.map(p => new Set(p.opplevelser.map(x => typeGruppe(x._rå || { kat: [{ k: /Kirke/.test(x.navn) ? 'kultur' : 'natur' }] }))).size); return { antall: r.pakker.length, distinkte: navn.size, blandet: grupper.filter(g => g === 2).length, kall: r.kostnad.kallTotalt }; };
  it('antall pakker er det samme, men distinkte attraksjoner og blandede (natur + kultur) pakker øker', async () => {
    const a = await kjør(1), b = await kjør(3); expect(a.antall).toBeGreaterThan(5); expect(b.antall).toBe(a.antall); expect(b.distinkte).toBeGreaterThan(a.distinkte); expect(b.blandet).toBeGreaterThan(a.blandet);
  });
  it('kostnaden er målt og begrenset: SAMME antall pakker, men flere ulike opplevelser gir flere ulike lunsjsøk-steder (færre cache-treff); i dette eksempelet 74 → 98 kall (+32 %), og aldri over +50 %', async () => { const a = await kjør(1), b = await kjør(3); expect(b.kall).toBeGreaterThan(a.kall); expect(b.kall).toBeLessThanOrEqual(Math.ceil(a.kall * 1.5)); });
  it('«ubrukt»-minnet bygges opp mellom pakkene: det samme første stoppet bruker ULIKE A-attraksjoner i etterfølgende pakker med vindu 3, men den samme med vindu 1', async () => {
    const aVed = async vindu => { const sc = scenario({ utvalg: { ...UBEGR, variasjonVindu: vindu } }); const r = await byggPakker(sc, kilder()); return new Set(r.pakker.map(p => p.opplevelser[0].navn).filter(n => /V0$/.test(n))); };
    expect((await aVed(1)).size).toBe(1); expect((await aVed(3)).size).toBeGreaterThanOrEqual(2);
  });
  it('er deterministisk: samme søk to ganger gir identiske pakkenavn i samme rekkefølge', async () => {
    const f = async () => { const sc = scenario({ utvalg: { ...UBEGR, variasjonVindu: 3 } }); return (await byggPakker(sc, kilder())).pakker.map(p => p.opplevelser.map(x => x.navn).join('+')); };
    expect(await f()).toEqual(await f());
  });
});
