import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stikkHøyde } from '../src/views/auto.js';
const css = fs.readFileSync('src/style/settings.css', 'utf8');
const regel = sel => (css.split('\n').find(l => l.startsWith(sel)) || '');
describe('festet øverst i Reisekort (v1.218.520)', () => {
  it('filterfold og ikke-fold er sticky i rullefeltet, stablet', () => {
    const a = regel('#v-auto.reisekort .rk-innhold .auto-filterfold{');
    const b = regel('#v-auto.reisekort .rk-innhold .at-ikke{');
    expect(a).toMatch(/position:sticky;top:var\(--rk-kant,6px\);/);
    expect(a).toMatch(/background:var\(--bg\)/);
    expect(b).toMatch(/position:sticky;top:calc\(var\(--rk-kant,6px\) \+ var\(--rk-stikk1,0px\)\)/);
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
describe('knapper over den festede linja skjules ikke (v1.218.526)', () => {
  it('ingen lapp eller negativ margin som dekker innhold over linja', () => {
    expect(css).not.toMatch(/\.auto-filterfold::before/);
    expect(css).not.toMatch(/rk-stikk0/);
    const a = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-innhold .auto-filterfold{'));
    expect(a).not.toMatch(/margin:calc\(-/);
    expect(a).toMatch(/margin:0;/);
  });
  it('tomme/skjulte blokker over lista tar ingen plass', () => {
    expect(css).toMatch(/\.rk-innhold > :empty,#v-auto\.reisekort \.rk-innhold > \[hidden\]\{display:none\}/);
  });
});

describe('luft under og dekning over den festede linja (v1.218.527)', () => {
  it('elementet etter linja har luft; linja har ingen margin', () => {
    expect(css).toMatch(/\.auto-filterfold \+ \*\{margin-top:\.6rem\}/);
  });
  it('en egen kant øverst i rullefeltet dekker glipen; linjene står rett under den', () => {
    expect(css).toMatch(/\.rk-innhold::before\{content:"";display:block;position:sticky;top:0;z-index:6;height:var\(--rk-kant,6px\);background:var\(--bg\)\}/);
    const a = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-innhold .auto-filterfold{'));
    const b = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-innhold .at-ikke{'));
    expect(a).toContain('top:var(--rk-kant,6px)');
    expect(b).toContain('top:calc(var(--rk-kant,6px) + var(--rk-stikk1,0px))');
    expect(a).not.toMatch(/box-shadow:0 -/);
  });
});

describe('statisk dekning fra topplinja (v1.218.529)', () => {
  it('topplinja maler kanten nedover over rullefeltets topp, over de festede linjene', () => {
    const t = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-topp{position:relative;'));
    expect(t).toContain('box-shadow:0 var(--rk-kant,6px) 0 0 var(--bg)');
    const z = +t.match(/z-index:(\d+)/)[1];
    expect(z).toBeGreaterThan(6);   // over kant-stripa (6) og linjene (4/3)
  });
});

describe('«Andre alternativer» festes under ikke-folden (v1.218.530)', () => {
  it('CSS: sticky under kant + linje + ikke-fold, opak, over radene', () => {
    const a = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-innhold .anb-andre{'));
    expect(a).toContain('position:sticky');
    expect(a).toContain('top:calc(var(--rk-kant,6px) + var(--rk-stikk1,0px) + var(--rk-stikk2,0px))');
    expect(a).toContain('background:var(--bg)');
    expect(+a.match(/z-index:(\d+)/)[1]).toBeLessThan(3);   // under ikke-folden (3) og linja (4)
  });
  it('--rk-stikk2 = ikke-foldens høyde, 0 uten', () => {
    const body = document.createElement('div');
    body.innerHTML = '<details class="auto-filterfold"><summary>x</summary></details><details class="at-ikke"></details><div class="anb-andre">Andre alternativer</div>';
    Object.defineProperty(body.querySelector('.at-ikke'), 'offsetHeight', { value: 37 });
    stikkHøyde(body);
    expect(body.style.getPropertyValue('--rk-stikk2')).toBe('37px');
    const u = document.createElement('div');
    u.innerHTML = '<details class="auto-filterfold"><summary>x</summary></details>';
    stikkHøyde(u);
    expect(u.style.getPropertyValue('--rk-stikk2')).toBe('0px');
  });
});

describe('ingen gummibånd i rullefeltet (v1.218.531)', () => {
  it('.rk-innhold har overscroll-behavior-y:none, contain som reserve', () => {
    const r = css.split('\n').find(l => l.startsWith('.rk-innhold{'));
    expect(r).toContain('overscroll-behavior:contain;overscroll-behavior-y:none');
  });
});
