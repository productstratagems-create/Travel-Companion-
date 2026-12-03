// Reisefasen fra legs og klokke (ren): én definisjon som Underveis (track.js) og Reise deler. «Vent» (før første avgang) er Reises eget tillegg.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { faseFraLegs, reiseFase, NAER_FRAMME_MINS } from '../../src/reisefase.js';

const T0 = Date.parse('2026-12-05T10:00:00Z'), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString();
const leg = (dep, arr) => ({ depTime: dep == null ? null : { time: iso(dep) }, arrTime: arr == null ? null : { time: iso(arr) } });
const t = m => T0 + m * MIN;

describe('faseFraLegs (uendret oppførsel fra track.js computeState)', () => {
  const legs = [leg(0, 10), leg(14, 30)];
  it('riding til etappen ankommer; platform mellom etappene; arrived etter siste', () => {
    expect(faseFraLegs(legs, t(5))).toEqual({ phase: 'riding', i: 0 }); expect(faseFraLegs(legs, t(12))).toEqual({ phase: 'platform', i: 0, next: 1 });
    expect(faseFraLegs(legs, t(20))).toEqual({ phase: 'riding', i: 1 }); expect(faseFraLegs(legs, t(31))).toEqual({ phase: 'arrived', i: 1 });
  });
  it('ingen etapper: arrived; ukjent ankomsttid: riding (som før)', () => { expect(faseFraLegs([], t(0))).toEqual({ phase: 'arrived', i: 0 }); expect(faseFraLegs(null, t(0))).toEqual({ phase: 'arrived', i: 0 }); expect(faseFraLegs([leg(0, null)], t(5))).toEqual({ phase: 'riding', i: 0 }); });
  it('track.js bruker den delte funksjonen (ikke en egen kopi)', () => { const s = fs.readFileSync('src/views/track.js', 'utf8'); expect(s).toMatch(/from '\.\.\/reisefase\.js'/); expect(s).not.toMatch(/for \(let i = 0; i < legs\.length; i\+\+\) \{\s*const arrTs/); });
});
describe('reiseFase (Reise): vent, ombord, bytte, framme, ferdig – eller null uten grunnlag', () => {
  const legs = [leg(0, 10), leg(14, 30)];
  it('før første avgang: vent', () => { expect(reiseFase(legs, t(-5)).fase).toBe('vent'); });
  it('etappe i gang: ombord (med etappeindeks); mer enn terskelen igjen på siste etappe er fortsatt ombord', () => { expect(reiseFase(legs, t(5))).toMatchObject({ fase: 'ombord', i: 0 }); expect(reiseFase(legs, t(30 - NAER_FRAMME_MINS - 1))).toMatchObject({ fase: 'ombord', i: 1 }); });
  it('bytte mellom etappene', () => { expect(reiseFase(legs, t(12))).toMatchObject({ fase: 'bytte', i: 0, next: 1 }); });
  it('framme: siste etappe med høyst NAER_FRAMME_MINS igjen; en ikke-siste etappe er aldri «framme»', () => {
    expect(reiseFase(legs, t(30 - NAER_FRAMME_MINS)).fase).toBe('framme'); expect(reiseFase(legs, t(29)).fase).toBe('framme'); expect(reiseFase(legs, t(9)).fase).toBe('ombord');
  });
  it('ferdig etter siste ankomst', () => { expect(reiseFase(legs, t(31)).fase).toBe('ferdig'); });
  it('uten grunnlag (ingen etapper, ukjent første avgang, ugyldig klokke): fase null, ingen gjetning', () => {
    expect(reiseFase([], t(0)).fase).toBeNull(); expect(reiseFase(null, t(0)).fase).toBeNull(); expect(reiseFase([leg(null, 10)], t(5)).fase).toBeNull(); expect(reiseFase(legs, NaN).fase).toBeNull();
  });
  it('minIgjen: minutter til siste ankomst når kjent', () => { expect(reiseFase(legs, t(20)).minIgjen).toBe(10); expect(reiseFase([leg(0, null)], t(5)).minIgjen).toBeNull(); });
});
