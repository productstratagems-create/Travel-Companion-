// v1.218.746 — med «alle» retninger finnes ingen felles destinasjon: kortet heter «Neste du rekker» og sammenligner ikke framme-tider på tvers av retninger.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { merTekst } from '../src/anbefaling.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';

const NÅ = Date.parse('2026-12-28T17:20:00Z');
const rad = (o = {}) => ({ d: { lines: [{ code: 'B62', mode: 'bus' }], frontText: 'Elverum torv' }, ms: NÅ + 5 * 60000, rekker: true, gåOm: 2, call: {}, ...o });
const kort = o => anbefalingKortHtml({ a: { rad: rad(), grunn: 'første-du-rekker', alternativer: [] }, i: 0, margin: { tone: 'ok', tekst: 'ok', min: 6 }, nå: NÅ, ...o });

describe('tittel', () => {
  it('standard er «Anbefalt akkurat nå»', () => { expect(kort()).toContain('Anbefalt akkurat nå'); });
  it('med «alle»: «Neste du rekker», ikke «anbefalt»', () => {
    const h = kort({ tittel: 'Neste du rekker' }); expect(h).toContain('Neste du rekker'); expect(h).not.toMatch(/Anbefalt akkurat nå|Anbefalt avgang/);
  });
});

describe('alternativene på tvers av retninger sammenlignes ikke på framme-tid', () => {
  const a = rad({ ank: { ms: NÅ + 30 * 60000 } }), b = rad({ ms: NÅ + 6 * 60000, ank: { ms: NÅ + 90 * 60000 } });
  it('vanlig: «senere framme»', () => { expect(merTekst(b, a)).toMatch(/senere framme/); });
  it('uten felles destinasjon: bare avgangstid', () => {
    const t = merTekst(b, a, { utenFramme: true }); expect(t).not.toMatch(/framme/); expect(t).toMatch(/1 min senere/);
  });
});

describe('auto.js binder det', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('«alle» med flere retninger velger første-du-rekker, ikke tidligst-framme', () => {
    expect(s).toMatch(/const _ikkeSammeReise = _reisekort && harBegge && _atRetning === 'alle'/);
    expect(s).toMatch(/_ikkeSammeReise && lesOptimalisering\(\) === 'tidligst-framme' \? 'første-du-rekker'/);
    expect(s).toMatch(/merTekst\(x, anb\.rad, \{ utenFramme: _ikkeSammeReise \}\)/);
    expect(s).toMatch(/tittel: _ikkeSammeReise \? 'Neste du rekker' : ''/);
  });
});
