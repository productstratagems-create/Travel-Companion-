import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const base = readFileSync('src/style/base.css', 'utf8'), lys = readFileSync('src/style/theme-light.css', 'utf8');
describe('heldekkende bakgrunnsfarge under gradienten (v1.218.703)', () => {
  it('mørk: html,body har background-color etter gradienten (ellers nullstiller shorthand den)', () => {
    const blokk = base.slice(base.indexOf('html,body{'), base.indexOf('}', base.indexOf('html,body{')));
    expect(blokk.indexOf('background-color:var(--bg)')).toBeGreaterThan(blokk.indexOf('background:var(--bg-gradient)'));
  });
  it('lys: samme', () => {
    const blokk = lys.slice(lys.indexOf('html[data-theme="light"],'), lys.indexOf('}', lys.indexOf('html[data-theme="light"],')));
    expect(blokk).toMatch(/background-color:\s*var\(--bg\)/);
    expect(blokk.indexOf('background-color')).toBeGreaterThan(blokk.indexOf('background:'));
  });
});
