// Avgangstiden («går 07:27») er fremhevet så den kan sammenlignes mellom avganger (v1.218.538).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gårKlokkeHtml } from '../src/ui/tavleRad.js';
const css = fs.readFileSync('src/style/settings.css', 'utf8'), tavle = fs.readFileSync('src/ui/tavleRad.js', 'utf8'), auto = fs.readFileSync('src/views/auto.js', 'utf8');
const regel = start => css.split('\n').find(l => l.startsWith(start)) || '';

describe('avgangstiden fremhevet', () => {
  it('markup: lite «går» foran et eget fet klokkeslett; textContent uendret («går 07:27»)', () => {
    const d = document.createElement('div'); d.innerHTML = gårKlokkeHtml('07:27');
    expect(d.textContent).toBe('går 07:27'); expect(d.querySelector('.at-gaar-ord').textContent).toBe('går'); expect(d.querySelector('.at-gaar-tid').textContent).toBe('07:27');
    expect(d.querySelector('small.at-klokke-gaar')).not.toBe(null);
  });
  it('escaper', () => { expect(gårKlokkeHtml('<b>x</b>')).toContain('&lt;b&gt;'); });
  it('én definisjon: tavlerad og kombirad bruker samme hjelper (ingen egen «går »-streng)', () => {
    expect(tavle).toContain('gårKlokkeHtml(min >= NEDTELLING_MAKS_MIN ? clk(x.ms) : clkDay(x.ms, nå))');   // v1.218.780: med dag når reisen ikke er i dag expect(auto).toContain('gårKlokkeHtml(_klokke(går))');
    expect(tavle).not.toMatch(/<small class="at-klokke-gaar">går /); expect(auto).not.toMatch(/<small class="at-klokke-gaar">går /);
  });
  it('CSS: klokkeslettet er stort (1 rem), lyst, halvfett og har tabulære tall; ordet er lite', () => {
    const g = regel('.at-klokke-ank .at-klokke-gaar{'); expect(g).toContain('font-size:1rem'); expect(g).toContain('color:var(--text)'); expect(g).toContain('font-variant-numeric:tabular-nums');
    expect(regel('.at-klokke-ank .at-gaar-tid{')).toContain('font-weight:700'); expect(regel('.at-klokke-ank .at-gaar-ord{')).toContain('font-size:.6rem');
  });
  it('reisetid og «framme»-ordet forblir små (ikke alle småord økes)', () => {
    expect(regel('.at-klokke-ank .at-klokke-ord,.at-klokke-ank .at-klokke-gaar,.at-klokke-ank .at-klokke-reise{')).toContain('font-size:.6rem');
  });
});
