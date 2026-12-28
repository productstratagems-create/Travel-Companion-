// v1.218.742 — «Bussen nærmer seg», fase 3: teksten og at den bare står på anbefalt-kortet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bussTekst, bussKortTekst } from '../src/ui/bussTekst.js';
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
    expect(s).toMatch(/BUSSEN NÆRMER SEG[\s\S]{0,900}if \(_reisekort\) \{/);
    expect(s).toMatch(/anbRad\.bussTekst = bussTekst\(fRo\)/);
    expect((s.match(/livePosFeed\(/g) || []).length).toBe(1);   // v745: fortsatt ÉN kallsted (hjelpefunksjonen), ikke per rad
  });
  it('ro: tilstandsbytte må holde før teksten bytter', () => {
    expect(s).toMatch(/roligVerdi\(_roBuss\[jid\]/);
    expect(s).toMatch(/for \(const k of Object\.keys\(_roBuss\)\) if \(!synlige\.has\(k\)\) delete _roBuss\[k\]/);   // ro per tur; ryddes når turen ikke er synlig
  });
});

describe('flere rader (v1.218.745): kort tekst, tak og tidsgrense', () => {
  const t = (tilstand, avstandM = null) => bussKortTekst({ tilstand, avstandM });
  it('kort tekst per tilstand; ingen/skjult/ukjent er tom', () => {
    expect(t('nærmer', 1840)).toBe('Bussen 1,8 km unna'); expect(t('ved')).toBe('Bussen er ved stoppet'); expect(t('passert', 300)).toBe('Bussen har passert');
    expect(t('ingen')).toBe(''); expect(t('skjult')).toBe(''); expect(bussKortTekst(null)).toBe('');
  });
  it('tavleRad tegner .rad-buss bare når bussKort finnes', () => {
    expect(tavleRadHtml(rad({ bussKort: 'Bussen 1,8 km unna' }), NÅ, 0)).toContain('<span class="rad-buss">Bussen 1,8 km unna</span>');
    expect(tavleRadHtml(rad({ bussKort: '' }), NÅ, 0)).not.toContain('rad-buss');
  });
  it('anbefalt-kortet tegner ikke korttekst (teksten står ikke to ganger)', () => {
    const h = anbefalingKortHtml({ a: { rad: rad({ bussTekst: 'Bussen er ved stoppet', bussKort: 'Bussen er ved stoppet' }), grunn: 'første-du-rekker', alternativer: [] }, i: 0, margin: { tone: 'ok', tekst: 'ok', min: 6 }, nå: NÅ });
    expect((h.match(/Bussen er ved stoppet/g) || []).length).toBe(1);
  });
  const s = readFileSync('src/views/auto.js', 'utf8'), tr = readFileSync('src/terskler.js', 'utf8');
  it('kilde: tak på linjer og tidsgrense kommer fra terskler.js, anbefalt linje først, ingen «ingen» på vanlige rader', () => {
    expect(tr).toMatch(/export const BUSS_MAKS_LINJER = 4;/); expect(tr).toMatch(/export const BUSS_RADER_INNEN_MIN = 20;/);
    expect(s).toMatch(/linjer\.size >= BUSS_MAKS_LINJER/); expect(s).toMatch(/x\.ms - nå <= BUSS_RADER_INNEN_MIN \* 60000/);
    expect(s).toMatch(/x\.bussKort = bussKortTekst\(/);
  });
});
