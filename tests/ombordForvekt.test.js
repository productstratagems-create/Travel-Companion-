import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { filterVekt } from '../src/ombordForvekt.js';
import { rangerKandidater } from '../src/api/ombord.js';
const NÅ = Date.parse('2026-12-18T15:00:00+01:00');
const kand = (nøkkel, linje, mode, id) => ({ nøkkel, linje, front: 'X', call: { serviceJourney: { line: { id, publicCode: linje, transportMode: mode }, estimatedCalls: [] } } });
const T = kand('a', '3', 'metro', 'RUT:Line:3'), B = kand('b', '74', 'bus', 'RUT:Line:74');
describe('filterVekt', () => {
  it('skjult modus/linje trekker ned; mot valgt retning trekker opp, bort trekker ned', () => {
    expect(filterVekt(T, {})).toBe(0);
    expect(filterVekt(B, { skjulteModi: new Set(['bus']) })).toBe(-1);
    expect(filterVekt(B, { skjulteLinjer: new Set(['RUT:Line:74']) })).toBe(-1);
    expect(filterVekt(T, { retning: 'mot', motSentrum: () => 'mot' })).toBe(1);
    expect(filterVekt(T, { retning: 'mot', motSentrum: () => 'fra' })).toBe(-1);
    expect(filterVekt(T, { retning: 'alle', motSentrum: () => 'mot' })).toBe(0);
  });
});
describe('rangerKandidater bruker filteret som tiebreak (etter passerte stopp og tettest, før vane)', () => {
  const lik = [T, B];
  it('uten filter: rekkefølgen er uendret (vane/tetthet)', () => {
    expect(rangerKandidater(lik, { nå: NÅ, spor: [] }).map(r => r.k.nøkkel)).toEqual(['a', 'b']);
  });
  it('skjult buss: T vinner; skjult T: bussen vinner', () => {
    const r1 = rangerKandidater([B, T], { nå: NÅ, spor: [], filterVekt: k => filterVekt(k, { skjulteModi: new Set(['bus']) }) });
    expect(r1[0].k.nøkkel).toBe('a'); expect(r1[0].grunn).toBe('passer filteret ditt');
    const r2 = rangerKandidater([T, B], { nå: NÅ, spor: [], filterVekt: k => filterVekt(k, { skjulteModi: new Set(['metro']) }) });
    expect(r2[0].k.nøkkel).toBe('b');
  });
  it('vane slår ikke filter, men filter slår vane', () => {
    const r = rangerKandidater([T, B], { nå: NÅ, spor: [], linjeBruk: new Map([['3', 9]]), filterVekt: k => filterVekt(k, { skjulteModi: new Set(['metro']) }) });
    expect(r[0].k.nøkkel).toBe('b');
  });
  it('auto.js sender filteret inn i rangeringen', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/filterVekt: k => filterVekt\(k, \{ skjulteModi: lesSkjulteModi\(\), skjulteLinjer: lesSkjulteLinjer\(\)/);
  });
});
