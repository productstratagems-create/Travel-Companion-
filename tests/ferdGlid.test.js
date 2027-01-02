// v1.218.848: kartet glir med deg i fart. Rapportert fra buss 72: «kartet må flytte seg jevnt med brukers pos i tråd med målt hastighet». Før flyttet prikken seg ca. 100 m hvert tiende sekund, og kartet sto.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';

const H = vi.hoisted(() => ({ h: {} }));
vi.mock('../src/geo.js', async orig => ({ ...(await orig()), hvorErDu: () => H.h }));
import { state } from '../src/state.js';
import { glidMål, GLID_TRASE_M, GLID_VINDU_MS } from '../src/ui/prikkGlid.js';
import { ferdMål, ferdPos, holdMidt, flyttKart, MELD_MS, STILLE_M } from '../src/ui/ferdGlid.js';
import { metresBetween } from '../src/haversine.js';

const NÅ = Date.parse('2027-01-04T13:25:00+01:00'), M = 111_320;
const P = { lat: 59.8438, lon: 10.8300 }, E = m => m / (M * Math.cos(P.lat * Math.PI / 180));
const nord = m => ({ lat: P.lat + m / M, lon: P.lon });
// Rett nord i 100 m, så skarp sving mot øst.
const SVING = [[P.lat, P.lon], [P.lat + 100 / M, P.lon], [P.lat + 100 / M, P.lon + E(300)]];
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); state.posTrail = []; });
afterEach(() => vi.useRealTimers());

describe('glidMål langs traseen', () => {
  const g = o => glidMål({ fiks: { ...nord(90), at: NÅ - 3000 }, fartMS: 10, kursGrader: 0, nå: NÅ, trase: SVING, ...o });
  it('følger svingen i stedet for å fortsette rett fram', () => {
    const p = g(), rett = g({ trase: null });
    expect(metresBetween(p, { lat: P.lat + 100 / M, lon: P.lon + E(20) })).toBeLessThan(1);
    expect(metresBetween(rett, nord(120))).toBeLessThan(1);
  });
  it('trenger ikke kursen når traseen er kjent', () => { expect(g({ kursGrader: null })).not.toBeNull(); expect(g({ kursGrader: null, trase: null })).toBeNull(); });
  it('lenger unna enn GLID_TRASE_M: du er ikke på den, rett fram som før', () => {
    const fiks = { lat: P.lat, lon: P.lon - E(GLID_TRASE_M + 20), at: NÅ - 2000 };
    expect(glidMål({ fiks, fartMS: 10, kursGrader: 0, nå: NÅ, trase: SVING }).lon).toBeCloseTo(fiks.lon, 9);
  });
  it('ny fiks og ny trasé måles på nytt', () => {
    g(); expect(metresBetween(g({ fiks: { ...nord(10), at: NÅ - 1000 } }), nord(20))).toBeLessThan(1);
    const ned = SVING.slice().reverse(); g({ fiks: { ...nord(90), at: NÅ - 1000 } }); expect(metresBetween(g({ fiks: { ...nord(90), at: NÅ - 1000 }, trase: ned }), nord(80))).toBeLessThan(1);
  });
});

describe('ferdMål: hvor du er nå', () => {
  const sett = o => { H.h = { ll: nord(-70), gps: nord(0), valgt: null, alderMs: 1000, fartMS: 10, ...o }; };
  it('bruker målingen, ikke ro-punktet som henger 70 m etter', () => {
    sett(); expect(metresBetween(ferdPos(), nord(0))).toBeLessThan(0.01);
    expect(metresBetween(ferdMål(() => SVING)(), nord(10))).toBeLessThan(1);
  });
  it('et sted du har valgt selv glir ikke', () => { sett({ valgt: P, ll: P }); expect(ferdMål(() => SVING)()).toBeNull(); expect(ferdPos()).toBe(P); });
  it('på holdeplassen: støy innenfor STILLE_M flytter ingenting, en ekte flytting gjør', () => {
    sett(); ferdMål(() => SVING)();
    sett({ fartMS: 0, gps: nord(10 + STILLE_M - 3) }); expect(ferdMål()()).toBeNull();
    sett({ fartMS: 0, gps: nord(10 + STILLE_M + 3) }); expect(metresBetween(ferdMål()(), nord(25))).toBeLessThan(0.01);
    sett({ fartMS: 0, gps: nord(30) }); expect(ferdMål()()).toBeNull();   // det nye stedet er nå der du står
  });
  it('tunnel: uten fart og med gammel måling står prikken', () => { sett({ fartMS: null, gps: nord(900), alderMs: GLID_VINDU_MS + 1 }); expect(ferdMål()()).toBeNull(); });
  it('uten posisjon eller alder: ingenting', () => { sett({ gps: null, ll: null }); expect(ferdMål()()).toBeNull(); sett({ alderMs: null }); expect(ferdMål()()).toBeNull(); });
});

