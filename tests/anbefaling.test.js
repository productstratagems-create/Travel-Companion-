// Anbefalingskortet øverst i Reisekort (v1.218.423): anbefalt avgang med begrunnelse, forklart margin og alternativkostnad. Ren modell.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { velgAnbefalt, marginTekst, merTekst, gangForskjellTekst } from '../src/anbefaling.js';

const MIN = 60000, NÅ = Date.UTC(2026, 11, 8, 22, 34);
const rad = (ms, o = {}) => ({ ms, gåOm: o.gåOm ?? 3, gang: 10, rekker: o.rekker ?? true, innstilt: !!o.innstilt, ank: o.ank == null ? undefined : { ms: o.ank }, d: { frontText: o.front || 'X' }, id: o.id || String(ms) });

describe('velgAnbefalt', () => {
  it('uten kjent ankomst: første du rekker, med den begrunnelsen', () => {
    const a = rad(NÅ + 14 * MIN), b = rad(NÅ + 20 * MIN);
    const r = velgAnbefalt([a, b]);
    expect(r.rad).toBe(a); expect(r.grunn).toBe('første-du-rekker'); expect(r.alternativer).toEqual([b]);
  });
  it('REPRODUKSJON: med kjent ankomst på minst to rader: tidligst framme, selv om en senere avgang når fram først', () => {
    const førstAvgang = rad(NÅ + 14 * MIN, { ank: NÅ + 60 * MIN }), raskere = rad(NÅ + 20 * MIN, { ank: NÅ + 45 * MIN });
    const r = velgAnbefalt([førstAvgang, raskere]);
    expect(r.rad).toBe(raskere); expect(r.grunn).toBe('tidligst-framme'); expect(r.alternativer).toEqual([førstAvgang]);
  });
  it('bare én rad med ankomst: ikke rangér på ankomst (feil anbefaling er verre enn ingen)', () => {
    const a = rad(NÅ + 14 * MIN), b = rad(NÅ + 20 * MIN, { ank: NÅ + 30 * MIN });
    expect(velgAnbefalt([a, b]).rad).toBe(a);
  });
  it('rekker du ikke, eller er innstilt: ingen anbefaling', () => {
    expect(velgAnbefalt([rad(NÅ, { rekker: false }), rad(NÅ, { innstilt: true })])).toBeNull();
    expect(velgAnbefalt([])).toBeNull();
  });
});

describe('marginTekst', () => {
  it('god margin: nevner ekstra tid du har lagt inn', () => {
    const m = marginTekst({ gåOm: 3, buf: 2, målt: true, posGrå: false });
    expect(m.tone).toBe('ok'); expect(m.tekst).toMatch(/ca\. 2 min margin/);
  });
  it('gå nå: margin = ekstra tid + det du har igjen', () => {
    expect(marginTekst({ gåOm: 0, buf: 2, målt: true, posGrå: false }).tekst).toMatch(/Gå nå/);
  });
  it('stram: når du ikke har noe igjen', () => {
    const m = marginTekst({ gåOm: -2, buf: 2, målt: true, posGrå: false });
    expect(m.tone).toBe('stram'); expect(m.tekst).toMatch(/Stramt/);
  });
  it('usikker gangtid eller gammel posisjon sies høyt', () => {
    expect(marginTekst({ gåOm: 3, buf: 2, målt: false, posGrå: false })).toMatchObject({ tone: 'usikker' });
    expect(marginTekst({ gåOm: 3, buf: 2, målt: true, posGrå: true })).toMatchObject({ tone: 'usikker' });
    expect(marginTekst({ gåOm: 3, buf: 2, målt: false, posGrå: false }).tekst).toMatch(/anslått/);
  });
});

describe('merTekst (alternativkostnad)', () => {
  it('framme-tid når begge kjenner den', () => {
    expect(merTekst(rad(NÅ + 20 * MIN, { ank: NÅ + 45 * MIN }), rad(NÅ + 14 * MIN, { ank: NÅ + 35 * MIN }))).toBe('10 min senere framme');
    expect(merTekst(rad(NÅ, { ank: NÅ + 30 * MIN }), rad(NÅ, { ank: NÅ + 40 * MIN }))).toBe('10 min tidligere framme');
  });
  it('ellers avgangstid', () => {
    expect(merTekst(rad(NÅ + 20 * MIN), rad(NÅ + 14 * MIN))).toBe('6 min senere');
  });
  it('en tidligere avgang uten kjent ankomst er ingen kostnad: ingenting', () => {
    expect(merTekst(rad(NÅ + 10 * MIN), rad(NÅ + 14 * MIN))).toBe('');
  });
  it('under ett minutt forskjell: ingenting', () => {
    expect(merTekst(rad(NÅ + 14 * MIN + 20000), rad(NÅ + 14 * MIN))).toBe('');
  });
});

