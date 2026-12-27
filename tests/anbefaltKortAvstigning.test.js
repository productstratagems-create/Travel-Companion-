import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stoppVedAvstigning } from '../src/ui/stoppVelger.js';
import { tavleDetaljDir } from '../src/views/auto.js';
const NÅ = Date.parse('2026-12-27T09:30:00+01:00');
const kall = (id, navn, lat, lon, min) => ({ quay: { id: 'Q' + id, stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, expectedArrivalTime: new Date(NÅ + min * 60000).toISOString(), expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), aimedArrivalTime: new Date(NÅ + min * 60000).toISOString() });
const C = { serviceJourney: { id: 'T1', estimatedCalls: [kall('A', 'Kvaløysletta terminal', 69.7, 18.9, 3), kall('B', 'Killengreens gate', 69.65, 18.95, 20), kall('C', 'Prostneset', 69.649, 18.96, 25)] }, _fra: null };
const FRA = { name: 'Kvaløysletta terminal', id: 'A', lat: 69.7, lon: 18.9 };
describe('trykk på anbefalt kort velger anbefalt avstigning (v1.218.725)', () => {
  const stops = [{ name: 'Killengreens gate', id: 'B', lat: 69.65, lon: 18.95 }, { name: 'Prostneset', id: 'C', lat: 69.649, lon: 18.96 }];
  it('stoppVedAvstigning: navn, nærhet, ellers null', () => {
    expect(stoppVedAvstigning(stops, { navn: 'Killengreens gate' }).id).toBe('B');
    expect(stoppVedAvstigning(stops, { navn: 'Annet navn', lat: 69.6501, lon: 18.9501 }).id).toBe('B');
    expect(stoppVedAvstigning(stops, { navn: 'Annet navn', lat: 69.66, lon: 18.95 })).toBeNull();
    expect(stoppVedAvstigning(stops, { navn: 'Finnes ikke' })).toBeNull(); expect(stoppVedAvstigning(stops, null)).toBeNull(); expect(stoppVedAvstigning([], { navn: 'x' })).toBeNull();
  });
  it('REPRODUKSJON: vanlig mål Prostneset, kortet sier Killengreens gate → kortet vinner; ellers vane', () => {
    const vanlige = [{ name: 'Prostneset', stopId: 'C', count: 5 }];
    expect(tavleDetaljDir(C, FRA, x => x, vanlige, NÅ).to).toBe('Prostneset');
    expect(tavleDetaljDir(C, FRA, x => x, vanlige, NÅ, { navn: 'Killengreens gate' })).toMatchObject({ to: 'Killengreens gate', toStopId: 'B', _målKjent: true });
    expect(tavleDetaljDir(C, FRA, x => x, vanlige, NÅ, { navn: 'Finnes ikke' }).to).toBe('Prostneset');
    expect(tavleDetaljDir(C, FRA, x => x, [], NÅ, { navn: 'Finnes ikke' }).to).toBeNull();
  });
  it('kilde: bare det anbefalte kortet sender avstigningen', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/Date\.now\(\), anb && x === anb\.rad \? _avFokus : null\)/);
  });
});
