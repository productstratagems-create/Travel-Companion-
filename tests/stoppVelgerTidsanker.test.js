/** «Hvor går du av?» var tom når ingen id/navn traff (skjerm 00:03, Mortensrud T-bane) — tidsanker (v1.218.679). */
import { describe, it, expect } from 'vitest';
import { stopsAhead } from '../src/ui/stoppVelger.js';

const t = min => new Date(Date.UTC(2026, 11, 24, 23, min)).toISOString();
const kall = (id, name, min, qid) => ({ quay: { id: qid, stopPlace: { id, name, latitude: 59.8, longitude: 10.8 } }, aimedDepartureTime: t(min), aimedArrivalTime: t(min - 1), expectedArrivalTime: t(min - 1) });
const reise = (o = {}) => ({ aimedDepartureTime: t(18), serviceJourney: { estimatedCalls: [kall('NSR:StopPlace:1', 'Mortensrud T-bane', 18, 'NSR:Quay:1'), kall('NSR:StopPlace:2', 'Ellingsrudåsen', 22, 'NSR:Quay:2'), kall('NSR:StopPlace:3', 'Kolsås', 40, 'NSR:Quay:3')] }, ...o });

describe('stopsAhead: tidsanker', () => {
  it('REPRO: skjermen sier «Mortensrud» med en annen id, kallet heter «Mortensrud T-bane»: stoppene etter avgangsstedet kommer likevel', () => {
    const r = stopsAhead(reise(), 'Mortensrud', Date.UTC(2026, 11, 24, 23, 10), 'NSR:StopPlace:ANNEN');
    expect(r.map(x => x.name)).toEqual(['Ellingsrudåsen', 'Kolsås']);
  });
  it('treffer id eller navn, brukes de som før (tidsanker ikke i spill)', () => {
    expect(stopsAhead(reise(), 'Mortensrud', 0, 'NSR:StopPlace:2').map(x => x.name)).toEqual(['Kolsås']);
    expect(stopsAhead(reise({ aimedDepartureTime: t(5) }), 'Ellingsrudåsen', 0, null).map(x => x.name)).toEqual(['Kolsås']);
  });
  it('uten treff og uten avgangstid som passer: tom (gjetter ikke)', () => {
    expect(stopsAhead(reise({ aimedDepartureTime: t(5) }), 'Mortensrud', 0, 'X')).toEqual([]);
    expect(stopsAhead({ serviceJourney: reise().serviceJourney }, 'Mortensrud', 0, 'X')).toEqual([]);
  });
});

describe('kilde: tom liste logges med årsaken (v1.218.679)', () => {
  it('_hvorAvHtml logger antall kall, fra-id og plattform-id når listen er tom', async () => {
    const { readFileSync } = await import('node:fs'); const a = readFileSync('src/views/selected.js', 'utf8');
    expect(a).toContain('if (!stops.length) _loggTomtStopp(c, dir);');
    expect(a).toContain("'hvor går du av: ingen stopp. kall i turen '");
  });
});
