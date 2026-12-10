// Delt «hvor er du i trafikken»-tilstand: beregn/tikk/abonner, uavhengig av hvilken visning som er åpen.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapIcons.js', () => ({ makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(), mapHalo: vi.fn(), sideVehicleSvg: () => '', SIDE_VEHICLE_MAX_PX: 30 }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import * as T from '../src/ombordTilstand.js';

const svar = (kind = 'vet-ikke', nøkkel = null, ved = null) => ({ dom: { kind, grunn: 'x', kandidater: [] }, lås: nøkkel ? { nøkkel, linje: '3', front: 'Vestli', kilde: 'sikker', k: {} } : null, påLinja: ved ? { ved: { id: ved }, base: { id: ved } } : null });
let teller;
beforeEach(() => { T._tilbakestill(); teller = 0; });

describe('beregn og tikk', () => {
  it('uten registrert beregner: null, ingen unntak; med beregner: beregn kjører ALLTID og hent gir siste svar', () => {
    expect(T.beregn(1000)).toBeNull(); expect(T.tikk(1000)).toBeNull(); expect(T.hent()).toBeNull();
    T.registrerBeregner(nå => ({ ...svar(), nå, n: ++teller })); expect(T.beregn(1000).n).toBe(1); expect(T.beregn(1000).n).toBe(2); expect(T.hent().n).toBe(2);
  });
  it('tikk regner høyst hvert TIKK_MS, og ikke dobbelt når noen nettopp har beregnet (Auto-reise-skjermen åpen)', () => {
    T.registrerBeregner(nå => ({ ...svar(), nå, n: ++teller })); expect(T.TIKK_MS).toBe(3000);
    T.tikk(10_000); T.tikk(10_500); T.tikk(12_999); expect(teller).toBe(1); T.tikk(13_000); expect(teller).toBe(2);
    T.beregn(20_000); T.tikk(21_000); T.tikk(22_999); expect(teller).toBe(3); T.tikk(23_000); expect(teller).toBe(4);   // en beregning fra en visning nullstiller klokken
  });
  it('en feil i beregneren stopper ikke tikken (gir siste kjente)', () => {
    let feil = false; T.registrerBeregner(nå => { if (feil) throw new Error('x'); return { ...svar(), nå, n: ++teller }; }); T.tikk(1000); feil = true;
    expect(() => T.tikk(10_000)).not.toThrow(); expect(T.tikk(10_000).n).toBe(1);
  });
});

describe('abonner: varsler bare når dommen, låsen eller stoppet endres', () => {
  it('ikke per tikk; ja ved ny dom, lås eller ved-stopp; feilende abonnent stopper ikke de andre; avmelding virker', () => {
    let neste = svar(); T.registrerBeregner(() => neste); const fn = vi.fn(), bad = () => { throw new Error('x'); }, ok = vi.fn(); T.abonner(fn); T.abonner(bad); T.abonner(ok);
    T.beregn(1000); const n0 = fn.mock.calls.length; T.beregn(2000); T.beregn(3000); expect(fn).toHaveBeenCalledTimes(n0);   // samme svar: ingen varsling
    neste = svar('ombord', 'SJ:1', 'S:A'); T.beregn(4000); expect(fn).toHaveBeenCalledTimes(n0 + 1); T.beregn(5000); expect(fn).toHaveBeenCalledTimes(n0 + 1);
    neste = svar('ombord', 'SJ:1', 'S:B'); T.beregn(6000); expect(fn).toHaveBeenCalledTimes(n0 + 2); neste = svar('ombord', 'SJ:2', 'S:B'); T.beregn(7000); expect(fn).toHaveBeenCalledTimes(n0 + 3); expect(ok).toHaveBeenCalledTimes(fn.mock.calls.length);
    const av = T.abonner(fn); av(); neste = svar('vet-ikke'); T.beregn(8000); expect(ok.mock.calls.length).toBeGreaterThan(fn.mock.calls.length - 1);
  });
  it('signatur: dom, låst tur, kilde og stopp skiller svarene; tidsstempel gjør ikke', () => {
    expect(T.signatur(svar())).toBe(T.signatur({ ...svar(), nå: 999 })); expect(T.signatur(svar('ombord'))).not.toBe(T.signatur(svar())); expect(T.signatur(svar('ombord', 'SJ:1'))).not.toBe(T.signatur(svar('ombord', 'SJ:2')));
    expect(T.signatur(svar('ombord', 'SJ:1', 'A'))).not.toBe(T.signatur(svar('ombord', 'SJ:1', 'B'))); expect(T.signatur(null)).toBe('');
    const pl = påLinja => ({ ...svar('ombord', 'SJ:1'), påLinja }); expect(T.signatur(pl({ ved: { id: 'A' } }))).not.toBe(T.signatur(pl({ ved: { id: 'B' } }))); expect(T.signatur(pl({ neste: { id: 'A' } }))).not.toBe(T.signatur(pl({ neste: { id: 'B' } }))); expect(T.signatur(pl({ base: { id: 'A' } }))).not.toBe(T.signatur(pl({ base: { id: 'B' } })));
  });
});

describe('uavhengig av visning', () => {
  it('auto.js registrerer beregneren ved innlasting: sentral tikk gir en dom uten at Auto-reise-skjermen tegnes (ingen GPS → vet-ikke)', async () => {
    await import('../src/views/auto.js'); const s = T.tikk(Date.now()); expect(s).toBeTruthy(); expect(s.dom.kind).toBe('vet-ikke'); expect(s.lås).toBeNull(); expect(T.hent()).toBe(s);
  });
  it('scheduler driver tikken for alle visninger (ikke bare «auto»), bare med posisjon og synlig side', () => {
    const k = fs.readFileSync('src/scheduler.js', 'utf8'); expect(k).toMatch(/import \{ tikk as tikkOmbord \} from '\.\/ombordTilstand\.js'/); expect(k).toMatch(/if \(hvorErDu\(\)\.gps && !\(typeof document !== 'undefined' && document\.hidden\)\) \{ try \{ tikkOmbord\(Date\.now\(\)\)/);
    expect(k.indexOf('tikkOmbord(')).toBeLessThan(k.indexOf('switch (state.view)'));   // utenfor view-switchen
  });
  it('arkitektur: modulen importerer ingen visning, state eller geo (Reise/Tavle leser den uten å importere auto.js)', () => {
    const k = fs.readFileSync('src/ombordTilstand.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); expect(k).not.toMatch(/^import /m);
  });
});
