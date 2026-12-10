/* OPERATIV BRUKERKONTEKST v1: observasjon → forvalter → konsument. KONSTRUERTE, seedede spor (ikke ekte GPS). */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
vi.mock('../src/storage.js', () => { let store = {}; return { storage: { get: k => store[k] ?? null, set: (k, v) => { store[k] = v; }, remove: k => { delete store[k]; }, _reset: () => { store = {}; } } }; });
import * as K from '../src/kontekst.js';
import { stoppRelasjon, STOPP_VED_M } from '../src/userContext.js';
import { pushObs, OBS_VINDU_MS, OBS_MAKS } from '../src/trail.js';
import { posState } from '../src/position.js';
import { stopWay, stopBand, rankStops, pickStop } from '../src/views/auto.js';
import { støyspor, meterTilLon } from './fixtures/posisjon/bevegelse.js';
import { LAT } from './fixtures/posisjon/baseline.js';

const U = { byId: new Map(), byName: new Map() };
const stoppE = m => ({ id: 'S', lat: LAT, lon: meterTilLon(m) });
let siste = null, fart = null;
const mat = fikser => { for (const f of fikser) { siste = f; K.mat(f); } return siste; };
beforeEach(() => {
  K._tilbakestill(); siste = null; fart = null;
  K.settLeser(nå => ({ posTilstand: siste ? posState({ asked: true, homeLL: { lat: siste.lat, lon: siste.lon }, posAt: siste.at, acc: siste.acc, now: nå }) : null, fartMS: fart }));
});
const gå = (retn, start, n = 40, seed = 3) => støyspor({ x: t => start + retn * 1.4 * t, sigma: 4, n, seed });
const nå = () => siste.at + 500;

it('én verdi: geo.AT_STOP_M = userContext.STOPP_VED_M', () => { expect(fs.readFileSync('src/geo.js', 'utf8')).toContain('AT_STOP_M = ' + STOPP_VED_M + ';'); });

it.each(['auto', 'board', 'track', 'selected'])('%s.js har ingen dupliserte importnavn (vitest slipper dem gjennom, vite build gjør ikke)', f => {
  const src = fs.readFileSync('src/views/' + f + '.js', 'utf8');
  const navn = [];
  for (const m of src.matchAll(/^import\s+([^;]+?)\s+from\s+'[^']+';/gm)) {
    const k = m[1].replace(/^\*\s+as\s+(\w+)$/, '{ $1 }').replace(/^(\w+),\s*/, '');
    for (const n of k.replace(/[{}]/g, '').split(',').map(x => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)) navn.push(n);
  }
  expect(navn.filter((n, i) => navn.indexOf(n) !== i)).toEqual([]);
});

describe('observasjonsspor', () => {
  it('tidsavgrenset og begrenset; kaster ugyldige; tåler uregelmessig takt', () => {
    let s = []; const T = 1e12;
    for (let i = 0; i < 200; i++) s = pushObs(s, { lat: 60, lon: 10, at: T + i * 100, acc: 5 });
    expect(s.length).toBeLessThanOrEqual(OBS_MAKS);
    s = pushObs([{ lat: 60, lon: 10, at: T, acc: 5 }], { lat: 60, lon: 10, at: T + OBS_VINDU_MS + 1, acc: 5 });
    expect(s).toHaveLength(1);
    expect(pushObs(s, { lat: NaN, lon: 10, at: T + 9e4 })).toBe(s);
  });
});

describe('kjeden fra fiks til kontekst', () => {
  it('1 står stille: stationary, ved stopp, retning «staar»', () => {
    mat(støyspor({ x: () => 0, sigma: 5, n: 60, seed: 1 }));
    const c = K.hent(nå());
    expect(c.movement.state).toBe('stationary');
    expect(K.retningTil(stoppE(60), nå())).toBe('staar');
    expect(stoppRelasjon({ stopp: stoppE(30), pos: c.position, spor: K._spor(), movement: c.movement }).state).toBe('ved');
  });
  it('2 går mot stopp: nærmer → mot', () => {
    mat(gå(1, 0));
    expect(K.hent(nå()).movement.state).toBe('moving');
    expect(K.retningTil(stoppE(500), nå())).toBe('mot');
  });
  it('3 går fra stopp: forlater → fra', () => {
    mat(gå(1, 0));
    expect(K.retningTil({ id: 'B', lat: LAT, lon: meterTilLon(-400) }, nå())).toBe('fra');
  });
  it('4 går langs en linje: samme signal brukes av tavla (stopWay)', () => {
    mat(gå(1, 0));
    expect(stopWay({ id: 'S', lat: LAT, lon: meterTilLon(500) }, [])).toBe('mot');
    expect(stopWay({ id: 'B', lat: LAT, lon: meterTilLon(-400) }, [])).toBe('fra');
  });
  it('5 ombord: «vet-ikke» (ikke gående på jakt etter nærmeste stopp), iKjøretøy', () => {
    mat(støyspor({ x: t => 10 * t, sigma: 4, n: 40, seed: 2 }));
    K.meld({ ombord: { kind: 'ombord' } });
    expect(K.hent(nå() + 1000).transit.state).toBe('onboard');
    expect(K.retningTil(stoppE(900), nå() + 1000)).toBe('vet-ikke');
    expect(K.iKjøretøy(nå() + 1000)).toBe(true);
  });
  it('6 stillestående kjøretøy: ikke moving, aldri «walking»', () => {
    mat(støyspor({ x: () => 0, sigma: 5, n: 60, seed: 4 }));
    const c = K.hent(nå());
    expect(c.movement.state).toBe('stationary');
    expect(c.movement.mode).not.toBe('walking');
  });
  it('7 GPS hopper: bekreftet hopp nullstiller; ett enkelt hopp gir ikke «mot»/«fra» på rot', () => {
    mat(støyspor({ x: () => 0, sigma: 3, n: 30, seed: 5, hopp: [{ i: 15, m: 600 }] }));
    expect(K.retningTil(stoppE(300), nå())).not.toBe('mot');
    K.nullstill();
    expect(K._spor()).toEqual([]);
  });
  it('8–9 GPS borte / gamle data: kontekst utløper → null (konsument beholder dagens logikk)', () => {
    mat(gå(1, 0));
    const lenge = siste.at + 61_000;
    expect(K.gyldig(lenge)).toBe(false);
    expect(K.retningTil(stoppE(500), lenge)).toBeNull();
    expect(K.hent(lenge).movement.state).toBe('unknown');
    expect(stopWay({ id: 'S', lat: LAT, lon: meterTilLon(500) }, [])).toBeDefined();
  });
  it('ingen data i det hele tatt: null og unknown, ingen unntak', () => {
    expect(K.retningTil(stoppE(10))).toBeNull();
    expect(K.hent().position.available).toBe(false);
  });
});

