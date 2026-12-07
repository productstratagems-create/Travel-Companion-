// ⚙-menyen holdes innenfor skjermen for begge hender, og skjul-chipen ligger aldri på kompasset (v1.218.394).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { forankreMeny } from '../src/ui/nav.js';
import { kartChipSide, kompassHjørne } from '../src/haand.js';

const B = 390;
const knapp = (l, b = 56) => ({ left: l, right: l + b });

describe('forankreMeny', () => {
  it('⚙ ved venstre kant (høyrehendt): forankret til venstre, innenfor skjermen', () => {
    const f = forankreMeny(knapp(80), B);
    expect(f).toEqual({ venstre: 80, høyre: null });
    expect(f.venstre).toBeGreaterThanOrEqual(8);
  });
  it('⚙ ved høyre kant (venstrehendt): forankret til høyre som før', () => {
    expect(forankreMeny(knapp(260), B)).toEqual({ venstre: null, høyre: B - 316 });
  });
  it('helt ut mot kanten: minst 8 px margin på begge sider', () => {
    expect(forankreMeny(knapp(0), B).venstre).toBe(8);
    expect(forankreMeny(knapp(B - 56), B).høyre).toBe(8);
  });
});

describe('skjul-chipen og kompasset', () => {
  it('motsatt side av kompasset, for begge hender', () => {
    expect(kompassHjørne('høyre')).toBe('topleft'); expect(kartChipSide('høyre')).toBe('høyre');
    expect(kompassHjørne('venstre')).toBe('topright'); expect(kartChipSide('venstre')).toBe('venstre');
  });
  it('CSS og kilde: klassen flytter chipen til høyre, og settes av hånd-hendelsen', () => {
    expect(readFileSync('src/style/settings.css', 'utf8')).toMatch(/\.auto-kart-chip\.auto-kart-chip--høyre\{left:auto;right:6px\}/);
    const k = readFileSync('src/ui/kartVerktoy.js', 'utf8');
    expect(k).toMatch(/classList\.toggle\('auto-kart-chip--høyre', kartChipSide\(hånd\) === 'høyre'\)/);
    expect(k).toMatch(/HÅND_HENDELSE, e => \{[^}]*settKartChip\(e\.detail\)/);
    expect(readFileSync('src/ui/nav.js', 'utf8')).toMatch(/const f = forankreMeny\(r, window\.innerWidth\);/);
  });
});
