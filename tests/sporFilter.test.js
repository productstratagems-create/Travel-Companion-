/** v1.218.756: spor som filter. Ukjent spor skjules aldri (appen kan ikke si at den ikke passer). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sporValg, filtrerSpor, sporTekst, veksleSpor } from '../src/sporFilter.js';
const r = (spor, id) => ({ id, spor });
const sporAv = x => x.spor;
const RADER = [r('1', 'a'), r('2', 'b'), r('1', 'c'), r(null, 'd'), r('10', 'e'), r('2', 'f')];
describe('sporValg', () => {
  it('distinkte spor, tallrekkefølge', () => { expect(sporValg(RADER, sporAv)).toEqual(['1', '2', '10']); });
  it('null når færre enn to ulike spor', () => {
    expect(sporValg([r('1', 'a'), r('1', 'b'), r(null, 'c')], sporAv)).toBeNull(); expect(sporValg([], sporAv)).toBeNull();
  });
});
describe('filtrerSpor', () => {
  it('tomt valg: alt, ingen ukjent-telling', () => { expect(filtrerSpor(RADER, [], sporAv)).toEqual({ synlige: RADER, ukjent: 0 }); });
  it('kjent annet spor skjules; ukjent beholdes og telles', () => {
    const o = filtrerSpor(RADER, ['1'], sporAv);
    expect(o.synlige.map(x => x.id)).toEqual(['a', 'c', 'd']); expect(o.ukjent).toBe(1);
  });
  it('flere spor', () => { expect(filtrerSpor(RADER, ['1', '2'], sporAv).synlige.map(x => x.id)).toEqual(['a', 'b', 'c', 'd', 'f']); });
});
describe('sporTekst og veksleSpor', () => {
  it('tekst', () => {
    expect(sporTekst([], 0)).toBe(''); expect(sporTekst(['1'], 0)).toBe('bare spor 1');
    expect(sporTekst(['1', '2'], 2)).toBe('bare spor 1, 2 · 2 uten kjent spor');
  });
  it('veksle på og av', () => { expect(veksleSpor([], '1')).toEqual(['1']); expect(veksleSpor(['1', '2'], '1')).toEqual(['2']); });
});
describe('koblingen (kildebinding)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('valget er knyttet til stoppet og nullstilles ved stoppbytte', () => { expect(s).toMatch(/_sporValgt\.stoppId !== \(_stop && _stop\.id\)/); });
  it('«vis alle» nuller spor; filterlinja tar det med', () => {
    expect(s).toMatch(/data-fvis-alle[\s\S]{0,200}nullstillSpor\(\)|nullstillSpor\(\);\s*nullstillFilter\(\)|nullstillFilter\(\);\s*nullstillSpor\(\)/);
    expect(s).toMatch(/sporTekst\(_sporValgt\.spor, _sporUkjent\)/);
  });
  it('piller bare når det finnes ≥ 2 spor (sporValg ellers null)', () => { expect(s).toMatch(/_sporTilgjengelig && _sporTilgjengelig\.length/); });
});
