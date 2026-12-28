/** v1.218.751: ingen imperativ i store bokstaver. Avgangen er hovedtallet; margin og gangtid er fakta i vanlig skrift. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { tavleRadHtml, margTekst } from '../src/ui/tavleRad.js';
const nå = Date.parse('2026-11-22T11:49:00+01:00');
const x = o => ({ d: { frontText: 'Nyjordet', lines: [{ code: '72', mode: 'bus' }] }, ms: nå + 13 * 60000, call: {}, rekker: true, herNavn: 'Mortensrud', gang: 12, gåOm: 1, ...o });
const stor = h => (h.match(/<span class="at-min[^"]*">.*?<\/span>/) || [''])[0];
describe('storteksten er avgangen, aldri en kommando', () => {
  for (const gåOm of [5, 1, 0]) it('gåOm ' + gåOm, () => {
    const h = tavleRadHtml(x({ gåOm }), nå, 0);
    expect(stor(h)).toMatch(/13<small>min/); expect(stor(h)).not.toMatch(/gå nå|gå om/i);
    expect(h).toContain('at-margin">' + margTekst(gåOm) + '<');
  });
  it('rekker ikke: ingen margin-linje', () => { expect(tavleRadHtml(x({ rekker: false, gåOm: -3 }), nå, 0)).not.toMatch(/at-margin/); });
  it('margTekst', () => { expect(margTekst(1)).toBe('1 min margin'); expect(margTekst(0)).toBe('ingen margin'); expect(margTekst(-2)).toBe('ingen margin'); });
  it('kilden har ikke «gå nå» som stor tekst i rad eller fokusboks', () => {
    for (const f of ['src/ui/tavleRad.js', 'src/ui/fokusHandling.js']) expect(readFileSync(f, 'utf8')).not.toMatch(/<b>gå nå<\/b>|'gå nå' : x\.gåOm/);
  });
});
