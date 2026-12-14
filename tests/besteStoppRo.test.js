import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { rangeringKlar, besteStoppNå, _nullstillBesteStopp, AVKLAR_MAKS_MS } from '../src/besteStopp.js';
import * as stops from '../src/api/stops.js';

const NOW = Date.UTC(2026, 11, 14, 8, 0);
const A = { id: 'A', name: 'Stenbråten', lat: 59.9, lon: 10.8, distM: 120 };
const B = { id: 'B', name: 'Mortensrud', lat: 59.9, lon: 10.81, distM: 330 };
const S = () => ({ nearestStations: [A, B], nearestStation: A, posTrail: [] });
describe('rangeringKlar', () => {
  it('klar når info er kjent, eller fristen er ute', () => {
    expect(rangeringKlar({ infoKjent: true, ms: 0 })).toBe(true);
    expect(rangeringKlar({ infoKjent: false, ms: 100 })).toBe(false);
    expect(rangeringKlar({ infoKjent: false, ms: AVKLAR_MAKS_MS })).toBe(true);
    expect(rangeringKlar({ infoKjent: false, ms: NaN })).toBe(false);
  });
});
describe('besteStoppNå regner ferdig før svaret endres (v1.218.525)', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); _nullstillBesteStopp(); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  it('tilbudet kommer stykkevis: svaret står til grunnlaget er komplett, så ÉN endring', () => {
    const info = {};
    vi.spyOn(stops, 'stoppInfo').mockImplementation(id => info[id]);
    const s = S(), svar = [];
    svar.push(besteStoppNå(s, NOW).id);                       // ingenting kjent
    info.B = { moduser: ['metro', 'bus'], linjer: 6, plattformer: 4, avgangerNå: 30, avgangerDøgn: 300, retninger: ['a', 'b', 'c', 'd', 'e'] };   // bare knutepunktet har svart
    svar.push(besteStoppNå(s, NOW + 2000).id);                // fortsatt ikke komplett: ingen ensidig rangering
    info.A = { moduser: ['bus'], linjer: 1, plattformer: 1, avgangerNå: 4, avgangerDøgn: 60, retninger: ['a'] };             // komplett
    svar.push(besteStoppNå(s, NOW + 3000).id);
    svar.push(besteStoppNå(s, NOW + 4000).id);
    expect(svar).toEqual(['A', 'A', 'B', 'B']);
  });
  it('fristen avgjør når tilbudet aldri kommer (dårlig nett, bygd)', () => {
    vi.spyOn(stops, 'stoppInfo').mockReturnValue(undefined);
    const s = S();
    besteStoppNå(s, NOW);
    expect(besteStoppNå(s, NOW + AVKLAR_MAKS_MS + 1).id).toBeTruthy();
  });
});
import fs from 'node:fs';
describe('overskriften venter på grunnlaget (v1.218.525)', () => {
  const auto = fs.readFileSync('src/views/auto.js', 'utf8');
  it('hodestoppet byttes først når grunnlaget er avklart', () => {
    expect(auto).toMatch(/if \(_avklar\.ferdig\) _hodeStoppId = velgHodeStopp\(/);
  });
  it('Auto-tavla og besteStoppNå bruker samme definisjon av «klar»', () => {
    expect(auto).toMatch(/rangeringKlar\(\{ infoKjent, ms \}\)/);
  });
});
