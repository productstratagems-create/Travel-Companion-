// docs/retningschips.md er bundet til koden: endres et tall i koden uten at dokumentet endres, faller testen (v1.218.516).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CENTRE_MAX_KM, AT_CENTRE_KM, MIN_GAIN_KM, SENTRA, RESERVE_MAKS_KM } from '../src/api/centre.js';
import { OMR_NÆR_M, OMR_FJERN_M, OMR_HULL_GRADER, OMR_MAKS } from '../src/maalomrader.js';

const doc = readFileSync('docs/retningschips.md', 'utf8');
const nb = n => String(n).replace('.', ',');
describe('docs/retningschips.md ↔ koden', () => {
  it('sentrumsreglene: 40 km, 1,5 km, 1,2 km og 18 byer', () => {
    expect(doc).toMatch(new RegExp('\\| ' + nb(CENTRE_MAX_KM) + ' km \\|')); expect(doc).toMatch(new RegExp('\\| ' + nb(AT_CENTRE_KM) + ' km \\|')); expect(doc).toMatch(new RegExp('\\| ' + nb(MIN_GAIN_KM) + ' km \\|'));
    expect(doc).toContain('18 byer'); expect(SENTRA.length).toBe(18);
  });
  it('reservesentrum: 25 km', () => { expect(doc).toMatch(new RegExp('\\| ' + RESERVE_MAKS_KM + ' km \\|')); });
  it('målområdene: 1500 m, 15000 m, 45°, 3', () => {
    expect(doc).toMatch(new RegExp('\\| ' + OMR_NÆR_M + ' m \\|')); expect(doc).toMatch(new RegExp('\\| ' + OMR_FJERN_M + ' m \\|')); expect(doc).toMatch(new RegExp('\\| ' + OMR_HULL_GRADER + '° \\|')); expect(doc).toMatch(new RegExp('\\| ' + OMR_MAKS + ' \\|'));
  });
  it('modellen og testene det peker på finnes', () => { for (const f of ['src/retningsvalg.js', 'tests/retningsvalg.test.js', 'src/api/centre.js', 'src/maalomrader.js']) expect(() => readFileSync(f, 'utf8')).not.toThrow(); });
});
