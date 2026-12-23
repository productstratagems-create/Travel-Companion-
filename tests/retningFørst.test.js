// Retningsvalget står FØR det det styrer (v1.218.493): Reisekort og Reise.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Reisekort/Auto-kort: retningsfolden før anbefalt-kortet', () => {
  const a = readFileSync('src/views/auto.js', 'utf8'), i = a.indexOf('const _hånd = lastHånd(), _transportDel = filterDelHtml(alleDirs)');   // v1.218.532: folden bygges først og settes i den faste toppen (#auto-fast)
  it('folden bygges for Reisekort og står i den faste toppen, OVER kortet i rullefeltet', () => {
    expect(i).toBeGreaterThan(0); const bit = a.slice(i, i + 3500);
    expect(a).toMatch(/const fast = _el\('auto-fast'\);/);   // filterraden skrives til #auto-fast (fast topp, over rullefeltet) — ikke inn i anbefalt-kortets body
    expect(a).toMatch(/const _fastHtml = _reisekort \? filterDelKortHtml\(/);
    expect(a).toMatch(/skrivFilterdel\(fast, _fastHtml\)/);   // v1.218.548: skrives bare ved endring; v1.218.660: via skrivFilterdel
  });
  it('utenfor Reisekort (Auto-tavle) står retningsknappene som før, og ikke to ganger', () => {
    expect(a).toMatch(/\(_reisekort \? '' : retningKnapper \+/); expect((a.match(/\+ transportFoldHtml\(alleDirs\) \+ stederFoldHtml\(/g) || []).length).toBe(1);   // Auto-tavle: foldene inline, én gang
  });
});

describe('Reise: hurtigvalget (retning) over anbefalt-kortet i toppen', () => {
  const r = readFileSync('src/views/reise/index.js', 'utf8');
  it('#rs-topp = hypotese, innganger, neste', () => { expect(r).toMatch(/'rs-topp'\}?[^\n]*sek\.hypotese, sek\.innganger, sek\.neste\)/); });
});
