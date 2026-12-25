/** Toppen i Reisekort ryddet (v1.218.691): segmentert verktøylinje og chips med ramme (reglene festes; målingen er gjort i Chromium 390 px). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/style/settings.css', 'utf8');
describe('CSS', () => {
  it('verktøylinja deler ramme i kortformen: ingen gap, bare ytterkantene runde', () => {
    expect(css).toContain('#v-auto.reisekort .fi-rad{gap:0}'); expect(css).toContain('#v-auto.reisekort .fi-rad .fi-knapp:first-child{border-radius:8px 0 0 8px;margin-left:0}');
    expect(css).toContain('#v-auto.reisekort .auto-knapper .board-more-btn{border-radius:0 8px 8px 0;margin-left:-1px;min-height:32px;height:32px');
  });
  it('«6 ▾» og ✦ er rammede chips på 32 px', () => {
    expect(css).toMatch(/#v-auto \.auto-stop-more\{[^}]*min-height:32px[^}]*border:1px solid/); expect(css).toMatch(/\.auto-opp\{border:1px solid[^}]*min-height:32px/);
  });
  it('pila er tegnet og aksentfarget', () => { expect(css).toMatch(/\.auto-pil\{[^}]*color:var\(--accent\)/); });
});
