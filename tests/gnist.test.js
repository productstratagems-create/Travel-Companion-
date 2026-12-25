/** Gnisten er et tegnet SVG, ikke tegnet ✦ (v1.218.687). */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gnistHtml } from '../src/ui/gnist.js';
import { stopHeadHtml } from '../src/views/auto.js';
describe('gnist', () => {
  it('SVG med fast størrelse, currentColor og aria-hidden', () => { const h = gnistHtml(18); expect(h).toContain('width="18"'); expect(h).toContain('fill="currentColor"'); expect(h).toContain('aria-hidden="true"'); expect(h).not.toContain('✦'); });
  it('Reisekort-knappen har SVG (20 px), ikke tegnet', () => {
    const h = stopHeadHtml({ id: 'a', name: 'X', lat: 1, lon: 2 }, 3, false, { opp: true }); expect(h).toContain('width="20"'); expect(h).not.toContain('\u2726'); expect(h).toContain('aria-label="Opplevelser ved X"');
  });
  it('avgangsdetalj-knappen har SVG foran teksten', () => { const s = readFileSync('src/views/selected.js', 'utf8'); expect(s).toContain("gnistHtml(18) + '<span>' + esc(OPP_TEKST.knapp(navn))"); });
});