describe('kortet i auto.js', () => {
  it('bruker den ene definisjonen og er bare i kortformen', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/from '\.\.\/anbefaling\.js'/);
    expect(a).toMatch(/_reisekort && tilFots[^;]*velgAnbefalt\(/);
  });
});

describe('én felles avgangsvisning (v1.218.425)', () => {
  it('REPRODUKSJON: anbefalingskortet bruker tavleRadHtml, ikke egen rutenett-rad', () => {
    const k = readFileSync('src/ui/anbefalingKort.js', 'utf8');
    expect(k).toMatch(/import \{ tavleRadHtml, retningChipHtml \} from '\.\/tavleRad\.js'/);
    expect(k).toMatch(/tavleRadHtml\(/);
    expect(k).not.toMatch(/class="at-rad anb-rad"/);
    expect(k).not.toMatch(/anb-gaa|anb-tider|anb-spor/);
  });
  it('alternativkostnaden er kort nok til å stå på én linje', () => {
    expect(merTekst(rad(NÅ + 20 * MIN, { ank: NÅ + 45 * MIN }), rad(NÅ + 14 * MIN, { ank: NÅ + 35 * MIN }))).toBe('10 min senere framme');
    expect(merTekst(rad(NÅ + 20 * MIN), rad(NÅ + 14 * MIN))).toBe('6 min senere');
  });
});

describe('brukeren velger hva det optimaliseres for (trinn 3, v1.218.459)', () => {
  const a = rad(NÅ + 14 * MIN, { gåOm: 1, ank: NÅ + 60 * MIN }), b = rad(NÅ + 20 * MIN, { gåOm: 7, ank: NÅ + 45 * MIN });
  it('standard og «tidligst-framme» er som før', async () => {
    const { velgAnbefalt: v, OPTIMALISER } = await import('../src/anbefaling.js'); const { lesOptimalisering } = await import('../src/anbefalingValg.js');
    expect(v([a, b]).rad).toBe(b); expect(v([a, b], 'tidligst-framme').rad).toBe(b); expect(OPTIMALISER).toEqual(['tidligst-framme', 'første-du-rekker', 'mest-margin']); expect(lesOptimalisering()).toBe('tidligst-framme');
  });
  it('«første-du-rekker» velger første rad, uansett ankomst', () => { const r = velgAnbefalt([a, b], 'første-du-rekker'); expect(r.rad).toBe(a); expect(r.grunn).toBe('første-du-rekker'); });
  it('«mest-margin» velger raden med mest tid før du må gå; likt → tidligste; ukjent gåOm teller ikke', () => {
    const r = velgAnbefalt([a, b], 'mest-margin'); expect(r.rad).toBe(b); expect(r.grunn).toBe('mest-margin'); expect(r.alternativer).toEqual([a]);
    const c = rad(NÅ + 30 * MIN, { gåOm: 7 }); expect(velgAnbefalt([b, c], 'mest-margin').rad).toBe(b);
    const u = { ...a, gåOm: NaN }; expect(velgAnbefalt([u, b], 'mest-margin').rad).toBe(b); expect(velgAnbefalt([u], 'mest-margin').rad).toBe(u);
  });
  it('ukjent kriterium faller tilbake til standard; lagring er gyldig bare for kjente verdier', async () => {
    const m = await import('../src/anbefalingValg.js'); expect(velgAnbefalt([a, b], 'tull').rad).toBe(b);
    m.lagreOptimalisering('mest-margin'); expect(m.lesOptimalisering()).toBe('mest-margin'); m.lagreOptimalisering('tull'); expect(m.lesOptimalisering()).toBe('mest-margin'); m.lagreOptimalisering(null); expect(m.lesOptimalisering()).toBe('tidligst-framme');
  });
});

describe('merTekst: forskjell i gange (Reisekort iterasjon 5)', () => {
  const r = (ms, o = {}) => ({ ms, ...o });
  it('sier hvor mye lenger/kortere du må gå, ved siden av framme-tiden', () => {
    expect(merTekst(r(NÅ + 20 * MIN, { gang: 9, ank: { ms: NÅ + 45 * MIN } }), r(NÅ + 14 * MIN, { gang: 5, ank: { ms: NÅ + 35 * MIN } }))).toBe('10 min senere framme · +4 min å gå');
    expect(merTekst(r(NÅ + 14 * MIN, { gang: 2 }), r(NÅ + 14 * MIN, { gang: 5 }))).toBe('3 min kortere å gå');
  });
  it('tomt når gangen er lik (samme stopp) eller ukjent — aldri en påstand uten tall', () => {
    expect(merTekst(r(NÅ + 20 * MIN, { gang: 5 }), r(NÅ + 14 * MIN, { gang: 5 }))).toBe('6 min senere');
    expect(merTekst(r(NÅ + 20 * MIN, { gang: null }), r(NÅ + 14 * MIN, { gang: 5 }))).toBe('6 min senere');
    expect(gangForskjellTekst(r(NÅ, { gang: undefined }), r(NÅ, { gang: 5 }))).toBe('');
  });
});