describe('holdMidt', () => {
  const lag = (q, o = {}) => { const k = { _loaded: true, getSize: () => ({ x: 390, y: 772 }), latLngToContainerPoint: () => q, _rawPanBy: vi.fn(), panBy: vi.fn(), fire: vi.fn(), ...o }; return k; };
  it('midt i den synlige delen over kortet', () => { const k = lag({ x: 200, y: 200.4 }); holdMidt(k, P, 394, NÅ); expect(k._rawPanBy).toHaveBeenCalledWith({ x: 5, y: 11 }); });
  it('et nytt kart uten utsnitt røres ikke', () => { const k = lag({ x: 0, y: 0 }, { _loaded: false }); holdMidt(k, P, 0, NÅ); expect(k._rawPanBy).not.toHaveBeenCalled(); expect(k.panBy).not.toHaveBeenCalled(); });
  it('står alt riktig: ingenting skjer', () => { const k = lag({ x: 195, y: 189 }); holdMidt(k, P, 394, NÅ); expect(k.fire).not.toHaveBeenCalled(); });
  it('lytterne (fliser, merkelapper) varsles høyst hvert MELD_MS', () => {
    const k = lag({ x: 0, y: 0 }), slutt = () => k.fire.mock.calls.filter(c => c[0] === 'moveend').length;
    flyttKart(k, 1, 0, NÅ); flyttKart(k, 1, 0, NÅ + MELD_MS - 1); expect(slutt()).toBe(1); flyttKart(k, 1, 0, NÅ + MELD_MS); expect(slutt()).toBe(2);
    expect(k.fire.mock.calls.filter(c => c[0] === 'move')).toHaveLength(3);
  });
  it('mer enn en skjerm unna: kartets egen flytting', () => { const k = lag({ x: 0, y: 0 }); flyttKart(k, 400, 0, NÅ); flyttKart(k, 0, -800, NÅ); expect(k.panBy).toHaveBeenCalledTimes(2); expect(k._rawPanBy).not.toHaveBeenCalled(); });
});

describe('kildebinding: alle kartene bruker samme glid', () => {
  const les = f => readFileSync('src/views/' + f, 'utf8'), a = les('auto.js'), t = les('track.js'), s = les('selected.js');
  it('om bord: sporet til turen, og et nytt kart rammes inn før det følger', () => {
    expect(a).toContain('userDot(_aLayer, ferdPos(), { påTrykk: () => _åpneStedPanel(), glid: ferdMål(() => _turNr && journeyShapeCached(_turNr))');
    expect(a).toMatch(/function _følgerOmbord\(kart\) \{[^\n]*!_aUserMoved && !!_ombFart && !!_aMap && !!_aMap\._loaded; \}/);
    expect(a).toContain('if (pts2.length && !_følgerOmbord(_ombKart)) _rammer(');
  });
  it('løkka går bare i fart i Underveis og Gangruta, og stopper med kartet', () => {
    expect(t).toContain('if (h.iFart) _tGlidStart(h.gps); else _tGlidStopp();'); expect(t).toMatch(/_tGlidStopp\(\);\n {2}if \(_tMap\) \{ _tMap\.remove\(\)/);
    expect(s).toContain('if (h.iFart) _gangGlidStart(); else _gangGlidStopp();'); expect(s).toContain('_gangGlidStopp(); _gangFotoLukk();');
  });
  it('Underveis: brukeren eier kartet, og kortet dekker ikke deg', () => {
    expect(t).toContain("if (_tFølger && !_tUserMoved && _tKartFokus === 'steg') { _tProg = true; try { holdMidt(_tMap, p, reisekortBunn()); }");
    expect(t).toContain('{ animate: false }); holdMidt(_tMap, du, reisekortBunn()); }');
  });
});
