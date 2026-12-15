// Margintallet står i den lukkede folden i anbefalingskortet (Reisekort iterasjon 2, v1.218.543).
import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('../src/ui/tavleRad.js', () => ({ tavleRadHtml: () => '<div class="at-rad">rad</div>' }));
import { marginTekst } from '../src/anbefaling.js';
import { anbefalingKortHtml, margeTone } from '../src/ui/anbefalingKort.js';

const a = { rad: { ms: 1, gåOm: 3, rekker: true, d: { lines: [] }, call: {} }, grunn: 'første-du-rekker', alternativer: [] };
const summary = (margin) => { const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a, i: 0, margin, nå: 0, meld: null, gang: null }); return d.querySelector('details.anb-mer > summary'); };
beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });

describe('marginTekst gir tallet', () => {
  it('ok med ekstra tid: min = ekstra (4)', () => { expect(marginTekst({ gåOm: 13, buf: 4, målt: true })).toMatchObject({ tone: 'ok', min: 4 }); });
  it('gå nå med ekstra tid: min = ekstra', () => { expect(marginTekst({ gåOm: 0, buf: 2, målt: true })).toMatchObject({ tone: 'ok', min: 2 }); });
  it('rekker akkurat (ingen ekstra tid): min = 0', () => { expect(marginTekst({ gåOm: 5, buf: 0, målt: true })).toMatchObject({ tone: 'ok', min: 0 }); });
  it('stram, usikker (anslått / grå posisjon / ukjent): ingen tall (null) — ukjent er ikke 0', () => {
    for (const m of [marginTekst({ gåOm: -2, buf: 3, målt: true }), marginTekst({ gåOm: 0, buf: 0, målt: true }), marginTekst({ gåOm: 5, buf: 4, målt: false }), marginTekst({ gåOm: 5, buf: 4, målt: true, posGrå: true }), marginTekst({ gåOm: NaN, buf: 4, målt: true })]) expect(m.min).toBe(null);
  });
  it('teksten er uendret', () => { expect(marginTekst({ gåOm: 13, buf: 4, målt: true }).tekst).toBe('Går du om 13 min, rekker du med ca. 4 min margin.'); });
});

describe('margeTone med tall', () => {
  it('ok + minutter ≥ 1: «4 min margin»; ok + 0: «Rekker akkurat»; uten tall: som før', () => {
    expect(margeTone('ok', 4)).toEqual({ ikon: '✓', tekst: '4 min margin' }); expect(margeTone('ok', 0)).toEqual({ ikon: '✓', tekst: 'Rekker akkurat' });
    expect(margeTone('ok')).toEqual({ ikon: '✓', tekst: 'God margin' }); expect(margeTone('ok', null).tekst).toBe('God margin');
  });
  it('stram og usikker viser aldri tall', () => { expect(margeTone('stram', 3).tekst).toBe('Stram margin'); expect(margeTone('usikker', 3).tekst).toBe('Usikker margin'); });
});

describe('kortet', () => {
  it('lukket fold: «4 min margin» i summary; anslått gangtid: «Usikker margin» uten tall', () => {
    expect(summary(marginTekst({ gåOm: 13, buf: 4, målt: true })).textContent).toContain('4 min margin');
    const u = summary(marginTekst({ gåOm: 13, buf: 4, målt: false })).textContent; expect(u).toContain('Usikker margin'); expect(u).not.toMatch(/\d/);
  });
  it('åpen fold har fortsatt hele margin-teksten', () => {
    const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a, i: 0, margin: marginTekst({ gåOm: 13, buf: 4, målt: true }), nå: 0, meld: null, gang: null });
    expect(d.querySelector('.anb-margin').textContent).toContain('rekker du med ca. 4 min margin');
  });
});
