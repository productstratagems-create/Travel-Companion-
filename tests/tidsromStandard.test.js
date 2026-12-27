import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { merTekst, gangForskjellTekst } from '../src/anbefaling.js';
import { fraMerke } from '../src/ui/endretSted.js';
import { gangTekst } from '../src/views/reise/visningsmodell.js';
const MIN = 60000, NÅ = 1e12, rad = (ms, o = {}) => ({ ms, ...o });
describe('tidsrom ≥ 60 min skrives «1 t 5 min» også på alternativ-rader (v1.218.723)', () => {
  it('rapportert: 65 min senere', () => {
    expect(merTekst(rad(NÅ + 79 * MIN), rad(NÅ + 14 * MIN))).toBe('1 t 5 min senere');
    expect(merTekst(rad(NÅ + 99 * MIN, { ank: { ms: NÅ + 125 * MIN } }), rad(NÅ + 14 * MIN, { ank: { ms: NÅ + 5 * MIN } }))).toBe('2 t senere framme');
    expect(merTekst(rad(NÅ + 20 * MIN), rad(NÅ + 14 * MIN))).toBe('6 min senere');
  });
  it('gangforskjell og gangtid', () => {
    expect(gangForskjellTekst({ gang: 63 }, { gang: 2 })).toBe('+1 t 1 min å gå'); expect(gangForskjellTekst({ gang: 5 }, { gang: 9 })).toBe('4 min kortere å gå');
    expect(fraMerke('Mortensrud', 65)).toContain('1 t 5 min å gå'); expect(fraMerke('Mortensrud', 12)).toContain('12 min å gå');
    expect(gangTekst(75, 'Y')).toBe('ca. 1 t 15 min å gå til Y'); expect(gangTekst(4, 'Y')).toBe('ca. 4 min å gå til Y');
  });
  it('kilde: ingen rå «N min å gå»/«min senere» igjen på disse stedene', () => {
    for (const f of ['src/anbefaling.js', 'src/ui/endretSted.js', 'src/ui/fokusHandling.js']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\+ ' min (å gå|senere|igjen|kortere)/);
  });
});
