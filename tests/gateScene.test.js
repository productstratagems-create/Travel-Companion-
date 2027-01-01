// v1.218.835 — gatevisningens geometri (ren).
import { describe, it, expect } from 'vitest';
import { tilLokal, rotérTilKurs, båndFra, svingMerker, målMerke } from '../src/gateScene.js';

const LAT = 59.9, LON = 10.7, dLat = m => m / 111320, dLon = m => m / (111320 * Math.cos(LAT * Math.PI / 180));
const pos = { lat: LAT, lon: LON };
const nord = [[LAT, LON], [LAT + dLat(300), LON]];
const svingRute = [[LAT, LON], [LAT + dLat(100), LON], [LAT + dLat(100), LON + dLon(100)]];
const nær = (a, b, d = 0.6) => Math.abs(a - b) <= d;

describe('tilLokal / rotérTilKurs', () => {
  it('meter øst/nord', () => { const l = tilLokal(pos, { lat: LAT + dLat(50), lon: LON + dLon(30) }); expect(nær(l.x, 30)).toBe(true); expect(nær(l.y, 50)).toBe(true); });
  it('kurs 0: uendret; 90 (øst): nord er til venstre, øst er framover', () => {
    expect(rotérTilKurs({ x: 3, y: 7 }, 0)).toEqual({ x: 3, y: 7 });
    const a = rotérTilKurs({ x: 10, y: 0 }, 90); expect(nær(a.x, 0, 1e-9)).toBe(true); expect(nær(a.y, 10, 1e-9)).toBe(true);
    const b = rotérTilKurs({ x: 0, y: 10 }, 90); expect(nær(b.x, -10, 1e-9)).toBe(true); expect(nær(b.y, 0, 1e-9)).toBe(true);
  });
  it('kurs 180: nord er bakover; 359 ≈ 0; ukjent kurs = 0', () => {
    const a = rotérTilKurs({ x: 0, y: 10 }, 180); expect(nær(a.y, -10, 1e-9)).toBe(true);
    expect(nær(rotérTilKurs({ x: 0, y: 10 }, 359).y, 10, 0.01)).toBe(true);
    expect(rotérTilKurs({ x: 3, y: 7 }, null)).toEqual({ x: 3, y: 7 });
  });
});
describe('båndFra', () => {
  it('REPRODUKSJON: går du nordover på en nord-rute, går båndet rett oppover', () => {
    const b = båndFra(nord, pos, 0);
    expect(b.nordOpp).toBe(false); expect(nær(b.senter[0].y, 0)).toBe(true);
    const sist = b.senter[b.senter.length - 1]; expect(nær(sist.x, 0)).toBe(true); expect(nær(sist.y, 220)).toBe(true);   // klippet på 220 m
  });
  it('snur du deg øst, går nord-ruta til venstre (x<0), ikke oppover', () => {
    const b = båndFra(nord, pos, 90); const sist = b.senter[b.senter.length - 1];
    expect(sist.x).toBeLessThan(-100); expect(Math.abs(sist.y)).toBeLessThan(1);
  });
  it('kantene ligger bredde/2 til hver side av senterlinja', () => {
    const b = båndFra(nord, pos, 0, { bredde: 4 });
    expect(nær(b.venstre[0].x, -2, 0.01)).toBe(true); expect(nær(b.høyre[0].x, 2, 0.01)).toBe(true);
  });
  it('ruta kortere enn lengden: hele ruta, ikke klippet; starter der du står på den', () => {
    const b = båndFra(svingRute, { lat: LAT + dLat(40), lon: LON }, 0);
    expect(nær(b.senter[0].y, 0)).toBe(true); expect(b.senter.length).toBe(3);
  });
  it('ukjent kurs: nord-opp-flagg; tom rute/posisjon: null', () => {
    expect(båndFra(nord, pos, null).nordOpp).toBe(true); expect(båndFra([], pos, 0)).toBeNull(); expect(båndFra(nord, null, 0)).toBeNull();
  });
});
describe('svingMerker og målMerke', () => {
  const man = [{ type: 10, begin_shape_index: 1, street_names: ['Gata'] }];
  it('sving 100 m foran, til høyre i scenen når du går nordover', () => {
    const s = svingMerker(svingRute, man, pos, 0);
    expect(s).toHaveLength(1); expect(nær(s[0].y, 100)).toBe(true); expect(s[0].gate).toBe('Gata'); expect(s[0].m).toBe(100);
  });
  it('utenfor lengden: ingen merke; passert sving: ingen merke', () => {
    expect(svingMerker(svingRute, man, pos, 0, { lengdeM: 50 })).toEqual([]);
    expect(svingMerker(svingRute, man, { lat: LAT + dLat(100), lon: LON + dLon(50) }, 0)).toEqual([]);
  });
  it('målet: avstand, og horisont når det er lenger unna enn båndet', () => {
    const m = målMerke(nord, pos, 0); expect(m.m).toBe(300); expect(m.horisont).toBe(true);
    expect(målMerke(nord, pos, 0, { lengdeM: 400 }).horisont).toBe(false); expect(målMerke([], pos, 0)).toBeNull();
  });
});

import { båndTrekanter } from '../src/gateScene.js';
describe('båndTrekanter', () => {
  it('to punkter → 4 vertekser og 2 trekanter; n punkter → 2n vertekser og 2(n−1) trekanter', () => {
    const b = båndFra(svingRute, pos, 0), t = båndTrekanter(b);
    expect(t.posisjoner.length).toBe(b.senter.length * 2 * 3); expect(t.indekser.length).toBe((b.senter.length - 1) * 6);
    expect(Math.max(...t.indekser)).toBe(b.senter.length * 2 - 1);
    expect(t.posisjoner[2]).toBe(0.03);   // z over bakken
  });
  it('tomt bånd → tomt', () => { expect(båndTrekanter(null)).toEqual({ posisjoner: [], indekser: [] }); });
});
