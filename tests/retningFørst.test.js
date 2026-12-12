// Retningsvalget står FØR det det styrer (v1.218.493): Reisekort og Reise.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Reisekort/Auto-kort: retningsfolden før anbefalt-kortet', () => {
  const a = readFileSync('src/views/auto.js', 'utf8'), i = a.indexOf('body.innerHTML = (_reisekort ? filterFoldHtml(');
  it('body.innerHTML starter med folden for Reisekort; kortet kommer etterpå', () => {
    expect(i).toBeGreaterThan(0); const bit = a.slice(i, i + 3000);
    expect(bit.indexOf('filterFoldHtml(')).toBeLessThan(bit.indexOf('anbefalingKortHtml({'));
  });
  it('utenfor Reisekort (Auto-tavle) står retningsknappene som før, og ikke to ganger', () => {
    const bit = a.slice(i, i + 3500); expect(bit).toMatch(/\(_reisekort \? '' : retningKnapper \+/); expect((bit.match(/filterFoldHtml\(/g) || []).length).toBe(1);
  });
});

describe('Reise: hurtigvalget (retning) over anbefalt-kortet i toppen', () => {
  const r = readFileSync('src/views/reise/index.js', 'utf8');
  it('#rs-topp = hypotese, innganger, neste', () => { expect(r).toMatch(/'rs-topp'\}?[^\n]*sek\.hypotese, sek\.innganger, sek\.neste\)/); });
});
