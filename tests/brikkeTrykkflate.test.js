// Reisekort iterasjon 13 (v1.218.555): avgangsbrikkene på kartet har en trykkflate på minst ~40 px (synlig brikke ~19 px).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/style/reise.css', 'utf8');
describe('trykkflate på kartbrikkene', () => {
  const regel = css.match(/\.rs-mark-tekst\{position:relative\}\s*\.rs-mark-tekst::after\{([^}]*)\}/);
  it('en usynlig utvidelse rundt brikken (::after) som er en del av brikken', () => {
    expect(regel).not.toBeNull();
    expect(regel[1]).toMatch(/content:''/); expect(regel[1]).toMatch(/position:absolute/);
  });
  it('utvidelsen er minst 10 px opp og ned og høyst 3 px til sidene (naboen står 4 px unna)', () => {
    const m = regel[1].match(/inset:(-?\d+)px (-?\d+)px/);
    expect(m).not.toBeNull();
    expect(Math.abs(Number(m[1]))).toBeGreaterThanOrEqual(10);
    expect(Math.abs(Number(m[2]))).toBeLessThanOrEqual(3);
  });
});
