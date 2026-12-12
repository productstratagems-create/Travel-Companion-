// @vitest-environment jsdom
/**
 * ÉN «MOT STOPPET» (del A, v1.218.450). Kommentaren i auto.js lovet at setningen «du går mot den» bruker «samme approach() som rangeringen». Det stemte ikke: rangeringen
 * (`stopWay`) spør konteksten først (om bord → 'vet-ikke', stillestående → 'staar'), mens setningen og «bak deg»-sorteringen kalte `approach` rått. Nå går alle via `stopWay`/`stoppRetning`.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as K from '../src/kontekst.js';
import { posState } from '../src/position.js';
import { approach } from '../src/trail.js';
import { stopWay, stoppRetning, gangRetning } from '../src/views/auto.js';
import { støyspor, meterTilLon } from './fixtures/posisjon/bevegelse.js';
import { LAT } from './fixtures/posisjon/baseline.js';

const NÅ = 1_800_000_000_000, T = NÅ + 1500;                       // T: etter kontekstens 1 s-buffer, som i appen
const STOPP = { id: 'S', name: 'Torget', lat: LAT, lon: meterTilLon(400) };
let siste = null;
const mat = fikser => fikser.forEach((f, i) => { siste = { ...f, at: NÅ - (fikser.length - 1 - i) * 1000 }; K.mat(siste); });
const gåMot = () => støyspor({ x: t => 1.4 * t, sigma: 3, n: 40, seed: 3 }).map((f, i, a) => ({ ...f, at: NÅ - (a.length - 1 - i) * 1000 }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T);   // koden eldes mot Date.now() (AGENTS: fikstur med fast dato låser klokka)
  K._tilbakestill(); siste = null;
  K.settLeser(nå => ({ posTilstand: siste ? posState({ asked: true, homeLL: { lat: siste.lat, lon: siste.lon }, posAt: siste.at, acc: siste.acc, now: nå }) : null, fartMS: null }));
});

afterEach(() => vi.useRealTimers());

describe('uten kontekst er stoppRetning identisk med approach (paritet)', () => {
  it('mot, fra og ukjent gir samme ord og samme ETA som før', () => {
    const spor = gåMot();
    const a = approach(spor, STOPP);
    expect(stoppRetning(STOPP, spor, T).kind).toBe(stopWay(STOPP, spor)); expect(stoppRetning(STOPP, spor, T).kind).toBe(a.kind);
    if (a.kind === 'mot') expect(stoppRetning(STOPP, spor, T).etaS).toBe(a.etaS);
    const bort = { ...STOPP, lon: meterTilLon(-400) };
    expect(stoppRetning(bort, spor, T).kind).toBe(approach(spor, bort).kind);
    expect(stoppRetning(STOPP, [], T)).toEqual({ kind: 'vet-ikke', etaS: null }); expect(stoppRetning(null, spor, T).kind).toBe('vet-ikke');
  });
  it('ETA bare når retningen er «mot»', () => {
    const spor = gåMot(); const bort = { ...STOPP, lon: meterTilLon(-400) };
    expect(stoppRetning(bort, spor, T).etaS).toBeNull();
  });
});

describe('REPRODUKSJON: om bord sier konteksten «vet ikke» — setningen skal ikke si «du går mot den»', () => {
  it('rå approach sier fortsatt «mot», men stopWay og stoppRetning sier «vet-ikke»', () => {
    const spor = gåMot(); mat(spor); K.meld({ ombord: { kind: 'ombord' } });
    expect(approach(spor, STOPP).kind).toBe('mot');                  // det gamle svaret i setningen
    expect(stopWay(STOPP, spor)).toBe('vet-ikke');                  // det rangeringen alltid har sagt
    expect(stoppRetning(STOPP, spor, T)).toEqual({ kind: 'vet-ikke', etaS: null });
  });
  it('«bak deg»-sorteringen følger samme svar: om bord er ingen stopp «bak»', () => {
    const spor = gåMot(); mat(spor); K.meld({ ombord: { kind: 'ombord' } });
    const bak = { ...STOPP, lon: meterTilLon(-400) };
    expect(approach(spor, bak).kind).toBe('fra');
    expect(gangRetning(bak, spor)).toBe('ok');
  });
});

describe('ingen skjermkode kaller approach rått', () => {
  const kode = readFileSync('src/views/auto.js', 'utf8');
  it('approach( står bare i stopWay og stoppRetning', () => {
    const treff = kode.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /\bapproach\(/.test(l) && !/^\s*(\/\/|\*)/.test(l));
    expect(treff.length).toBeLessThanOrEqual(2);
  });
  it('setningen, «bak»-sorteringen og destinasjonene bruker de felles funksjonene', () => {
    expect(kode).toMatch(/const _way = \(hodeStopp && hodeStopp\.lat != null\)\s*\? stoppRetning\(hodeStopp, state\.posTrail\)/);   // v1.218.495: retningen sies for stoppet overskriften navngir
    expect(kode).toMatch(/stopWay\(stopp, spor\) === 'fra' \? 'bak' : 'ok'/);
    expect(kode).toMatch(/retning: \(trail && trail\.length && Number\.isFinite\(x\.lat\)\)\s*\? stopWay\(x, trail\)/);
  });
});
