/** v1.218.757: kartknapp i Fokus: avgang ⇄ ankomst. Ankomst uten kjent mål gjettes aldri. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ankomstRamme, sideTekst, nesteSide } from '../src/ui/fokusKart.js';
import { fokusSelektorer } from '../src/fokus.js';
import { ZOOM } from '../src/ui/kartRamme.js';
const st = (n, i) => ({ name: n, lat: 59.9 + i / 100, lon: 10.8 });
const LINJE = ['A', 'B', 'C', 'D', 'E', 'F'].map(st);
describe('ankomstRamme', () => {
  it('siste ≤ 4 stopp inn mot målet, målet inkludert; nærhetstrinn', () => {
    const r = ankomstRamme(LINJE);
    expect(r.pts).toEqual(LINJE.slice(-4).map(s => [s.lat, s.lon])); expect(r.maksZoom).toBe(ZOOM.NÆRHET);
  });
  it('korte linjer: alle', () => { expect(ankomstRamme(LINJE.slice(0, 2)).pts.length).toBe(2); });
  it('ingen linje / ingen koordinater: null (ingenting gjettes)', () => {
    expect(ankomstRamme([])).toBeNull(); expect(ankomstRamme(null)).toBeNull();
    expect(ankomstRamme([{ name: 'X' }])).toBeNull();
  });
});
describe('knappen sier hva et trykk gjør', () => {
  it('tekst og bytte', () => {
    expect(sideTekst('avgang', true)).toMatch(/ankomst/i); expect(sideTekst('ankomst', true)).toMatch(/avgang/i);
    expect(sideTekst('avgang', false)).toMatch(/ankomst ukjent/); expect(nesteSide('avgang')).toBe('ankomst'); expect(nesteSide('ankomst')).toBe('avgang');
  });
});
describe('Fokus folder søylen, men ikke vår knapp', () => {
  it('selektoren skiller ut #auto-map-side', () => {
    const s = fokusSelektorer('v-auto').join('\n');
    expect(s).toContain('.kart-verktøy .kv-knapp:not(#auto-map-side)'); expect(s).not.toMatch(/#v-auto \.kart-verktøy\s*$/m);
  });
});
describe('koblingen (kildebinding)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('knappen bare med Fokus-kartet aktivt; tilbake til avgang ved ny anbefaling', () => {
    expect(s).toMatch(/_tegnSideKnapp\(_fkAkt,/); expect(s).toMatch(/_kartSide = 'avgang'/);
  });
  it('nullstilling, trykk-vakt og ramme er bundet', () => {
    expect(s).toContain("if (_sideNøkkel !== _sideAnb) { _sideAnb = _sideNøkkel; _kartSide = 'avgang'; }");
    expect(s).toContain('if (!_sideHarMål) { try { const pop = L.popup(');   // v1.218.774: vakten sier «ankomst ukjent» i stedet for å tie
    expect(s).toContain('ANKOMST_UKJENT_TEKST).openOn(_aMap)');
    expect(s).toContain('const rammePts = _ankomstAkt ? _ankomstPts.pts : _avgR ? _avgR.pts : gåRamme');
  });
  it('ankomst rammer inn med ankomstRamme og aldri etter at du har rørt kartet uten trykk', () => {
    expect(s).toMatch(/ankomstRamme\(/); expect(s).toMatch(/_aUserMoved = false; _aFitKey = ''; _aKey = ''; _renderMap\(\);\s*\}\s*\}\)/);
  });
});
