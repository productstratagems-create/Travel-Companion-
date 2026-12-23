/** Ikonene åpner panelet og det blir stående (v1.218.671): dokument-lytteren lukket det fordi .fi-rad ikke var «inne i filteret». */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FILTER_INNE, innenforFilter, filterIkonerHtml, filterPanelHtml } from '../src/ui/filterRad.js';

const auto = readFileSync('src/views/auto.js', 'utf8');
describe('innenforFilter', () => {
  const mk = h => { document.body.innerHTML = h; return document.body; };
  it('ikonene, chip-raden og panelet er inne; resten er utenfor', () => {
    const b = mk(filterIkonerHtml({ retning: { kort: 'x', full: 'x', aktiv: true }, transport: { full: 't' }, åpen: 'retning' }) + filterPanelHtml({ id: 'retning', tittel: 'R', innhold: '<button id="i">a</button>', hånd: 'høyre' }) + '<div class="rk-filterrad"><button id="c">c</button></div><p id="ute">u</p>');
    expect(innenforFilter(b.querySelector('.fi-retning'))).toBe(true);
    expect(innenforFilter(b.querySelector('.fi-ikon'))).toBe(true);
    expect(innenforFilter(b.querySelector('#i'))).toBe(true);
    expect(innenforFilter(b.querySelector('#c'))).toBe(true);
    expect(innenforFilter(b.querySelector('#ute'))).toBe(false);
    expect(innenforFilter(null)).toBe(false);
  });
  it('detaljene: konstanten nevner alle tre, og auto.js bruker funksjonen, ikke en egen selektor', () => {
    expect(FILTER_INNE).toBe('.rk-filterrad, .fi-rad, .rk-panel');
    expect(auto).toContain('if (_filterPanel && e.target && !innenforFilter(e.target)) {');
    expect(auto).not.toContain("closest('.rk-filterrad')");
  });
});
