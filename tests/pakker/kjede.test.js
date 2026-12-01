// Leveranse 3a: kjedeFor er den ene definisjonen av kjeden. 2 + lunsj må være identisk med dagens faste kjeder.
import { describe, it, expect } from 'vitest';
import { kjedeFor, KJEDE } from '../../src/pakker/konstanter.js';

describe('kjedeFor', () => {
  it('standard (2 + lunsj) er byte-identisk med de faste kjedene fra før', () => {
    expect([...KJEDE.V1]).toEqual(['E1', 'G1', 'O1', 'G2', 'M', 'G3', 'E2', 'G4', 'O2', 'G5', 'E3']);
    expect([...KJEDE.V3]).toEqual(['E1', 'G1', 'O1', 'G2', 'E2', 'G3', 'M', 'G4', 'O2', 'G5', 'E3']);
    expect(kjedeFor()).toEqual(KJEDE.V1);
  });
  it('1, 2 og 3 opplevelser, med og uten lunsj', () => {
    expect([...kjedeFor({ antall: 1 })]).toEqual(['E1', 'G1', 'O1', 'G2', 'M', 'G3', 'E3']);
    expect([...kjedeFor({ antall: 1, lunsj: false })]).toEqual(['E1', 'G1', 'O1', 'G2', 'E3']);
    expect([...kjedeFor({ antall: 2, lunsj: false })]).toEqual(['E1', 'G1', 'O1', 'G2', 'E2', 'G3', 'O2', 'G4', 'E3']);
    expect([...kjedeFor({ antall: 3 })]).toEqual(['E1', 'G1', 'O1', 'G2', 'M', 'G3', 'E2', 'G4', 'O2', 'G5', 'E4', 'G6', 'O3', 'G7', 'E3']);
    expect([...kjedeFor({ antall: 3, variant: 'V3' })]).toEqual(['E1', 'G1', 'O1', 'G2', 'E2', 'G3', 'M', 'G4', 'O2', 'G5', 'E4', 'G6', 'O3', 'G7', 'E3']);
    expect([...kjedeFor({ antall: 3, lunsj: false })]).toEqual(['E1', 'G1', 'O1', 'G2', 'E2', 'G3', 'O2', 'G4', 'E4', 'G5', 'O3', 'G6', 'E3']);
  });
  it('V3 uten stopp 2 (1 opplevelse) og V3 uten lunsj gir de samme kjedene som V1; ugyldig antall kaster', () => {
    expect(kjedeFor({ antall: 1, variant: 'V3' })).toEqual(kjedeFor({ antall: 1 })); expect(kjedeFor({ antall: 2, lunsj: false, variant: 'V3' })).toEqual(kjedeFor({ antall: 2, lunsj: false }));
    for (const a of [0, 4, 2.5, '2']) expect(() => kjedeFor({ antall: a })).toThrow(/UGYLDIG_KJEDE/);
  });
  it('invarianter: starter E1, slutter E3, unike id-er, ett M bare med lunsj, O-er i rekkefølge, aldri to kollektiv/gange rett etter hverandre uten gange mellom', () => {
    for (const antall of [1, 2, 3]) for (const lunsj of [true, false]) for (const variant of ['V1', 'V3']) {
      const k = kjedeFor({ antall, lunsj, variant }); expect(k[0]).toBe('E1'); expect(k[k.length - 1]).toBe('E3'); expect(new Set(k).size).toBe(k.length);
      expect(k.filter(x => x === 'M').length).toBe(lunsj ? 1 : 0); expect(k.filter(x => x[0] === 'O')).toEqual(['O1', 'O2', 'O3'].slice(0, antall));
      for (let i = 1; i < k.length - 1; i++) if (k[i][0] === 'E') expect(k[i - 1][0] === 'G' || k[i - 1][0] === 'M' || k[i - 1][0] === 'O').toBe(true);
    }
  });
});
