import { describe, it, expect } from 'vitest';
import { retningGrader, kompassOrd, stoppFakta } from '../src/stoppFakta.js';
import { hvorErDu } from '../src/geo.js';
import { state } from '../src/state.js';

const A = { lat: 59.9, lon: 10.75 };
describe('stoppFakta (steg 4)', () => {
  it('retning: nord, øst, sør, vest', () => {
    expect(Math.round(retningGrader(A, { lat: 59.91, lon: 10.75 }))).toBe(0);
    expect(Math.round(retningGrader(A, { lat: 59.9, lon: 10.76 }))).toBe(90);
    expect(Math.round(retningGrader(A, { lat: 59.89, lon: 10.75 }))).toBe(180);
    expect(Math.round(retningGrader(A, { lat: 59.9, lon: 10.74 }))).toBe(270);
  });
  it('kompassord, åtte retninger, og null uten grad', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315, 359].map(kompassOrd)).toEqual(['nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest', 'nord']);
    expect(kompassOrd(null)).toBeNull();
  });
  it('stoppFakta: avstand, navn, retning; null uten posisjon/stopp', () => {
    const f = stoppFakta(A, { id: 'NSR:1', name: 'Torget', lat: 59.9, lon: 10.7589 });
    expect(f.navn).toBe('Torget'); expect(f.retning).toBe('øst'); expect(f.distM).toBeGreaterThan(450); expect(f.distM).toBeLessThan(550);
    expect(stoppFakta(null, { lat: 1, lon: 1 })).toBeNull(); expect(stoppFakta(A, null)).toBeNull(); expect(stoppFakta(A, { name: 'x' })).toBeNull();
  });
  it('hvorErDu().stopp leser valgt sted foran GPS, og ombord er null uten tur', () => {
    const lagre = { h: state.homeLL, w: state.walkFromLL, n: state.nearestStation };
    state.homeLL = A; state.walkFromLL = null; state.nearestStation = { id: 'S', name: 'Nord', lat: 59.91, lon: 10.75 };
    expect(hvorErDu().stopp.retning).toBe('nord'); expect(hvorErDu().ombord).toBeNull();
    state.walkFromLL = { lat: 59.91, lon: 10.74 }; state.nearestStation = { id: 'S', name: 'Øst', lat: 59.91, lon: 10.75 };
    expect(hvorErDu().stopp.retning).toBe('øst');
    state.homeLL = lagre.h; state.walkFromLL = lagre.w; state.nearestStation = lagre.n;
  });
});

