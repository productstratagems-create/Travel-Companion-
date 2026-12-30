import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { avstigningsKilde } from '../src/ui/avstigningsEtappe.js';
import { stopsAhead } from '../src/ui/stoppVelger.js';
import { findArr } from '../src/geo.js';

const NÅ = Date.parse('2026-12-20T13:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());
const t = min => new Date(NÅ + min * 60000).toISOString();
const kall = (navn, id, qid, min, la = 59.9, lo = 10.8) => ({ quay: { id: qid, stopPlace: { id, name: navn, latitude: la, longitude: lo } }, aimedDepartureTime: t(min), expectedDepartureTime: t(min), aimedArrivalTime: t(min - 1), expectedArrivalTime: t(min - 1) });
// FIKTIV reise: buss 73 (Stenbråten → Holmlia) → tog L2 → tog RE10 (Holmlia → Lillestrøm → Oslo lufthavn)
const buss = { fromPlace: { name: 'Stenbråten', quay: { id: 'Q:1', stopPlace: { id: 'SP:1' } } }, aimedStartTime: t(5), serviceJourney: { id: 'sj73', estimatedCalls: [kall('Stenbråten', 'SP:1', 'Q:1', 5), kall('Holmlia stasjon', 'SP:H', 'Q:H', 15)] } };
const re10 = { fromPlace: { name: 'Oslo S', latitude: 59.91, longitude: 10.75, quay: { id: 'Q:S', stopPlace: { id: 'SP:S' } } }, aimedStartTime: t(40), serviceJourney: { id: 'sjRE', estimatedCalls: [kall('Oslo S', 'SP:S', 'Q:S', 40), kall('Lillestrøm stasjon', 'SP:L', 'Q:L', 55), kall('Oslo lufthavn stasjon', 'SP:G', 'Q:G', 70)] } };
const mellom = { fromPlace: { name: 'Holmlia stasjon', quay: { id: 'Q:H', stopPlace: { id: 'SP:H' } } }, aimedStartTime: t(20), serviceJourney: { id: 'sjL2', estimatedCalls: [kall('Holmlia stasjon', 'SP:H', 'Q:H', 20), kall('Oslo S', 'SP:S', 'Q:S', 35)] } };
const C = { ...buss, _isTransfer: true, _legs: [buss, mellom, re10], _finalArrival: t(70) };
const DIR = { from: 'Stenbråten', stopId: 'SP:1', to: 'Oslo lufthavn stasjon' };
const navn = s => s.map(x => x.name);

describe('«går du av et annet sted?» gjelder siste etappe (v1.218.779)', () => {
  it('REPRODUKSJON: gamle regelen (første etappes kall) gir stopp på bussen; nå stoppene på RE10 etter påstigningen', () => {
    const gammel = stopsAhead(C, DIR.from, NÅ, DIR.stopId, null);
    expect(navn(gammel)).toContain('Holmlia stasjon');                       // før: bussens stopp
    const k = avstigningsKilde(C, DIR);
    expect(k.etappe).toBe('siste'); expect(k.fromName).toBe('Oslo S');
    const nå = stopsAhead(k.call, k.fromName, NÅ, k.fraId, k.fraLL);
    expect(navn(nå)).toEqual(['Lillestrøm stasjon', 'Oslo lufthavn stasjon']);   // RE10, bare etter påstigningen
    expect(navn(nå)).not.toContain('Holmlia stasjon');
  });
  it('ankomsten til et valgt stopp leses fra siste etappe, ikke fra bussen', () => {
    const k = avstigningsKilde(C, DIR);
    const a = findArr(k.call.serviceJourney.estimatedCalls, 'Lillestrøm stasjon', { etter: k.fromName, etterId: k.fraId });
    expect(a.expectedArrivalTime).toBe(t(54));
    expect(findArr(C.serviceJourney.estimatedCalls, 'Lillestrøm stasjon', { etter: DIR.from })).toBeNull();   // bussen kjenner ikke stoppet
  });
  it('én etappe (eller kun gange etter): uendret, første etappes kall og tavleretningens utgangspunkt', () => {
    const k = avstigningsKilde({ ...buss, _isTransfer: false, _legs: [buss] }, { ...DIR, _fromLat: 59.8, _fromLon: 10.7 });
    expect(k.etappe).toBe('første'); expect(k.fromName).toBe('Stenbråten'); expect(k.fraId).toBe('SP:1'); expect(k.fraLL).toEqual({ lat: 59.8, lon: 10.7 });
    expect(avstigningsKilde({ ...buss, _isTransfer: true, _legs: [buss] }, DIR).etappe).toBe('første');   // gange etter siste tog: fortsatt én kjøretøyetappe
    expect(avstigningsKilde(null, DIR).etappe).toBe('første');
  });
  it('siste etappe uten påstigningsnavn faller tilbake (ingen kast)', () => {
    const uten = { ...re10, fromPlace: null };
    expect(avstigningsKilde({ ...C, _legs: [buss, uten] }, DIR).etappe).toBe('første');
  });
  it('kildebinding: listen, klikket, «ved målet» og ankomsten bruker samme definisjon; probe loggføres én gang', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect((s.match(/_avstigStopp\(/g) || []).length).toBeGreaterThanOrEqual(3);   // lista, «ved målet», klikket
    expect(s).toContain("findArr(_akSjc, dir.to, { etter: _ak.fromName, etterId: _ak.etappe === 'siste' ? _ak.fraId : undefined })");
    expect(s).toContain('function _loggSisteEtappe');
    expect(s).not.toMatch(/stopsAhead\(c, dir/);
  });
});
