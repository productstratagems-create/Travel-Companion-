// v1.218.742 — «Bussen nærmer seg», fase 3: teksten og at den bare står på anbefalt-kortet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bussTekst } from '../src/ui/bussTekst.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';

describe('bussTekst: radens språk, rolig avrunding, tom når vi ikke vet', () => {
  const t = (tilstand, avstandM = null) => bussTekst({ tilstand, avstandM });
  it('nærmer: kilometer med én desimal fra 1 km, avrundet til 100 m under 2 km, 0,5 km over', () => {
    expect(t('nærmer', 1840)).toBe('Bussen er 1,8 km unna · på vei hit');
    expect(t('nærmer', 1960)).toBe('Bussen er 2,0 km unna · på vei hit');
    expect(t('nærmer', 3320)).toBe('Bussen er 3,5 km unna · på vei hit');
    expect(t('nærmer', 3200)).toBe('Bussen er 3,0 km unna · på vei hit');
  });
  it('under 1 km: meter avrundet til 50', () => {
    expect(t('nærmer', 430)).toBe('Bussen er 450 m unna · på vei hit');
    expect(t('nærmer', 980)).toBe('Bussen er 1 km unna · på vei hit');
    expect(t('nærmer', 120)).toBe('Bussen er 100 m unna · på vei hit');
  });
  it('ved, passert, ingen', () => {
    expect(t('ved')).toBe('Bussen er ved stoppet');
    expect(t('passert', 400)).toBe('Bussen har passert stoppet');
    expect(t('ingen')).toBe('Ingen posisjon fra denne bussen');
  });
  it('skjult, ukjent tilstand og manglende input gir tom tekst, aldri «undefined»', () => {
    expect(t('skjult')).toBe(''); expect(t('noe-annet')).toBe(''); expect(bussTekst(null)).toBe('');
    expect(t('nærmer', null)).toBe('');
  });
});

const rad = (o = {}) => ({ d: { lines: [{ code: '70', mode: 'bus' }], frontText: 'Stjørdal' }, ms: Date.parse('2026-12-28T09:22:00Z'), rekker: true, gåOm: 5, call: { realtime: true }, ...o });
const NÅ = Date.parse('2026-12-28T09:10:00Z');

describe('visningen: bare anbefalt-kortet, under raden, over folden', () => {
  const a = txt => ({ rad: rad({ bussTekst: txt }), grunn: 'første-du-rekker', alternativer: [] });
  it('kortet tegner linja når teksten finnes, ikke ellers', () => {
    const h = anbefalingKortHtml({ a: a('Bussen er ved stoppet'), i: 0, margin: { tone: 'ok', tekst: 'ok', min: 6 }, nå: NÅ });
    expect(h).toContain('<div class="anb-buss">Bussen er ved stoppet</div>');
    expect(anbefalingKortHtml({ a: a(''), i: 0, margin: { tone: 'ok', tekst: 'ok', min: 6 }, nå: NÅ })).not.toContain('anb-buss');
  });
  it('linja står etter raden og før margin-folden', () => {
    const h = anbefalingKortHtml({ a: a('Bussen er ved stoppet'), i: 0, margin: { tone: 'stram', tekst: 'Stram', min: 0 }, nå: NÅ });
    expect(h.indexOf('anb-buss')).toBeGreaterThan(h.indexOf('at-rad'));
    expect(h.indexOf('anb-buss')).toBeLessThan(h.indexOf('<details'));
  });
  it('vanlige rader tegner aldri bussteksten (omfang: bare anbefalt)', () => {
    expect(tavleRadHtml(rad({ bussTekst: 'Bussen er ved stoppet' }), NÅ, 0)).not.toContain('Bussen er ved stoppet');
  });
});

describe('auto.js: én rad, bare kortformen, ingen feed per rad', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('bussTekst settes bare på anbefalt-raden i kortformen', () => {
    expect(s).toMatch(/_reisekort && anb && anb\.rad/);
    expect(s).toMatch(/anb\.rad\.bussTekst = /);
    expect((s.match(/livePosFeed\(/g) || []).length).toBe(1);
  });
  it('ro: tilstandsbytte må holde før teksten bytter', () => {
    expect(s).toMatch(/roligVerdi\(_roBuss,/);
    expect(s).toMatch(/if \(_roBuss\.jid !== jid\) \{ for \(const k of Object\.keys\(_roBuss\)\) delete _roBuss\[k\]/);   // ny avgang nullstiller roen
  });
});