describe('ro og prioritet', () => {
  it('12 abonnenter varsles bare når en dimensjon skifter, ikke per fiks', () => {
    const fn = vi.fn(); K.abonner(fn);
    mat(støyspor({ x: () => 0, sigma: 3, n: 60, seed: 6 }));
    const n1 = fn.mock.calls.length;
    mat(støyspor({ x: () => 0, sigma: 3, n: 30, seed: 7, start: 100 }).map(f => ({ ...f, at: f.at + 61_000 })));
    expect(n1).toBeGreaterThan(0);
    expect(n1).toBeLessThan(6);
  });
  it('en feilende abonnent stopper ikke de andre', () => {
    const ok = vi.fn(); K.abonner(() => { throw new Error('x'); }); K.abonner(ok);
    mat(støyspor({ x: () => 0, sigma: 3, n: 20, seed: 8 }));
    expect(ok).toHaveBeenCalled();
  });
  it('beregning høyst hvert BEREGN_MS (tett fikstakt gir ikke omregning per fiks)', () => {
    const fn = vi.fn(); K.abonner(fn);
    mat(støyspor({ x: () => 0, sigma: 3, n: 80, takt: 0.1, seed: 9 }));
    expect(fn.mock.calls.length).toBeLessThanOrEqual(2);
    expect(K._beregninger()).toBeLessThanOrEqual(9);   // 8 s fikser ≈ 1 beregning per sekund, ikke 80
  });
  it('10 Rute: eksplisitt startpunkt vinner over kontekstposisjon (source)', () => {
    const geo = fs.readFileSync('src/geo.js', 'utf8');
    expect(geo).toMatch(/start: \{ enumerable: true, get: \(\) => valgt \|\| kontekst\.posisjon\(\) \|\| gps/);
  });
  it('11 aktiv reise: kontekst utløp rører ingen reisetilstand (modulen eier ingen)', () => {
    const src = fs.readFileSync('src/kontekst.js', 'utf8');
    expect(src.match(/^import .*$/gm).join('\n')).not.toMatch(/state\.js|geo\.js|journey|views/);
  });
});

describe('tre konsumenter, én tolkning', () => {
  it('tavla (stopWay), Reise (via rankStops) og Rute (hvorErDu().start) leser samme kontekst', () => {
    mat(gå(1, 0));
    const a = { id: 'A', name: 'A', distM: 300, lat: LAT, lon: meterTilLon(500) }, b = { id: 'B', name: 'B', distM: 300, lat: LAT, lon: meterTilLon(-400) };
    expect(stopWay(a, [])).toBe(K.retningTil(a, nå()));
    expect(stopBand(a, U, [])).toBeLessThan(stopBand(b, U, []));
    expect(rankStops([b, a], U, [], () => 0)[0].id).toBe('A');
    expect(K.posisjon(nå())).toEqual({ lat: siste.lat, lon: siste.lon });
  });
  it('pinned og band 0 er urørt av konteksten', () => {
    mat(gå(1, 0));
    const naer = { id: 'N', distM: 50, lat: LAT, lon: meterTilLon(-400) };
    expect(stopBand(naer, U, [])).toBe(0);
    expect(pickStop([{ id: 'X' }], { id: 'P' }, true, () => 0).stop.id).toBe('P');
  });
  it('ingen konsument har egen bevegelsesklassifisering', () => {
    for (const f of ['src/views/auto.js', 'src/views/board.js', 'src/views/reise/inngang.js']) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/inferBevegelse|inferFerdsel/);
  });
});
