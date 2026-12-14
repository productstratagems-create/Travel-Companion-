import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stikkHøyde } from '../src/views/auto.js';
const css = fs.readFileSync('src/style/settings.css', 'utf8');
const regel = sel => (css.split('\n').find(l => l.startsWith(sel)) || '');
describe('festet øverst i Reisekort (v1.218.520)', () => {
  it('filterfold og ikke-fold er sticky i rullefeltet, stablet', () => {
    const a = regel('#v-auto.reisekort .rk-innhold .auto-filterfold{');
    const b = regel('#v-auto.reisekort .rk-innhold .at-ikke{');
    expect(a).toMatch(/position:sticky;top:0;/);
    expect(a).toMatch(/background:var\(--bg\)/);
    expect(b).toMatch(/position:sticky;top:var\(--rk-stikk1,0px\)/);
    expect(b).toMatch(/background:var\(--bg\)/);
    const z = r => +r.match(/z-index:(\d+)/)[1];
    expect(z(a)).toBeGreaterThan(z(b));
  });
  it('åpen fold begrenses så den ikke dekker kortet', () => {
    expect(css).toMatch(/\.at-ikke\[open\]\{max-height:min\(55dvh,22rem\);overflow-y:auto/);
  });
  it('--rk-stikk1 = filterlinjas høyde, 0 uten', () => {
    const body = document.createElement('div');
    body.innerHTML = '<details class="auto-filterfold"><summary>x</summary></details><details class="at-ikke"></details>';
    Object.defineProperty(body.querySelector('.auto-filterfold'), 'offsetHeight', { value: 44 });
    expect(stikkHøyde(body)).toBe(44);
    expect(body.style.getPropertyValue('--rk-stikk1')).toBe('44px');
    const tom = document.createElement('div');
    expect(stikkHøyde(tom)).toBe(0);
    expect(tom.style.getPropertyValue('--rk-stikk1')).toBe('0px');
  });
});
describe('glipe over festet linje (v1.218.521)', () => {
  it('bakgrunnen forlenges oppover over filterlinja', () => {
    expect(css).toMatch(/\.auto-filterfold::before\{content:"";position:absolute;[^}]*top:-1\.5rem;height:1\.5rem;background:var\(--bg\)/);
  });
});
describe('luften over linja (v1.218.522)', () => {
  const lag = (foldTop, innTop, scroll) => {
    const inn = document.createElement('div'); inn.className = 'rk-innhold';
    const body = document.createElement('div'); inn.append(body);
    body.innerHTML = '<details class="auto-filterfold"><summary>x</summary></details>';
    inn.getBoundingClientRect = () => ({ top: innTop });
    inn.scrollTop = scroll;
    body.querySelector('.auto-filterfold').getBoundingClientRect = () => ({ top: foldTop });
    return body;
  };
  it('linja trekkes opp over luften', () => {
    const body = lag(509, 478, 0);
    stikkHøyde(body);
    expect(body.style.getPropertyValue('--rk-stikk0')).toBe('31px');
  });
  it('mer enn grensen er innhold: ikke trukket over', () => {
    const body = lag(478 + 80, 478, 0);
    stikkHøyde(body);
    expect(body.style.getPropertyValue('--rk-stikk0')).toBe('0px');
  });
  it('ingen flimring: andre måling med linja alt opptrukket gir samme luft', () => {
    const body = lag(509, 478, 0);
    stikkHøyde(body);
    body.querySelector('.auto-filterfold').getBoundingClientRect = () => ({ top: 478 });
    stikkHøyde(body);
    expect(body.style.getPropertyValue('--rk-stikk0')).toBe('31px');
  });
  it('CSS bruker --rk-stikk0 som negativ topp-margin', () => {
    expect(css).toMatch(/\.auto-filterfold\{position:sticky;top:0;[^}]*margin:calc\(-1 \* var\(--rk-stikk0,0px\)\) 0 0/);
  });
});
