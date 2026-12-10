// Anbefalingskortet øverst i Reisekort (v1.218.423): anbefalt avgang med begrunnelse, forklart margin og alternativkostnad. Ren modell.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { velgAnbefalt, marginTekst, merTekst } from '../src/anbefaling.js';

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
    expect(k).toMatch(/import \{ tavleRadHtml \} from '\.\/tavleRad\.js'/);
    expect(k).toMatch(/tavleRadHtml\(/);
    expect(k).not.toMatch(/class="at-rad anb-rad"/);
    expect(k).not.toMatch(/anb-gaa|anb-tider|anb-spor/);
  });
  it('alternativkostnaden er kort nok til å stå på én linje', () => {
    expect(merTekst(rad(NÅ + 20 * MIN, { ank: NÅ + 45 * MIN }), rad(NÅ + 14 * MIN, { ank: NÅ + 35 * MIN }))).toBe('10 min senere framme');
    expect(merTekst(rad(NÅ + 20 * MIN), rad(NÅ + 14 * MIN))).toBe('6 min senere');
  });
});
