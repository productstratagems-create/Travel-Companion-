// v1.218.822 — gangtiden står i PÅ-lappen (som Reisekorts «Mortensrud · 12 min»), ikke bare som prikker på streken.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { påLappTid } from '../src/ui/påLappTid.js';

const t = m => m + ' min';
describe('påLappTid', () => {
  it('REPRODUKSJON: gangen gjelder → tallet føyes til lappen', () => { expect(påLappTid({ mins: 13 }, true, t)).toBe(' · 13 min'); });
  it('gjelder ikke (i fart, grå posisjon, avgått) → ingenting', () => { expect(påLappTid({ mins: 13 }, false, t)).toBe(''); });
  it('ukjent eller under ett minutt → ingenting, aldri «NaN min»', () => {
    expect(påLappTid({ mins: NaN }, true, t)).toBe(''); expect(påLappTid(null, true, t)).toBe(''); expect(påLappTid({ mins: 0 }, true, t)).toBe('');
  });
});
describe('kilde', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('bare PÅ-lappen får tiden, og den oppdateres uten å bygge kartet om', () => {
    expect(s).toContain("pk.kind === 'på' ? _påTid(dep, gå, avgått) : ''");
    expect(s).toMatch(/_selVehicle\(dep, legs, now\); _oppdaterPåLapp\(dep, now\); _oppdaterGangStripe\(dep\); _gangFølgTrinn\(now\); return; \}/);
    expect(s).toContain('_selPåMark.setTooltipContent(html)');
    expect(s).toContain("_selPåMark = null; _selPåHtml = '';");
  });
  it('samme regel som kartet bruker for gangen (gangGjelder), ikke en annen', () => {
    expect(s).toContain('_påTid(dep, hvorErDu().gangGjelder, avgått)');
  });
});
