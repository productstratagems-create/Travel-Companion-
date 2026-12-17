// Reiseforslag med bytter (v1.218.487): slakere kriterium, hjemover og «alle» får søk, ærlige merker.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kombiRader, KOMBI_SLAKK_MIN, KOMBI_MAKS } from '../src/reiseTil.js';

const t = hm => Date.parse('2026-12-12T' + hm + ':00+01:00');
const rad = (ank, bytter, gåOm = 5) => ({ type: 'kollektiv', ank, bytter, fakta: [], gåOm, linjer: [] });
const best = { besteAnk: t('16:42') };

describe('slakere kriterium (bestilt): bytte-reiser som alternativ selv om de er litt tregere', () => {
  it('før-bildet: uten slakk skjules en bytte-reise som er 8 min senere', () => { expect(kombiRader([rad(t('16:50'), 1)], best)).toEqual([]); });
  it('med slakk vises den, merket «N min senere» — aldri «raskere»', () => {
    const k = kombiRader([rad(t('16:50'), 1)], { ...best, slakkMin: KOMBI_SLAKK_MIN });
    expect(k.length).toBe(1); expect(k[0].fakta).toContain('8 min senere'); expect(k[0].fakta.join()).not.toMatch(/raskere/);
  });
  it('lenger enn slakken: skjult; innen 3 min: «omtrent like tidlig framme» (ingen dom, ikke «2 min raskere»)', () => {
    expect(kombiRader([rad(t('16:55'), 1)], { ...best, slakkMin: KOMBI_SLAKK_MIN })).toEqual([]);
    expect(kombiRader([rad(t('16:43'), 1)], { ...best, slakkMin: KOMBI_SLAKK_MIN })[0].fakta).toContain('omtrent like tidlig framme');
    expect(kombiRader([rad(t('16:41'), 1)], { ...best, slakkMin: KOMBI_SLAKK_MIN })[0].fakta).toContain('omtrent like tidlig framme');
  });
  it('klart raskere: «N min raskere» som før; direkte rader kommer aldri med', () => {
    expect(kombiRader([rad(t('16:30'), 1)], { ...best, slakkMin: KOMBI_SLAKK_MIN })[0].fakta).toContain('12 min raskere');
    expect(kombiRader([rad(t('16:45'), 0)], { ...best, slakkMin: KOMBI_SLAKK_MIN })).toEqual([]);
  });
  it('høyst KOMBI_MAKS rader (forslag, ikke ny tavle), og uten slakk er alt som før', () => {
    const mange = [1, 2, 3, 4, 5].map(i => rad(t('16:3' + i), 1));
    expect(kombiRader(mange, { ...best, slakkMin: KOMBI_SLAKK_MIN }).length).toBe(KOMBI_MAKS);
    expect(kombiRader(mange, best).length).toBe(5);
  });
});

describe('Auto-kort/Reisekort søker bytter også for hjemover og «alle»', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('_kombiFor utelater ikke lenger «alle»/«hjem», og målet kommer fra hjemover-stoppene og vanene', () => {
    expect(a).not.toMatch(/valg === 'alle' \|\| valg === 'hjem'\) return null/);
    expect(a).toMatch(/valg === 'hjem'[\s\S]{0,200}hjemStopp\(\)/);
    expect(a).toMatch(/valg === 'alle'[\s\S]{0,300}(routeShortcuts|vaneMål)/);
  });
  it('slakken sendes til kombiRader', () => { expect(a).toMatch(/kombiRader\(reiseRader\(utenSkjulteReiser\(kv\.tps\), nå, null\), \{[^}]*slakkMin: [^}]*KOMBI_SLAKK_MIN/); });
});
