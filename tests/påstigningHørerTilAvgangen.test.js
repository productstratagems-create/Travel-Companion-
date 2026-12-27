// v1.218.733 — Gangruta og «PÅ» går til stoppet avgangen faktisk går fra (linje 74: «Mortensrud» ⊂ «Mortensrudkrysset», siste treff vant).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stoppIndeks } from '../src/api/paastigning.js';
import { _depToRouteLegs } from '../src/views/selected.js';

const kall = (id, navn, lat, lon, spId) => ({ quay: { id, latitude: lat, longitude: lon, stopPlace: { id: spId, name: navn, latitude: lat, longitude: lon } } });
const CALLS = [
  kall('NSR:Quay:E', 'Mortensrud', 59.8617, 10.8285, 'NSR:StopPlace:1'),
  kall('NSR:Quay:2', 'Bjørkåsen', 59.8650, 10.8300, 'NSR:StopPlace:2'),
  kall('NSR:Quay:K', 'Mortensrudkrysset', 59.8680, 10.8330, 'NSR:StopPlace:3'),
  kall('NSR:Quay:4', 'Ulsrudvein', 59.8700, 10.8400, 'NSR:StopPlace:4'),
];
const dep = (quay) => ({ quay, aimedDepartureTime: '2026-12-27T17:19:00+01:00', expectedDepartureTime: '2026-12-27T17:19:00+01:00', serviceJourney: { id: 'RUT:ServiceJourney:74', estimatedCalls: CALLS, line: { publicCode: '74' } } });

describe('påstigning = avgangens eget kall (v1.218.733)', () => {
  it('REPRODUKSJON: navnet «Mortensrud» alene (delstreng + siste treff) ga Mortensrudkrysset', () => {
    const l = _depToRouteLegs(dep(null), 'Mortensrud', 'Ulsrudvein');
    expect(l[0].stops[0].name).toBe('Mortensrud');
  });
  it('quay.id avgjør, også når navnet er tvetydig', () => {
    const l = _depToRouteLegs(dep({ id: 'NSR:Quay:K', stopPlace: { id: 'NSR:StopPlace:3' } }), 'Mortensrud', 'Ulsrudvein');
    expect(l[0].stops[0].name).toBe('Mortensrudkrysset');
  });
  it('stoppIndeks: id → eksakt navn → null; aldri delstreng', () => {
    expect(stoppIndeks(CALLS, { quayId: 'NSR:Quay:E' })).toBe(0);
    expect(stoppIndeks(CALLS, { stopPlaceId: 'NSR:StopPlace:3' })).toBe(2);
    expect(stoppIndeks(CALLS, { navn: 'Mortensrud' })).toBe(0);
    expect(stoppIndeks(CALLS, { navn: 'Mortens' })).toBeNull();
    expect(stoppIndeks(CALLS, { navn: 'Finnes ikke' })).toBeNull();
  });
  it('sløyfe: samme stopp to ganger → riktig passering etter tid, ellers første; avstigning søker etter påstigningen', () => {
    const t = (iso) => ({ aimedDepartureTime: iso });
    const sl = [{ ...CALLS[0], ...t('A') }, { ...CALLS[1], ...t('B') }, { ...CALLS[0], ...t('C') }];
    expect(stoppIndeks(sl, { quayId: 'NSR:Quay:E', tid: 'C' })).toBe(2);
    expect(stoppIndeks(sl, { quayId: 'NSR:Quay:E' })).toBe(0);
    expect(stoppIndeks(sl, { quayId: 'NSR:Quay:E' }, 1)).toBe(2);
  });
  it('ukjent påstigning → etappen merkes, og kartet tegner ikke gangrute til et gjettet stopp', () => {
    const l = _depToRouteLegs(dep(null), 'Et helt annet sted', 'Ulsrudvein');
    expect(l[0].utenPåstigning).toBe(true);
    expect(readFileSync('src/views/selected.js', 'utf8')).toMatch(/\(rekk \|\| !\(legs\[0\] && legs\[0\]\.utenPåstigning\)\)/);
  });
  it('kilde: ingen delstreng-match igjen i _depToRouteLegs', () => {
    const k = readFileSync('src/views/selected.js', 'utf8');
    expect(k).not.toMatch(/nm\.includes\(fLow\)/);
    expect(k).toMatch(/stoppIndeks\(calls,/);
  });
});
