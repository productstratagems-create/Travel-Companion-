// Leveranse 3b: tekstmodell og turmodell for 1–3 opplevelser og lunsj av/på, bygget av pakker fra motoren.
import { describe, it, expect, beforeAll } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { visPakke } from '../../src/pakker/visningsmodell.js';
import { turFra } from '../../src/pakker/turmodell.js';
import { tilRute, rutbareEtapper } from '../../src/pakker/tilRute.js';
import { scenario, START } from '../pakker/hjelp.js';
import { kilderMed } from './scenarier.js';

const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 6, målGjennomførbarePerRetning: 100 };
const F = {};
beforeAll(async () => { for (const a of [1, 2, 3]) for (const l of [true, false]) { const sc = scenario({ antallOpplevelser: a, måltid: l ? 'lunsj' : 'ingen', utvalg: UBEGR }), m = tilSøkemodell(await byggPakker(sc, kilderMed(stoppN(4))), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' });
  expect(validerSøkemodell(m).feil).toEqual([]); const p = m.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'); F[a + (l ? 'L' : 'U')] = { p, v: visPakke(p), t: turFra(p, visPakke(p)) }; } }, 60000);

describe('antall og lunsj i tekst og turmodell', () => {
  for (const a of [1, 2, 3]) for (const l of [true, false]) {
    const nøk = a + (l ? 'L' : 'U');
    it(`${a} opplevelse(r), lunsj ${l ? 'på' : 'av'}`, () => {
      const { p, v, t } = F[nøk]; expect(p).toBeTruthy();
      expect(t.antallOpplevelser).toBe(a); expect(t.matpauser).toBe(l ? 1 : 0); expect(t.tidslinje.filter(e => e.opplevelse)).toHaveLength(a); expect(t.tidslinje.some(e => e.type === 'mat')).toBe(l);
      expect(t.beskrivelse.includes('lunsj på')).toBe(l); expect(t.beskrivelse.includes('uten lunsj')).toBe(!l);
      expect(v.dagsforløp.map(x => x.nøkkel)).toEqual(['avreise', 'opplevelse', ...(l ? ['lunsj'] : []), ...Array(a - 1).fill('opplevelse'), 'hjemme']); expect(v.dagsforløp.every(x => x.bekreftet && x.klokke)).toBe(true);
      expect(v.innhold.filter(x => /^(Først|Så):/.test(x))).toHaveLength(a); expect(v.innhold.some(x => x.startsWith('Lunsj:'))).toBe(l); expect(v.overskrift.split(' + ')).toHaveLength(a);
      expect(t.sjekkliste.map(r => r.nøkkel)).toEqual(['dit', 'gange', 'opplevelser', ...(l ? ['mat'] : []), 'hjem']); expect(t.sjekkliste.every(r => r.status !== 'ikke-bekreftet')).toBe(true);
      expect(t.kanStartes).toBe(true); expect(t.varighetMin).toBeGreaterThan(0);
    });
  }
  it('beskrivelsen sier antallet riktig: Én / To / Tre, og lister typene når de er ulike', () => {
    expect(F['1L'].t.beskrivelse).toMatch(/^Én opplevelse \(/); expect(F['2L'].t.beskrivelse).toMatch(/^(To opplevelser \(|[A-ZÆØÅ][^,]* og )/); expect(F['3U'].t.beskrivelse).toMatch(/^(Tre opplevelser \(|[A-ZÆØÅ].*,.* og )/);
  });
  it('varigheten vokser med antallet (samme fikstur): 1 < 2 < 3, og uten lunsj er kortere enn med', () => {
    const m = k => F[k].t.varighetMin; expect(m('1L')).toBeLessThan(m('2L')); expect(m('2L')).toBeLessThan(m('3L')); for (const a of [1, 2, 3]) expect(m(a + 'U')).toBeLessThan(m(a + 'L'));
  });
  it('rutbare ledd: ut, mellom (E2, E4 ved tre) og retur; tilRute gir riktig fra/til for siste hopp og retur fra siste stopp', () => {
    expect(rutbareEtapper(F['3L'].p)).toEqual(['E1', 'E2', 'E4', 'E3']); expect(rutbareEtapper(F['1L'].p)).toEqual(['E1', 'E3']); expect(F['3L'].t.tidslinje.filter(e => e.rute).map(e => e.rute)).toEqual(['E1', 'E2', 'E4', 'E3']);
    const p = F['3L'].p, e4 = p.etapper.find(e => e.id === 'E4'), e3 = p.etapper.find(e => e.id === 'E3'); expect(tilRute(p, 'E4').fra.id).toBe(e4.fra.stoppId); expect(tilRute(p, 'E4').til.id).toBe(e4.til.stoppId); expect(tilRute(p, 'E3').fra.id).toBe(e4.til.stoppId); expect(e3.fra.stoppId).toBe(e4.til.stoppId);
  });
  it('en tur som stopper før siste opplevelse sier hvilken del som ikke er beregnet (den tredje opplevelsen / reisen videre til siste sted)', async () => {
    const sc = scenario({ antallOpplevelser: 3, måltid: 'ingen', utvalg: UBEGR }), k = kilderMed(stoppN(4)), orig = k.kollektiv; let n = 0; k.kollektiv = async (...a) => { n++; return n % 3 === 0 ? { status: 'feil', feil: 'x' } : orig(...a); };
    const m = tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }); const v = m.pakker.map(visPakke).find(x => x.ikkeBeregnet.length);
    expect(v).toBeTruthy(); expect(v.ikkeBeregnetTekst).toMatch(/^Ikke beregnet: /); expect(v.ikkeBeregnet.join(' ')).toMatch(/reisen videre|hjemreisen|den tredje opplevelsen|gangen/);
  });
});