import { _headingDeg } from '../src/ui/path.js';
import { readFileSync } from 'node:fs';
describe('én definisjon av retning og avstand (v1.218.437)', () => {
  it('_headingDeg (kartet) og retningGrader er samme tall for samme punkter', () => {
    const par = [[59.9, 10.75, 59.91, 10.75], [59.9, 10.75, 59.9, 10.76], [59.9, 10.75, 59.89, 10.74], [60.39, 5.32, 59.91, 10.75]];
    for (const [a, b, c, d] of par) expect(_headingDeg(a, b, c, d)).toBe(retningGrader({ lat: a, lon: b }, { lat: c, lon: d }));
    expect(_headingDeg(59.9, 10.75, 59.9, 10.75)).toBeNull();
  });
  it('hvorErDu().til(stopp) er samme regning som stopp, og null uten posisjon', () => {
    const lagre = { h: state.homeLL, w: state.walkFromLL, n: state.nearestStation };
    const s = { id: 'S', name: 'Nord', lat: 59.91, lon: 10.75 };
    state.homeLL = A; state.walkFromLL = null; state.nearestStation = s;
    expect(hvorErDu().til(s)).toEqual(hvorErDu().stopp);
    state.homeLL = null; expect(hvorErDu().til(s)).toBeNull();
    state.homeLL = lagre.h; state.walkFromLL = lagre.w; state.nearestStation = lagre.n;
  });
  it('Detaljer regner verken retning eller avstand selv', () => {
    const k = readFileSync('src/views/selected.js', 'utf8');
    expect(k).not.toMatch(/_headingDeg\(/); expect(k).toMatch(/hvorErDu\(\)\.til\(/);
  });
});

import { retningTekst } from '../src/stoppFakta.js';
describe('retningTekst (v1.218.439)', () => {
  const f = (distM, retning = 'nordøst') => ({ distM, retning });
  it('«mot nordøst» når den hjelper', () => expect(retningTekst(f(300))).toBe('mot nordøst'));
  it('tom når du står ved stoppet, er i fart, er om bord eller retning mangler', () => {
    expect(retningTekst(f(30))).toBe(''); expect(retningTekst(f(300), { fart: true })).toBe(''); expect(retningTekst(f(300), { ombord: true })).toBe('');
    expect(retningTekst(f(300, null))).toBe(''); expect(retningTekst(null)).toBe('');
  });
  it('Auto-stopphodet bruker den', () => { expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/hvorErDu\(\)\.til\(stop\)[\s\S]{0,160}retningTekst\(_f,/); });
});

describe('stopphodet viser retningen (v1.218.439)', () => {
  it('«7 min å gå · mot øst», og ingenting om bord eller i fart', async () => {
    const { stopHeadHtml } = await import('../src/views/auto.js');
    const lagre = { h: state.homeLL, w: state.walkFromLL };
    state.homeLL = A; state.walkFromLL = null;
    const stopp = { id: 'S', name: 'Torget', lat: 59.9, lon: 10.7589, distM: 500 };
    const h = stopHeadHtml(stopp, 1, false, { walkMins: 7 });
    expect(h.replace(/<[^>]+>/g, ' ')).toMatch(/7 min å gå\s*·\s*mot øst/);
    expect(stopHeadHtml(stopp, 1, false, { walkMins: 7, iFart: true })).not.toContain('mot øst');
    expect(stopHeadHtml(stopp, 1, false, { walkMins: 7, ombordAt: Date.now() + 60000 })).not.toContain('mot øst');
    state.homeLL = lagre.h; state.walkFromLL = lagre.w;
  });
});

describe('pil mot stoppet (v1.218.691)', () => {
  it('retningPilHtml: grader → rotasjon (normalisert), ingen grader → ingen pil', async () => {
    const { retningPilHtml } = await import('../src/ui/retningPil.js');
    for (const [g, ut] of [[0, 0], [45, 45], [90, 90], [180, 180], [270, 270], [359.6, 0], [-90, 270], [720, 0]]) expect(retningPilHtml(g)).toContain('rotate(' + ut + 'deg)');
    expect(retningPilHtml(null)).toBe(''); expect(retningPilHtml(NaN)).toBe(''); expect(retningPilHtml(undefined)).toBe(''); expect(retningPilHtml(10)).toContain('aria-hidden="true"');
  });
  it('stopphodet: pila står foran faktalinja med samme grader som teksten, og bare når teksten står', async () => {
    const { stopHeadHtml } = await import('../src/views/auto.js');
    const lagre = { h: state.homeLL, w: state.walkFromLL };
    state.homeLL = A; state.walkFromLL = null;
    const stopp = { id: 'S', name: 'Torget', lat: 59.9, lon: 10.7589, distM: 500 };
    const h = stopHeadHtml(stopp, 1, false, { walkMins: 7 });
    expect(h).toContain('class="auto-pil"'); expect(h.indexOf('auto-pil')).toBeLessThan(h.indexOf('7 min å gå')); expect(h).toMatch(/data-grader="(8\d|9\d)"/);   // øst ≈ 90°
    expect(stopHeadHtml(stopp, 1, false, { walkMins: 7, iFart: true })).not.toContain('auto-pil');
    expect(stopHeadHtml(stopp, 1, false, { walkMins: 7, ombordAt: Date.now() + 60000 })).not.toContain('auto-pil');
    state.homeLL = lagre.h; state.walkFromLL = lagre.w;
  });
});
