// @vitest-environment jsdom
// Trinn 2 (v1.218.783): Fokus-kortet sier HVORFOR akkurat denne avgangen — én definisjon (`grunnTekst`) delt med anbefalingskortets fold.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fokusHandlingHtml, kortElementer, KORT_ELEMENTER } from '../src/ui/fokusHandling.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';
import { grunnTekst, stabiliserAnbefalt, marginTekst } from '../src/anbefaling.js';

const NÅ = Date.parse('2026-12-01T22:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());

const rad = (o = {}) => ({
  ms: NÅ + 8 * 60000, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Mortensrud',
  d: { frontText: 'Kolsås', lines: [{ id: 'RUT:Line:3', code: '3', colour: '#e60000', mode: 'bus' }] },
  call: { realtime: true, quay: { id: 'NSR:Quay:1', publicCode: '1' }, _fra: { name: 'Mortensrud' }, serviceJourney: { id: 'sj1' } },
  ank: { ms: NÅ + 33 * 60000, navn: 'Kolsås' }, ...o,
});
const ANDRE = [rad({ ms: NÅ + 20 * 60000 })];
const anb = (grunn, alt = ANDRE) => ({ rad: rad(), grunn, alternativer: alt });
const mT = () => marginTekst({ gåOm: 3, buf: 1, målt: true, posGrå: false, minTilAvgang: 8 });
const GANG = { mins: 5, målt: true, ved: false };
const kort = (a, fase = '') => fokusHandlingHtml({ a, gang: GANG, margin: mT(), nå: NÅ, fase });
const dom = h => { const d = document.createElement('div'); d.innerHTML = h; return d; };
const hv = h => { const n = dom(h).querySelector('[data-el="hvorfor"]'); return n ? n.textContent.replace(/\s+/g, ' ').trim() : null; };

describe('grunnTekst: ÉN definisjon av begrunnelsen', () => {
  const ank = NÅ + 33 * 60000, ms = NÅ + 8 * 60000;
  it('tidligst-framme nevner ankomst', () => expect(grunnTekst('tidligst-framme', { ank, ms })).toMatch(/^Tidligst framme \(\d\d:\d\d\) av avgangene du rekker\.$/));
  it('første-du-rekker (med og uten ankomst)', () => {
    expect(grunnTekst('første-du-rekker', { ank, ms })).toMatch(/^Første avgang du rekker, framme \d\d:\d\d\.$/);
    expect(grunnTekst('første-du-rekker', { ank: null, ms })).toBe('Første avgang du rekker.');
  });
  it('mest-margin', () => expect(grunnTekst('mest-margin', { ank, ms })).toBe('Mest tid før du må gå av avgangene du rekker.'));
  it('ro sier at anbefalingen ble stående, ikke at den er raskest', () => expect(grunnTekst('ro', { ank, ms })).toBe('Samme stopp som sist, så anbefalingen ikke hopper.'));
  it('ukjent grunn gir ingenting', () => expect(grunnTekst('noe-annet', { ank, ms })).toBe(''));
});

describe('stabiliserAnbefalt: holdt tilbake av ro sier «ro», ikke tidligst-framme', () => {
  it('grunn blir ro når raden byttes til forrige stopp', () => {
    const a = rad({ ms: NÅ + 5 * 60000, ank: { ms: NÅ + 30 * 60000 }, st: 'B' });
    const b = rad({ ms: NÅ + 6 * 60000, ank: { ms: NÅ + 31 * 60000 }, st: 'A' });
    const r = stabiliserAnbefalt({ rad: a, grunn: 'tidligst-framme', alternativer: [b] }, [a, b], 'A', x => x.st);
    expect(r.rad).toBe(b); expect(r.grunn).toBe('ro');
  });
});

describe('Fokus-kortet har «hvorfor»', () => {
  it('står når det fantes alternativer', () => {
    expect(hv(kort(anb('mest-margin')))).toBe('Mest tid før du må gå av avgangene du rekker.');
    expect(hv(kort(anb('tidligst-framme')))).toMatch(/^Tidligst framme \(/);
    expect(hv(kort(anb('første-du-rekker')))).toMatch(/^Første avgang du rekker/);
  });
  it('står ikke uten alternativer (ingenting å velge mellom)', () => expect(hv(kort(anb('mest-margin', [])))).toBeNull());
  it('står ikke ved ukjent grunn', () => expect(hv(kort(anb('xx')))).toBeNull());
  it('står i orienterer og på vei, ikke i venter', () => {
    expect(hv(kort(anb('mest-margin'), ''))).not.toBeNull();
    expect(hv(kort(anb('mest-margin'), 'på vei'))).not.toBeNull();
    expect(hv(kort(anb('mest-margin'), 'venter'))).toBeNull();
  });
  it('KORT_ELEMENTER: ett spørsmål, ikke delt', () => {
    const e = KORT_ELEMENTER.find(x => x.id === 'hvorfor');
    expect(e.faser).toEqual(['orienterer', 'på vei']);
    expect(KORT_ELEMENTER.filter(x => x.spørsmål === e.spørsmål)).toHaveLength(1);
    expect(kortElementer('venter')).not.toContain('hvorfor');
  });
  it('samme tekst som anbefalingskortets fold (én definisjon)', () => {
    const a = anb('tidligst-framme');
    const fold = dom(anbefalingKortHtml({ a, i: 0, margin: mT(), nå: NÅ })).querySelector('.anb-hvorfor').textContent.replace('Hvorfor anbefalt?', '').trim();
    expect(hv(kort(a))).toBe(fold);
  });
  it('ingen «beste» og ikke prefikset «Hvorfor anbefalt?» på Fokus', () => {
    const t = hv(kort(anb('tidligst-framme')));
    expect(t).not.toMatch(/best/i); expect(t).not.toContain('Hvorfor anbefalt');
  });
});
