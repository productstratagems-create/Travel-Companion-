// Overgangsgrener (skive 2): hvordan overgangene ved neste stopp forgreiner seg i ulike retninger — tegnet fra de samme radene som lista under kartet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { grenerFra, grenLapp, GREN_M, GREN_VINKEL, GREN_AVVIK_M } from '../src/overgangsGrener.js';
import { haver } from '../src/geo.js';

const HUB = { lat: 59.9, lon: 10.8 };
const ØST = Array.from({ length: 61 }, (_, i) => [59.9, 10.79 + i * 0.001]);          // går østover, passerer huben ved indeks 10
const ØST2 = Array.from({ length: 61 }, (_, i) => [59.9003, 10.79 + i * 0.001]);      // samme retning, 33 m nord
const NORD = Array.from({ length: 61 }, (_, i) => [59.89 + i * 0.001, 10.8]);         // går nordover, passerer huben ved indeks 10
const LANGT = Array.from({ length: 61 }, (_, i) => [59.92, 10.79 + i * 0.001]);       // 2,2 km nord for huben
const NESTENSLUTT = [...Array.from({ length: 11 }, (_, i) => [59.9, 10.79 + i * 0.001]), [59.9, 10.8002]];   // ender 14 m etter stoppet
const SLUTT = Array.from({ length: 11 }, (_, i) => [59.9, 10.79 + i * 0.001]);        // linja ender i huben
const rad = (id, linje, dest, mins, rcls = 'r-ok', farge = 'ff0000') => ({ c: { journeyId: id, depTs: 1, dest, ln: { publicCode: linje, presentation: { colour: farge } } }, mins, rcls, relevant: false });
const sporAv = (m) => (jid) => (jid in m ? m[jid] : undefined);

describe('grenerFra', () => {
  it('to grener i samme retning slås sammen til én; en i annen retning står for seg', () => {
    const g = grenerFra({ stopp: HUB, rader: [rad('a', '72', 'Ø', 6), rad('b', '74', 'Ø', 9), rad('c', '20', 'N', 4)], spor: sporAv({ a: ØST, b: ØST2, c: NORD }) });
    expect(g).toHaveLength(2);
    const øst = g.find(x => x.retning === 'øst'), nord = g.find(x => x.retning === 'nord');
    expect(øst.medlemmer.map(m => m.linje)).toEqual(['72', '74']); expect(nord.medlemmer.map(m => m.linje)).toEqual(['20']);
  });
  it('grenen starter ved stoppet og går høyst GREN_M framover (retningen toget kjører), ikke hele linja', () => {
    const [g] = grenerFra({ stopp: HUB, rader: [rad('a', '72', 'Ø', 6)], spor: sporAv({ a: ØST }) });
    expect(haver(g.pts[0][0], g.pts[0][1], HUB.lat, HUB.lon)).toBeLessThan(5);
    const slutt = g.pts[g.pts.length - 1], d = haver(HUB.lat, HUB.lon, slutt[0], slutt[1]);
    expect(GREN_M).toBe(600); expect(d).toBeGreaterThan(540); expect(d).toBeLessThanOrEqual(GREN_M + 5);
    expect(Math.min(...g.pts.map(p => p[1]))).toBeGreaterThanOrEqual(10.8 - 1e-6);   // ingenting bak stoppet
  });
  it('linje som ikke passerer stoppet (> GREN_AVVIK_M), uten spor eller som ender i stoppet: ingen gren, ingen feil', () => {
    const g = grenerFra({ stopp: HUB, rader: [rad('l', '1', 'x', 3), rad('u', '2', 'x', 3), rad('s', '3', 'x', 3), rad('c', '20', 'N', 4)], spor: sporAv({ l: LANGT, s: SLUTT, c: NORD }) });   // 'u' har ingen spor (undefined)
    expect(g.map(x => x.retning)).toEqual(['nord']); expect(GREN_AVVIK_M).toBe(150);
  });
  it('linje som ender like etter stoppet (under 30 m igjen) er ingen gren å vise', () => {
    expect(grenerFra({ stopp: HUB, rader: [rad('n', '5', 'x', 3)], spor: sporAv({ n: NESTENSLUTT }) })).toEqual([]);
  });
  it('tomme rader, manglende stopp eller tom spor-funksjon gir tomt resultat', () => {
    expect(grenerFra({ stopp: HUB, rader: [], spor: sporAv({}) })).toEqual([]);
    expect(grenerFra({ stopp: null, rader: [rad('a', '72', 'Ø', 6)], spor: sporAv({ a: ØST }) })).toEqual([]);
    expect(grenerFra({ stopp: HUB, rader: null, spor: null })).toEqual([]);
  });
  it('retninger 20° fra hverandre slås sammen over 0°/360°; 40° gjør det ikke', () => {
    const vinkel = gr => Array.from({ length: 31 }, (_, i) => { const r = (gr * Math.PI) / 180, m = (i - 10) * 30; return [HUB.lat + (m * Math.cos(r)) / 111_320, HUB.lon + (m * Math.sin(r)) / (111_320 * Math.cos(HUB.lat * Math.PI / 180))]; });
    const to = (a, b) => grenerFra({ stopp: HUB, rader: [rad('a', '1', 'x', 3), rad('b', '2', 'x', 4)], spor: sporAv({ a: vinkel(a), b: vinkel(b) }) });
    expect(to(350, 10)).toHaveLength(1); expect(to(350, 30)).toHaveLength(2); expect(GREN_VINKEL).toBe(25);
  });
  it('lappen: linjer, retning og tid til den første; rcls følger den første du rekker', () => {
    const [g] = grenerFra({ stopp: HUB, rader: [rad('a', '72', 'Ø', 6, 'r-ok'), rad('b', '74', 'Ø', 3, 'r-soon')], spor: sporAv({ a: ØST, b: ØST2 }) });
    expect(grenLapp(g)).toEqual({ tekst: '74 · 72 · øst · om 3 min', rcls: 'r-soon' });
  });
});

describe('koblingen', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  const blokk = a.slice(a.indexOf('if (_ombKart) {'), a.indexOf('// ── FRAME FIRST, THEN DRAW'));
  it('grenene tegnes av radene lista alt bruker (overganger()), ikke av egen filtrering', () => {
    expect(a).toMatch(/_ovGrenerNå = \{ stoppId: st\.id, rader: v\.ov\.rader \}/);
    expect(blokk).toMatch(/grenerFra\(\{ stopp: .*rader: _ovGrenerNå\.rader/);
    expect(blokk).toMatch(/_ombKart\.stopp\.find\(x => x\.id === _ovGrenerNå\.stoppId\)/);
  });
  it('sporene hentes per rad (hurtigbufret), én gang', () => {
    expect(a).toMatch(/journeyShapeCached\(r\.c\.journeyId\) === undefined\) fetchJourneyShape\(r\.c\.journeyId\)/);
  });
  it('modulen er ren: ingen views, api eller DOM', () => {
    const m = readFileSync('src/overgangsGrener.js', 'utf8');
    expect(m).not.toMatch(/from '\.\/(views|api)\//); expect(m).not.toMatch(/document\.|window\./);
  });
});
