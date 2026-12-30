/** «Hvor går du av?» og «✦ ved mål» etter at live-data har lastet (v1.218.680): selected.js erstattet kallene med en liste UTEN ider. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stopsAhead, flettLiveKall } from '../src/ui/stoppVelger.js';
import { målStopp } from '../src/opplevelserVedMål.js';

const t = m => new Date(Date.UTC(2026, 11, 24, 23, m)).toISOString();
const orig = () => [
  { quay: { id: 'NSR:Quay:1', stopPlace: { id: 'NSR:StopPlace:1', name: 'Mortensrud T', latitude: 59.8, longitude: 10.8 } }, aimedDepartureTime: t(18), aimedArrivalTime: t(17) },
  { quay: { id: 'NSR:Quay:2', stopPlace: { id: 'NSR:StopPlace:2', name: 'Ellingsrudåsen T', latitude: 59.85, longitude: 10.9 } }, aimedDepartureTime: t(22), aimedArrivalTime: t(21) },
  { quay: { id: 'NSR:Quay:3', stopPlace: { id: 'NSR:StopPlace:3', name: 'Kolsås T', latitude: 59.91, longitude: 10.5 } }, aimedDepartureTime: t(40), aimedArrivalTime: t(39) },
];
// Slik kommer live-kallene fra fetchJourneyMeta: navn, koordinater, tid, men aldri ider; navnene kan skrives annerledes enn på brettet.
const live = [{ name: 'Mortensrud', lat: 59.8, lon: 10.8, quay: '1', aimed: t(19), expected: t(19), realtime: true }, { name: 'Ellingsrudåsen', lat: 59.85, lon: 10.9, quay: '1', aimed: t(23), expected: t(23), realtime: true }, { name: 'Kolsås', lat: 59.91, lon: 10.5, quay: '2', aimed: t(41), expected: t(41), realtime: true }];

describe('flettLiveKall', () => {
  it('beholder ider og tar tider/realtime fra live', () => {
    const r = flettLiveKall(orig(), live);
    expect(r.map(x => x.quay.stopPlace.id)).toEqual(['NSR:StopPlace:1', 'NSR:StopPlace:2', 'NSR:StopPlace:3']);
    expect(r.map(x => x.quay.id)).toEqual(['NSR:Quay:1', 'NSR:Quay:2', 'NSR:Quay:3']);
    expect(r[0].expectedDepartureTime).toBe(t(19)); expect(r[0].realtime).toBe(true); expect(r[2].quay.stopPlace.name).toBe('Kolsås');
  });
  it('finner paret på plass når navnene ikke stemmer, og lar være når lengdene er ulike', () => {
    const feil = live.map(c => ({ ...c, name: c.name + ' stasjon' }));
    expect(flettLiveKall(orig(), feil)[1].quay.stopPlace.id).toBe('NSR:StopPlace:2');
    expect(flettLiveKall(orig(), feil.slice(1))[0].quay.stopPlace.id).toBeUndefined();
  });
  it('tom/manglende inndata gir tom liste', () => { expect(flettLiveKall(null, null)).toEqual([]); expect(flettLiveKall(orig(), [])).toEqual([]); });
});
describe('REPRO: tilstanden etter live-lasting', () => {
  const call = (kall) => ({ aimedDepartureTime: t(18), serviceJourney: { estimatedCalls: kall } });
  const idløs = live.map(c => ({ quay: { publicCode: c.quay, stopPlace: { name: c.name, latitude: c.lat, longitude: c.lon } }, aimedArrivalTime: c.aimed, aimedDepartureTime: c.aimed }));   // slik 679 og eldre lagde den
  it('gammel overskriving: ingen ider, brettets navn «Mortensrud T-bane» og tid 18 vs live 19 treffer ingenting → tom liste', () => {
    expect(stopsAhead(call(idløs), 'Mortensrud T-bane', Date.UTC(2026, 11, 24, 23, 10), 'NSR:StopPlace:ANNEN')).toEqual([]);
  });
  it('flettet: id-ankeret treffer, stoppene har ider, og målet finnes', () => {
    const r = stopsAhead(call(flettLiveKall(orig(), live)), 'Mortensrud T-bane', Date.UTC(2026, 11, 24, 23, 10), 'NSR:StopPlace:1');
    expect(r.map(s => s.name)).toEqual(['Ellingsrudåsen', 'Kolsås']); expect(r.every(s => s.id)).toBe(true);
    expect(målStopp(r, {})).toMatchObject({ navn: 'Kolsås', id: 'NSR:StopPlace:3' });
  });
  it('posisjonsanker: ingen ider, feil navn og feil tid, men avgangsstedets koordinater er oppgitt', () => {
    const r = stopsAhead(call(idløs), 'Mortensrud T-bane', Date.UTC(2026, 11, 24, 23, 10), 'NSR:StopPlace:ANNEN', { lat: 59.8003, lon: 10.8001 });
    expect(r.map(s => s.name)).toEqual(['Ellingsrudåsen', 'Kolsås']);
    expect(målStopp(r, {})).toMatchObject({ navn: 'Kolsås', id: '59.9100,10.5000' });
  });
  it('posisjonsankeret gjetter ikke: for langt unna (400 m) eller uten koordinater gir tom liste', () => {
    expect(stopsAhead(call(idløs), 'X', 0, 'Y', { lat: 59.7, lon: 10.8 })).toEqual([]);
    expect(stopsAhead(call(idløs), 'X', 0, 'Y', null)).toEqual([]);
  });
});
describe('kilde', () => {
  it('selected.js fletter i stedet for å erstatte, og sender koordinatene', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain('state.sel.serviceJourney.estimatedCalls = flettLiveKall(state.sel.serviceJourney.estimatedCalls, meta.calls);');
    expect((s.match(/_avstigStopp\(/g) || []).length).toBeGreaterThanOrEqual(3);   // v1.218.779: alle stedene går via avstigningsKilde, som sender koordinatene (fraLL)
    expect(readFileSync('src/ui/avstigningsEtappe.js', 'utf8')).toContain('fraLL');
    expect(s).toContain("', ider i kall '");
  });
});
