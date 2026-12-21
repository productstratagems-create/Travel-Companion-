// Om bord-kartet i Reisekort (skive 3): fart-zoom (som Underveis) og fokusknapp (følg meg ⇄ hele resten av turen).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ombordFølg, FART_RO_MS } from '../src/kartSteg.js';
import { KART_FOKUS_OMBORD, OMBORD_FOKUS_TEKST, nesteFokus } from '../src/ui/kartFokus.js';
import { ombordKart } from '../src/ombordKart.js';

const NÅ = 1_800_000_000_000;
const inn = (o = {}) => ({ steg: 'ombord', fokus: 'steg', fartMS: 12, nå: NÅ, zoomNå: 15, duIKant: false, ...o });

describe('ombordFølg: fart-zoom bare når du sitter om bord og følger reisen', () => {
  it('første fart gir trinnet straks; samme trinn som kartet har gir ingen zoom', () => {
    expect(ombordFølg(null, inn({ fartMS: 12, zoomNå: 15 })).zoom).toBeNull();   // 12 m/s → 15, kartet er alt der
    expect(ombordFølg(null, inn({ fartMS: 12, zoomNå: 17 })).zoom).toBe(15);
  });
  it('et nytt trinn gjelder først etter FART_RO_MS (lyskryss og rykk bytter ikke)', () => {
    const a = ombordFølg(null, inn({ fartMS: 12, zoomNå: 15 })).fart;
    const b = ombordFølg(a, inn({ fartMS: 20, zoomNå: 15, nå: NÅ + 1000 }));           // 20 m/s → 14, men ny
    expect(b.zoom).toBeNull();
    const c = ombordFølg(b.fart, inn({ fartMS: 20, zoomNå: 15, nå: NÅ + 1000 + FART_RO_MS }));
    expect(c.zoom).toBe(14);
  });
  it('ukjent fart uten forhistorie er ikke gangfart: ingen zoom (tunnel); med forhistorie står trinnet', () => {
    expect(ombordFølg(null, inn({ fartMS: null })).zoom).toBeNull();
    const a = ombordFølg(null, inn({ fartMS: 12 })).fart;
    expect(ombordFølg(a, inn({ fartMS: null, zoomNå: 15 })).zoom).toBeNull();
  });
  it('prikken nær kanten: kartet følger deg selv om trinnet er det samme', () => {
    expect(ombordFølg(null, inn({ fartMS: 12, zoomNå: 15, duIKant: true })).zoom).toBe(15);
  });
  it('ikke i «nær-av», ikke i «oversikt»: ingen følging, og fartstilstanden nullstilles', () => {
    const a = ombordFølg(null, inn()).fart;
    expect(ombordFølg(a, inn({ steg: 'nær-av', zoomNå: 17 }))).toEqual({ fart: null, zoom: null });
    expect(ombordFølg(a, inn({ fokus: 'oversikt', zoomNå: 17 }))).toEqual({ fart: null, zoom: null });
  });
});

describe('fokus om bord', () => {
  it('to nivåer: følg meg (steg) og hele resten av turen (oversikt); knappen sier hva et trykk gjør', () => {
    expect(KART_FOKUS_OMBORD).toEqual(['steg', 'oversikt']);
    expect(nesteFokus('steg', KART_FOKUS_OMBORD)).toBe('oversikt'); expect(nesteFokus('oversikt', KART_FOKUS_OMBORD)).toBe('steg');
    expect(OMBORD_FOKUS_TEKST.steg).toMatch(/hele resten av turen/); expect(OMBORD_FOKUS_TEKST.oversikt).toMatch(/følg meg/);
  });
  const NÅT = Date.parse('2026-12-21T11:56:00+01:00');
  const c = (id, navn, lat, min) => ({ expectedDepartureTime: new Date(NÅT + min * 60000).toISOString(), quay: { stopPlace: { id, name: navn, latitude: lat, longitude: 10.8 } } });
  const T = { nøkkel: 'SJ:3', linje: '3', front: 'M', call: { serviceJourney: { estimatedCalls: [c('B', 'Bøler', 59.915, 2), c('G', 'Bogerud', 59.905, 4), c('S', 'Skullerud', 59.895, 6), c('M', 'Mortensrud', 59.885, 8)] } } };
  const PÅ = { lat: 59.922, lon: 10.8 };
  it('«oversikt» rammer deg + alle stoppene til avstigningen; «steg» bare deg + neste', () => {
    const o = ombordKart({ k: T, nå: NÅT, pos: PÅ, ofte: ['Mortensrud'], fokus: 'oversikt' }), s = ombordKart({ k: T, nå: NÅT, pos: PÅ, ofte: ['Mortensrud'], fokus: 'steg' });
    expect(o.ramme.pts).toHaveLength(5); expect(s.ramme.pts).toHaveLength(2);
    expect(o.nøkkel).not.toBe(s.nøkkel);   // rammen settes på nytt når du bytter fokus
  });
});

describe('koblingen i auto.js', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('fokus og fartstilstand nullstilles når turen byttes', () => {
    expect(a).toMatch(/_ombFokusTur = _n; _ombFokus = 'steg'; _ombFart = null;/);
  });
  it('kartet følger deg via ombordFølg, ikke etter at du har rørt kartet, og setView går gjennom _rammer', () => {
    expect(a).toMatch(/if \(!_aMap \|\| _aUserMoved \|\| !pos\) \{ _ombFart = null; return; \}/);
    expect(a).toMatch(/ombordFølg\(_ombFart, \{/); expect(a).toMatch(/_rammer\(\(\) => \{ _aMap\.setView\(\[pos\.lat, pos\.lon\], r\.zoom/);
  });
  it('knappen bytter ombord-fokus når kartet er om bord, ellers som før; etiketten settes tilbake', () => {
    expect(a).toMatch(/if \(_ombAktiv\) \{ _ombFokus = nesteFokus\(_ombFokus, KART_FOKUS_OMBORD\); _brukFokus\(\); return; \}/);
    expect(a).toMatch(/_ombKnappSatt = false; _tegnFokusKnapp\(\)/);
  });
});
