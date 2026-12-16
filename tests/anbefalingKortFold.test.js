// Margin og «Hvorfor anbefalt?» er kollapset som standard (v1.218.537); tonen står synlig i summary.
import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.mock('../src/ui/tavleRad.js', () => ({ tavleRadHtml: () => '<div class="at-rad">rad</div>' }));   // raden testes andre steder; her er det folden under den som gjelder
import fs from 'node:fs';
import { anbefalingKortHtml, margeTone } from '../src/ui/anbefalingKort.js';
import { settFold } from '../src/ui/fold.js';

const rad = { id: 'x', gåOm: 3, ms: Date.now() + 180000, call: { _fra: { name: 'Bøler' }, serviceJourney: { line: { publicCode: '3' } } }, ank: { ms: Date.now() + 1800000 } };
const a = { rad, grunn: 'tidligst-framme', alternativer: [] };   // v1.218.567: folden står bare når den sier noe — her en anbefaling som ikke er den første du rekker
const kort = (margin) => { const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a, i: 0, margin, nå: Date.now(), meld: null }); return d; };
beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });

describe('anbefalt-kortet: margin og begrunnelse foldet', () => {
  it('lukket som standard; summary har tonens ikon og korttekst, ikke den lange teksten', () => {
    for (const [tone, ikon, tekst] of [['ok', '✓', 'God margin'], ['stram', '!', 'Stram margin'], ['usikker', '?', 'Usikker margin']]) {
      const d = kort({ tone, tekst: 'Gangtiden er anslått — marginen er usikker.' }); const f = d.querySelector('details.anb-mer');
      expect(f).not.toBe(null); expect(f.hasAttribute('open')).toBe(false); expect(f.dataset.fold).toBe('anbefaling');
      const s = f.querySelector('summary'); expect(s.textContent).toContain(ikon); expect(s.textContent).toContain(tekst); expect(s.textContent).not.toContain('anslått');
      expect(s.querySelector('.anb-ikon')).not.toBe(null);
      expect(f.querySelector('.anb-margin').textContent).toContain('anslått'); expect(f.querySelector('.anb-hvorfor').textContent).toContain('Hvorfor anbefalt?');
    }
  });
  it('uten margin: bare begrunnelsen, i en lukket fold', () => {
    const f = kort(null).querySelector('details.anb-mer'); expect(f.hasAttribute('open')).toBe(false); expect(f.querySelector('.anb-margin')).toBe(null);
    expect(f.querySelector('summary').textContent).toContain('Hvorfor anbefalt?'); expect(f.querySelector('.anb-hvorfor')).not.toBe(null);
  });
  it('åpen/lukket huskes mellom omtegninger', () => {
    expect(kort({ tone: 'ok', tekst: 'x' }).querySelector('details.anb-mer').hasAttribute('open')).toBe(false);
    settFold('anbefaling', true);
    expect(kort({ tone: 'ok', tekst: 'x' }).querySelector('details.anb-mer').hasAttribute('open')).toBe(true);
  });
  it('escaper tekstene', () => {
    const f = kort({ tone: 'ok', tekst: '<b>x</b>' }).querySelector('.anb-margin'); expect(f.innerHTML).toContain('&lt;b&gt;'); expect(f.querySelector('b')).toBe(null);
  });
  it('margeTone: én definisjon av ikon og korttekst', () => {
    expect(margeTone('ok')).toEqual({ ikon: '✓', tekst: 'God margin' }); expect(margeTone('stram')).toEqual({ ikon: '!', tekst: 'Stram margin' }); expect(margeTone('hva som helst')).toEqual({ ikon: '?', tekst: 'Usikker margin' });
  });
  it('CSS finnes for folden', () => {
    const css = fs.readFileSync('src/style/settings.css', 'utf8');
    expect(css).toMatch(/\.anb-mer > summary\{[^}]*list-style:none/); expect(css).toMatch(/\.anb-mer > summary\{[^}]*min-height:44px/);
  });
});

describe('folden står bare når den sier noe (v1.218.567, «liten verdi … bør det kuttes?»)', () => {
  const kortG = (grunn, margin) => { const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a: { rad, grunn, alternativer: [] }, i: 0, margin, nå: Date.now(), meld: null }); return d; };
  it('OK-margin på første avgang du rekker: ingen fold (kortet sier «gå om N min» og «gå kl.» allerede)', () => {
    for (const m of [{ tone: 'ok', tekst: 'x', min: 2 }, { tone: 'ok', tekst: 'x', min: 0 }, { tone: 'ok', tekst: 'x', ved: true }, null]) expect(kortG('første-du-rekker', m).querySelector('details.anb-mer')).toBeNull();
  });
  it('stram eller usikker margin: folden står (usikkerhet skal ikke skjules)', () => {
    for (const tone of ['stram', 'usikker']) expect(kortG('første-du-rekker', { tone, tekst: 'x' }).querySelector('details.anb-mer')).not.toBeNull();
  });
  it('anbefalingen er ikke den første du rekker (tidligst framme / mest margin): folden forklarer hvorfor', () => {
    for (const g of ['tidligst-framme', 'mest-margin']) expect(kortG(g, { tone: 'ok', tekst: 'x', min: 4 }).querySelector('.anb-hvorfor')).not.toBeNull();
  });
  it('«★ anbefalt»-merket er borte (tittelen «Anbefalt akkurat nå» sier det): anbefalt står én gang', () => {
    const d = kortG('første-du-rekker', null); expect(d.querySelector('.anb-merke')).toBeNull(); expect(d.querySelector('.anb-tittel').textContent).toBe('Anbefalt akkurat nå'); expect(d.textContent.match(/nbefalt/g).length).toBe(1);
  });
});
