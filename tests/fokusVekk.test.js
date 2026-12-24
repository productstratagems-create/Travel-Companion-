/** Fokusvisning, vekkelinja (v1.218.642): når anbefalingen du gikk mot blir innstilt, ikke lenger kan nås, eller skifter plattform, sier én rolig linje det — og hva som gjelder nå. */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { vekkTikk, VEKK_VARER_MS } from '../src/ui/fokusVekk.js';

const store = {};
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const F = await import('../src/fokus.js');

const NÅ = Date.parse('2026-12-01T22:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); for (const k of Object.keys(store)) delete store[k]; });
afterEach(() => vi.useRealTimers());

const rad = (id, code, min, spor = '1', o = {}) => ({ ms: NÅ + min * 60000, rekker: true, innstilt: false, d: { frontText: 'Kolsås', lines: [{ code, mode: 'bus' }] }, call: { serviceJourney: { id }, quay: spor ? { publicCode: spor } : null }, ...o });
const anb = (id, code, min, spor, o) => ({ rad: rad(id, code, min, spor, o), grunn: 'første-du-rekker' });
const OK = () => ({ finnes: true, rekker: true, innstilt: false });
const tikk = (tilst, a, status, nå = NÅ) => vekkTikk(tilst, { anb: a, status, nå });

describe('ingenting å si når alt går som planlagt', () => {
  it('første tikk og uendret anbefaling gir ingen melding', () => {
    let r = tikk(null, anb('a', '3', 8), OK);
    expect(r.melding).toBeNull();
    r = tikk(r.tilst, anb('a', '3', 7), OK, NÅ + 60000);
    expect(r.melding).toBeNull();
  });
  it('avgangen gikk (finnes ikke lenger) og neste ble anbefalt: ingen melding — det er vanlig gang', () => {
    let r = tikk(null, anb('a', '3', 1), OK);
    r = tikk(r.tilst, anb('b', '73', 9), id => ({ finnes: false, rekker: false, innstilt: false }), NÅ + 120000);
    expect(r.melding).toBeNull();
  });
  it('uten anbefaling i det hele tatt: ingen melding og ingen krasj', () => {
    expect(tikk(null, null, OK).melding).toBeNull();
    expect(vekkTikk(undefined, {}).melding).toBeNull();
  });
});

describe('innstilt', () => {
  it('sier hva som skjedde og hva som gjelder nå (ny anbefaling med klokkeslett)', () => {
    let r = tikk(null, anb('a', '3', 8), OK);
    r = tikk(r.tilst, anb('b', '73', 12), id => id === 'a' ? { finnes: true, rekker: false, innstilt: true } : OK(), NÅ + 30000);
    expect(r.melding.grunn).toBe('innstilt');
    expect(r.melding.tone).toBe('varsel');
    expect(r.melding.tekst).toMatch(/linje 3/);
    expect(r.melding.tekst).toMatch(/er innstilt/);
    expect(r.melding.tekst).toMatch(/ny anbefaling: linje 73 kl\. /);
  });
  it('uten noen annen avgang du rekker, sier den det (ikke tystnad)', () => {
    let r = tikk(null, anb('a', '3', 8), OK);
    r = tikk(r.tilst, null, id => ({ finnes: true, rekker: false, innstilt: true }), NÅ + 30000);
    expect(r.melding.tekst).toMatch(/ingen annen avgang du rekker/);
  });
});

describe('rekker ikke lenger (v1.218.677: støy, ingen melding)', () => {
  const ikkeRekker = id => id === 'a' ? { finnes: true, rekker: false, innstilt: false } : OK();
  it('at tiden går ut for en avgang er vanlig gang: kortet skifter stille, ingen melding', () => {
    let r = tikk(null, anb('a', '3', 3), OK);
    r = tikk(r.tilst, anb('b', '73', 12), ikkeRekker, NÅ + 90000);
    expect(r.melding).toBe(null);
  });
  it('også når det ikke finnes noen annen avgang (tomtilstanden bæres av kortet/tavla)', () => {
    let r = tikk(null, anb('a', '3', 3), OK);
    r = tikk(r.tilst, null, ikkeRekker, NÅ + 90000);
    expect(r.melding).toBe(null);
  });
  it('innstilt bærer fortsatt meldingen (en faktisk hendelse), også når den ikke rekkes', () => {
    let r = tikk(null, anb('a', '3', 3), OK);
    r = tikk(r.tilst, anb('b', '73', 12), id => id === 'a' ? { finnes: true, rekker: false, innstilt: true } : OK(), NÅ + 30000);
    expect(r.melding.grunn).toBe('innstilt');
  });
});

describe('plattform endret', () => {
  it('samme avgang, kjent spor før og nå, ulike: melder det', () => {
    let r = tikk(null, anb('a', '3', 8, '1'), OK);
    r = tikk(r.tilst, anb('a', '3', 7, '3'), OK, NÅ + 60000);
    expect(r.melding.grunn).toBe('plattform');
    expect(r.melding.tekst).toMatch(/plattform 1/); expect(r.melding.tekst).toMatch(/plattform 3/);
  });
  it('ukjent spor (null) er ikke en endring — ingenting oppdiktes', () => {
    let r = tikk(null, anb('a', '3', 8, '1'), OK);
    r = tikk(r.tilst, anb('a', '3', 7, null), OK, NÅ + 60000);
    expect(r.melding).toBeNull();
    r = tikk(null, anb('a', '3', 8, null), OK);
    r = tikk(r.tilst, anb('a', '3', 7, '3'), OK, NÅ + 60000);
    expect(r.melding).toBeNull();
  });
  it('samme spor: ingen melding', () => {
    let r = tikk(null, anb('a', '3', 8, '2'), OK);
    r = tikk(r.tilst, anb('a', '3', 7, '2'), OK, NÅ + 60000);
    expect(r.melding).toBeNull();
  });
  it('ulike avganger med ulike spor er ikke en plattformendring', () => {
    let r = tikk(null, anb('a', '3', 8, '1'), OK);
    r = tikk(r.tilst, anb('b', '73', 9, '4'), OK, NÅ + 60000);
    expect(r.melding).toBeNull();
  });
});

describe('rolig: varer en stund, gjentas ikke', () => {
  const innstiltSteg = () => { let r = tikk(null, anb('a', '3', 8), OK); return tikk(r.tilst, anb('b', '73', 12), id => id === 'a' ? { finnes: true, rekker: false, innstilt: true } : OK(), NÅ + 30000); };
  it('står i VEKK_VARER_MS og er så borte', () => {
    expect(VEKK_VARER_MS).toBeGreaterThanOrEqual(60_000);
    let r = innstiltSteg(); const status = id => id === 'a' ? { finnes: true, rekker: false, innstilt: true } : OK();
    r = tikk(r.tilst, anb('b', '73', 11), status, NÅ + 30000 + VEKK_VARER_MS - 1000);
    expect(r.melding).not.toBeNull();
    r = tikk(r.tilst, anb('b', '73', 10), status, NÅ + 30000 + VEKK_VARER_MS + 1000);
    expect(r.melding).toBeNull();
  });
  it('samme hendelse vises ikke igjen etter at den har utløpt', () => {
    let r = innstiltSteg(); const status = id => id === 'a' ? { finnes: true, rekker: false, innstilt: true } : OK();
    r = tikk(r.tilst, anb('b', '73', 9), status, NÅ + 30000 + VEKK_VARER_MS + 5000);
    r = tikk(r.tilst, anb('b', '73', 8), status, NÅ + 30000 + VEKK_VARER_MS + 10000);
    expect(r.melding).toBeNull();
  });
});

describe('rolig: en vedvarende tilstand gir ikke en ny melding hvert tikk', () => {
  it('innstilt og ingen annen avgang: sagt én gang, borte etter VEKK_VARER_MS, ikke tilbake neste tikk', () => {
    const status = () => ({ finnes: true, rekker: false, innstilt: true });
    let r = tikk(null, anb('a', '3', 8), OK);
    r = tikk(r.tilst, null, status, NÅ + 30000);
    expect(r.melding).not.toBeNull();
    const etter = NÅ + 30000 + VEKK_VARER_MS + 1000;
    r = tikk(r.tilst, null, status, etter);
    expect(r.melding).toBeNull();
    r = tikk(r.tilst, null, status, etter + 1000);
    expect(r.melding).toBeNull();
  });
});

describe('visningen i fokus.js', () => {
  const lastSide = () => { document.head.innerHTML = ''; document.body.innerHTML = '<div id="app-nav"></div>'; document.documentElement.removeAttribute('data-fokus'); };
  beforeEach(lastSide);
  it('settVekk tegner linja, tom melding skjuler den, innstilt er assertive', () => {
    F.initFokus(document, { lukkMeny() {} });
    const v = document.getElementById('fokus-vekk');
    expect(v).toBeTruthy(); expect(v.hidden).toBe(true);
    expect(v.getAttribute('role')).toBe('status'); expect(v.classList.contains('fokus-vekk')).toBe(true);
    F.settVekk({ grunn: 'innstilt', tone: 'varsel', tekst: 'linje 3 kl. 23:08 er innstilt' });
    expect(v.hidden).toBe(false); expect(v.textContent).toContain('er innstilt'); expect(v.getAttribute('aria-live')).toBe('assertive');
    F.settVekk({ grunn: 'plattform', tone: 'varsel', tekst: 'Plattformen er endret' });
    expect(v.getAttribute('aria-live')).toBe('polite');
    F.settVekk(null);
    expect(v.hidden).toBe(true); expect(v.textContent).toBe('');
  });
  it('slås Fokus av, forsvinner linja', () => {
    F.initFokus(document, { lukkMeny() {} });
    F.settFokus(true); F.settVekk({ grunn: 'innstilt', tone: 'varsel', tekst: 'x' });
    F.settFokus(false);
    expect(document.getElementById('fokus-vekk').hidden).toBe(true);
  });
});

describe('koblingen i Auto-tavle/Reisekort', () => {
  const src = readFileSync('src/views/auto.js', 'utf8');
  it('tikket går bare mens Fokus er på, med anbefalingen og radstatusen som regnskapet bruker, og rydder når Fokus er av', () => {
    expect(src).toMatch(/if \(fokusPå\(\)\) \{ try \{ const _vr = vekkTikk\(_fokusVekk, \{ anb, status: _radStatus, nå \}\); _fokusVekk = _vr\.tilst; settVekk\(_vr\.melding\); \} catch \{ \/\* \*\/ \} \} else if \(_fokusVekk\) \{ _fokusVekk = null; settVekk\(null\); \}/);
  });
});
