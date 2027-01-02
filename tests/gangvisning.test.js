// v1.218.824 — «Gangruta»-knappen på kartet og stripa over det.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gangvisningVis, gangStripe } from '../src/ui/gangvisning.js';

const v = m => m + ' min';
describe('gangvisningVis', () => {
  it('vises når gangen gjelder, avgangen ikke har gått og påstigningen finnes', () => { expect(gangvisningVis({ gangGjelder: true, avgått: false, harPåstigning: true })).toBe(true); });
  it('ikke i fart/grå posisjon, ikke avgått, ikke uten påstigning', () => {
    expect(gangvisningVis({ gangGjelder: false, avgått: false, harPåstigning: true })).toBe(false);
    expect(gangvisningVis({ gangGjelder: true, avgått: true, harPåstigning: true })).toBe(false);
    expect(gangvisningVis({ gangGjelder: true, avgått: false, harPåstigning: false })).toBe(false);
  });
});
describe('gangStripe', () => {
  it('alt kjent → stedet, meter, minutter, gå senest', () => {
    expect(gangStripe({ navn: 'Munkerudkleiva', distM: 240, mins: 8, senestTekst: '18:32', fmtVarighet: v })).toBe('Munkerudkleiva · 240 m · 8 min · gå senest 18:32');
  });
  it('over en kilometer → km', () => { expect(gangStripe({ navn: 'X', distM: 1250, mins: 15, fmtVarighet: v })).toBe('X · 1.3 km · 15 min'); });
  it('ukjent utelates, aldri NaN', () => {
    const s = gangStripe({ navn: 'X', distM: NaN, mins: NaN, senestTekst: '', fmtVarighet: v });
    expect(s).toBe('X'); expect(s).not.toMatch(/NaN/);
  });
});
describe('kilde', () => {
  const s = readFileSync('src/views/selected.js', 'utf8'), kv = readFileSync('src/ui/kartVerktoy.js', 'utf8');
  it('knappen ligger i verktøysøyla og bruker gangvisningens definisjon', () => {
    expect(s).toContain("leggTilVerktøy(_selMap, 'gang'");
    expect(s).toContain('gangvisningVis(');
    expect(kv).toMatch(/gang: 16/);
  });
  it('fullskjermen huskes ikke (ingen settKartForm i gangvisningen) og gjenopprettes', () => {
    const i = s.indexOf('function _gangvisning'), j = s.indexOf('\n}\n', i);
    const b = s.slice(i, j);
    expect(b).not.toContain('settKartForm'); expect(b).toContain('_gangFør');
    expect(b).toContain("STEG_TAK['gå']");
  });
});

import { stripeTopp } from '../src/ui/gangvisning.js';
describe('stripeTopp (v1.218.828: stripa klippet av statuslinja)', () => {
  it('REPRODUKSJON: kartet rullet 40 px bak statuslinja (55 px) → stripa flyttes ned 55+10+40', () => {
    expect(stripeTopp(-40, 55)).toBe(105);
  });
  it('kartets topp under statuslinja → bare margin', () => { expect(stripeTopp(120, 55)).toBe(10); expect(stripeTopp(55, 55)).toBe(10); });
  it('ukjente tall gir margin, aldri NaN', () => { expect(stripeTopp(NaN, NaN)).toBe(10); });
  it('kilde: satt ved åpning og hvert tikk', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain('wrap.appendChild(d); d.firstChild.innerHTML = _gangStripeHtml(dep); _gangStripeTopp(d);');
    expect(s).toMatch(/if \(bar\) _gangStripeTopp\(bar\);/);
    expect(s).toContain("getComputedStyle(document.body, '::before').height");
  });
});
