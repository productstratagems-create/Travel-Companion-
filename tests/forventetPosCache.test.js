import { describe, it, expect } from 'vitest';
import { _interpolateOnPath, _ankerTelling } from '../src/api/forventetPos.js';

const T0 = Date.UTC(2030, 0, 1, 10, 0, 0);
const iso = ms => new Date(ms).toISOString();
const quay = (lat, lon) => ({ stopPlace: { latitude: lat, longitude: lon }, latitude: lat, longitude: lon });
const calls = (lon2 = 10.8) => [
  { quay: quay(59.9, 10.7), expectedArrivalTime: iso(T0), expectedDepartureTime: iso(T0) },
  { quay: quay(59.9, lon2), expectedArrivalTime: iso(T0 + 600000), expectedDepartureTime: iso(T0 + 600000) },
];
const bane = () => Array.from({ length: 400 }, (_, i) => [59.9, 10.69 + i * 0.0003]);

describe('stoppenes plass langs traséen regnes én gang (v1.218.436)', () => {
  it('REPRODUKSJON: tusen kall med samme trasé og stopp = én beregning, ikke tusen', () => {
    const path = bane(), c = calls(); const før = _ankerTelling();
    for (let i = 0; i < 1000; i++) _interpolateOnPath(c, T0 + 300000 + i, path);
    expect(_ankerTelling() - før).toBe(1);
  });
  it('samme svar som uten cache (en kopi av traséen har ny identitet)', () => {
    const c = calls(), a = bane(), b = bane();
    for (const t of [T0 - 5000, T0 + 100000, T0 + 300000, T0 + 599000]) expect(_interpolateOnPath(c, t, a)).toEqual(_interpolateOnPath(c, t, b));
    expect(_interpolateOnPath(c, T0 + 300000, a)).not.toBeNull();
  });
  it('endrede stopp gir ny beregning, ikke gammelt svar', () => {
    const path = bane(); const a = _interpolateOnPath(calls(10.8), T0 + 300000, path), før = _ankerTelling();
    const b = _interpolateOnPath(calls(10.75), T0 + 300000, path);
    expect(_ankerTelling() - før).toBe(1); expect(b.lon).not.toBeCloseTo(a.lon, 3);
  });
});
