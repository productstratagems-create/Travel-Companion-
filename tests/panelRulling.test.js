import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { draIgnorert } from '../src/ui/reisekort.js';
import { aktiveFørst } from '../src/views/auto.js';
describe('panel ruller', () => {
  it('drag ignoreres i panelet', () => {
    const d = document.createElement('div'); d.innerHTML = '<div class="rk-panel"><b></b></div><i></i>';
    expect(draIgnorert(d.querySelector('b'))).toBe(true);
    expect(draIgnorert(d.querySelector('i'))).toBe(false);
  });
  it('start() bruker unntaket', () => {
    expect(readFileSync('src/ui/reisekort.js', 'utf8')).toMatch(/if \(draIgnorert\(e\.target\)\) return;/);
  });
  it('aktive linjer først', () => {
    const l = [{ nøkkel: 'a', modus: 'bus' }, { nøkkel: 'b', modus: 'bus' }];
    const r = aktiveFørst(l, new Set(), new Set(['a']));
    expect(r.map(x => x.nøkkel)).toEqual(['b', 'a']);
  });
});
