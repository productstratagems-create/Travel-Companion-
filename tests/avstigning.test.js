import { describe, it, expect } from 'vitest';
import { oppdaterLås, gikkAvVedStopp, AVSTIGNING_MS } from '../src/api/ombordLaas.js';
const NÅ = Date.parse('2026-12-18T15:00:00+01:00');
const stopp = (id, lat, lon, min) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), quay: { latitude: lat, longitude: lon, stopPlace: { id, name: id, latitude: lat, longitude: lon } } });
// Turen går langs lat 59.90, lon 10.70→10.76; avstigningsstopp B ved lon 10.73
const k = { nøkkel: 'X', linje: '74', front: 'Y', call: { serviceJourney: { estimatedCalls: [stopp('A', 59.9, 10.70, -5), stopp('B', 59.9, 10.73, -1), stopp('C', 59.9, 10.76, 5)] } } };
const fiks = (at, lat, lon) => ({ at: NÅ + at * 1000, lat, lon, acc: 8 });
// Går bort fra linja (nord), ved stopp B, i 25 s
const bort = [fiks(-25, 59.9005, 10.7300), fiks(-15, 59.9012, 10.7301), fiks(-5, 59.9020, 10.7302), fiks(0, 59.9027, 10.7303)];
const lås = () => ({ k, kilde: 'sikker', stilleFra: null });
const nær = [fiks(-10, 59.9003, 10.7301), fiks(-5, 59.9004, 10.7302), fiks(0, 59.9005, 10.7303)];
describe('automatisk avstigning (v1.218.600)', () => {
  it('gangfart ved stoppet bussen forlot for 60 s siden → sluppet:avstigning', () => {
    const r = oppdaterLås(lås(), { låstK: k, fartMS: 1.3, spor: nær, lang: nær, nå: NÅ });
    expect(r.hendelse).toBe('sluppet:avstigning'); expect(r.lås).toBeNull();
  });
  it('kjørefart slipper ikke', () => { expect(oppdaterLås(lås(), { låstK: k, fartMS: 9, spor: nær, lang: nær, nå: NÅ }).hendelse).not.toBe('sluppet:avstigning'); });
  it('stillestående slipper ikke (åpne dører, rødt lys)', () => { expect(oppdaterLås(lås(), { låstK: k, fartMS: 0.2, spor: nær, lang: nær, nå: NÅ }).hendelse).not.toBe('sluppet:avstigning'); });
  it('bussen har ikke forlatt stoppet ennå (< 30 s) → holder', () => {
    const kNy = { ...k, call: { serviceJourney: { estimatedCalls: [stopp('A', 59.9, 10.70, -5), stopp('B', 59.9, 10.73, -0.2), stopp('C', 59.9, 10.76, 5)] } } };
    expect(oppdaterLås({ k: kNy, kilde: 'sikker', stilleFra: null }, { låstK: kNy, fartMS: 1.3, spor: nær, lang: nær, nå: NÅ }).hendelse).not.toBe('sluppet:avstigning');
  });
  it('ikke ved et stopp turen har forlatt (midt mellom stoppene) → holder', () => {
    const midt = nær.map(f => ({ ...f, lon: 10.715 }));
    expect(oppdaterLås(lås(), { låstK: k, fartMS: 1.3, spor: midt, lang: midt, nå: NÅ }).hendelse).not.toBe('sluppet:avstigning');
  });
  it('gikkAvVedStopp: tabell, og aldri uten posisjon', () => {
    expect(gikkAvVedStopp(k, { lat: 59.9004, lon: 10.7302 }, NÅ)).toBe(true);
    expect(gikkAvVedStopp(k, null, NÅ)).toBe(false); expect(AVSTIGNING_MS).toBe(30000);
  });
});
