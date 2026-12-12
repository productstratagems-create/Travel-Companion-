// Symbolnivå: ÉN definisjon etter zoom og LEDIG flate (v1.218.401).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { nivåTak, symbolTak, ledigFlate, symbolNivå, SYMBOL_FLATE, SYMBOL_ANDEL } from '../src/ui/kartNivå.js';
import { nivåTak as nivåTakAuto } from '../src/views/auto.js';
import { stoppEtikettHtml } from '../src/ui/mapIcons.js';
import { lappType, LAPP_PRIO } from '../src/ui/lappPlass.js';

const sym = (n, o = {}) => Array.from({ length: n }, (_, i) => ({ id: 'S' + i, prio: i, gulv: i === 0 ? 1 : 0, ...o }));
const sum = m => [...m.values()].reduce((t, v) => t + SYMBOL_FLATE[v], 0);

describe('trapp og flate', () => {
  it('én tabell: beinlappene og symbolene har samme zoomtrinn', () => {
    for (const z of [5, 11.9, 12, 13.9, 14, 15.9, 16, 19]) { expect(nivåTakAuto(z)).toBe(nivåTak(z)); expect(symbolTak(z)).toBe(nivåTak(z) - 1); }
    expect([10, 13, 15, 17].map(symbolTak)).toEqual([0, 1, 2, 3]);
  });
  it('ledig flate = kartet minus bunnkortet og kontrollene (aldri negativ)', () => {
    const hel = ledigFlate({ x: 390, y: 770 }), medKort = ledigFlate({ x: 390, y: 770 }, { kortBunn: 420 });
    expect(medKort).toBeLessThan(hel); expect(medKort).toBeCloseTo(390 * 350 - 4600, -2);
    expect(ledigFlate({ x: 390, y: 770 }, { kortBunn: 900 })).toBe(0);
    expect(ledigFlate(null)).toBe(0);
  });
});

describe('symbolNivå', () => {
  const flate = ledigFlate({ x: 390, y: 770 });
  it('lav zoom: bare glyf; høy zoom og rikelig flate: alle full', () => {
    expect([...symbolNivå({ zoom: 9, flate, symboler: sym(3) }).values()]).toEqual([0, 0, 0]);   // taket er 0: gulvet kan ikke løfte over taket
    const høy = symbolNivå({ zoom: 17, flate: flate * 10, symboler: sym(3) });
    expect([...høy.values()]).toEqual([3, 3, 3]);
  });
  it('monotont: mer zoom eller mer flate gir aldri lavere nivå', () => {
    for (const n of [1, 2, 4, 6]) {
      let forrige = null;
      for (const z of [8, 11, 12, 13, 14, 15, 16, 17]) {
        const m = symbolNivå({ zoom: z, flate, symboler: sym(n) }), s = sum(m);
        if (forrige != null) expect(s).toBeGreaterThanOrEqual(forrige);
        forrige = s;
      }
      let fl = null;
      for (const f of [0, 20000, 60000, 140000, 300000]) { const s = sum(symbolNivå({ zoom: 16, flate: f, symboler: sym(n) })); if (fl != null) expect(s).toBeGreaterThanOrEqual(fl); fl = s; }
    }
  });
  it('budsjettet holdes, og det MINST viktige symbolet senkes først (anbefalt beholder sitt nivå)', () => {
    const m = symbolNivå({ zoom: 17, flate: 70000, symboler: sym(5) });
    expect(sum(m)).toBeLessThanOrEqual(70000 * SYMBOL_ANDEL + SYMBOL_FLATE[1] * 0);   // alle ved gulv er unntaket under
    expect(m.get('S0')).toBeGreaterThanOrEqual(m.get('S1')); expect(m.get('S1')).toBeGreaterThanOrEqual(m.get('S4'));
  });
  it('gulvet holdes selv uten plass: det viktigste symbolet viser alltid gåtid', () => {
    const m = symbolNivå({ zoom: 17, flate: 0, symboler: sym(3) });
    expect(m.get('S0')).toBe(1); expect(m.get('S2')).toBe(0);
  });
  it('REPRODUKSJON: et bunnkort tar flate, så et høyt kort gir færre/enklere symboler enn et lavt', () => {
    const uten = sum(symbolNivå({ zoom: 16, flate: ledigFlate({ x: 390, y: 770 }, { kortBunn: 0 }), symboler: sym(8) }));
    const med = sum(symbolNivå({ zoom: 16, flate: ledigFlate({ x: 390, y: 770 }, { kortBunn: 600 }), symboler: sym(8) }));
    expect(med).toBeLessThan(uten);
  });
});

describe('formen per nivå (Reise-etiketten)', () => {
  const e = { navn: 'X', tilbud: [{ modus: 'bus', gangMin: 5 }], avg: [{ linje: '73', min: 1, rekker: 'rekker', gåOm: 1, anbefalt: true }, { linje: '77', min: 4, rekker: 'rekker', gåOm: 1 }, { linje: '74', min: 9, rekker: 'rekker', gåOm: 4 }] };
  it('0 glyf alene · 1 + gåtid · 2 + beste brikke · 3 og utelatt = full som før', () => {
    const t = n => stoppEtikettHtml(e, n);
    expect(t(0)).toContain('rs-mark-glyf'); expect(t(0)).not.toContain('gåtid'); expect(t(0)).not.toContain('rs-mark-tekst');
    expect(t(1)).toContain('gåtid: 5 min'); expect(t(1)).not.toContain('rs-mark-tekst');
    expect((t(2).match(/rs-mark-tekst/g) || []).length).toBe(1); expect(t(2)).toContain('73 · gå om 1 min');
    expect(t(3)).toBe(stoppEtikettHtml(e)); expect((t(3).match(/rs-mark-tekst/g) || []).length).toBe(2); expect(t(3)).toContain(' +1');
    expect(t(0)).toContain('rs-mark--n0'); expect(t(3)).not.toContain('rs-mark--n');
  });
});

describe('inn i ryddingen og tegningen', () => {
  it('rs-mark er en lapptype i ryddingen, med kortform = uten brikker; glyfen skjules aldri', () => {
    expect(lappType(new Set(['rs-mark', 'rs-mark--tilbud']))).toBe('symbol');
    expect(LAPP_PRIO.symbol).toBeGreaterThan(LAPP_PRIO.stopp); expect(LAPP_PRIO.symbol).toBeLessThan(LAPP_PRIO.gang);
    const css = readFileSync('src/style/settings.css', 'utf8');
    expect(css).toMatch(/\.rs-mark\.kort \.rs-mark-avgr\{display:none\}/);
    expect(css).toMatch(/\.rs-mark\.lapp-skjult\{visibility:visible!important\}/);
    expect(readFileSync('src/ui/lappPlass.js', 'utf8')).toMatch(/\.quay-pin, \.rs-mark--tilbud/);
  });
  it('Reisekort regner nivå av LEDIG flate og lar nøkkelen følge kortets hvilehøyde', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/symbolNivå\(\{ zoom: _aMap\.getZoom\(\), flate: ledigFlate\(_aMap\.getSize\(\), \{ kortBunn: reisekortBunn\(\) \}\)/);
    expect(a).toMatch(/høyde: Math\.max\(0, box\.height - reisekortBunn\(\)\), zoom: _aMap\.getZoom\(\)/);
    expect(a).toMatch(/\(reisekortBunn\(\) \? '\|rk' \+ Math\.round\(reisekortBunn\(\) \/ 24\) : ''\)/);
    expect(a).toMatch(/makeStoppEtikettIcon\(x, _rkNivå\.get\(x\.id\)\)/);
  });
});
