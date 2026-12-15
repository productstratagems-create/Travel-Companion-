// Retningsvalget står FØR det det styrer (v1.218.493): Reisekort og Reise.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Reisekort/Auto-kort: retningsfolden før anbefalt-kortet', () => {
  const a = readFileSync('src/views/auto.js', 'utf8'), i = a.indexOf('const _foldHtml = (_reisekort ? filterFoldHtml(');   // v1.218.532: folden bygges først og settes i den faste toppen (#auto-fast)
  it('folden bygges for Reisekort og står i den faste toppen, OVER kortet i rullefeltet', () => {
    expect(i).toBeGreaterThan(0); const bit = a.slice(i, i + 3500);
    expect(bit.indexOf('_foldHtml')).toBeLessThan(bit.indexOf('anbefalingKortHtml({'));
    expect(a).toMatch(/const _fastHtml = _reisekort \? _foldHtml/);
    expect(a).toMatch(/fast\.innerHTML = _fastHtml;/);   // v1.218.548: skrives bare ved endring
  });
  it('utenfor Reisekort (Auto-tavle) står retningsknappene som før, og ikke to ganger', () => {
    const bit = a.slice(i, i + 5000); expect(bit).toMatch(/\(_reisekort \? '' : retningKnapper \+/); expect((bit.match(/filterFoldHtml\(/g) || []).length).toBe(1);
  });
});

describe('Reise: hurtigvalget (retning) over anbefalt-kortet i toppen', () => {
  const r = readFileSync('src/views/reise/index.js', 'utf8');
  it('#rs-topp = hypotese, innganger, neste', () => { expect(r).toMatch(/'rs-topp'\}?[^\n]*sek\.hypotese, sek\.innganger, sek\.neste\)/); });
});
