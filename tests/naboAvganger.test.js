// Nabostopp i et knutepunkt (Mortensrud T) hentes med samme per-linje-tak som hovedstoppet: en flybuss 49 min fram skal ikke bli borte bak 20 hyppige avganger.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
const bodies = []; let svar = []; let avvisPerLinje = false;
vi.mock('../src/api/http.js', async orig => ({ ...(await orig()), enturFetch: vi.fn(async (_u, o) => { const q = JSON.parse(o.body).query; bodies.push(q); if (avvisPerLinje && /PerLineAndDestinationDisplay/.test(q)) return { ok: true, json: async () => ({ errors: [{ message: 'Unknown argument numberOfDeparturesPerLineAndDestinationDisplay' }] }) }; const s = svar.length > 1 ? svar.shift() : svar[0]; return { ok: true, json: async () => s }; }) }));
import { logMsg } from '../src/ui/log.js';
import { hentStoppAvganger, _resetPerLineProbe } from '../src/api/entur.js';
import { NABO_AVGANGER, NABO_PER_LINJE } from '../src/api/entur.js';

const NÅ = Date.UTC(2026, 11, 21, 13, 0, 0);
beforeEach(() => { bodies.length = 0; avvisPerLinje = false; svar = [{ data: { stopPlace: { name: 'Mortensrud T', estimatedCalls: [] } } }]; _resetPerLineProbe(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => { vi.useRealTimers(); });

describe('nabohenting (Mortensrud T / FB10)', () => {
  it('spør om mange nok og med per-linje-tak når kalleren ber om det', async () => {
    await hentStoppAvganger('NSR:StopPlace:T', NABO_AVGANGER, null, null, NABO_PER_LINJE);
    expect(bodies[0]).toMatch(new RegExp('numberOfDepartures:' + NABO_AVGANGER + '\\b'));
    expect(bodies[0]).toMatch(new RegExp('numberOfDeparturesPerLineAndDestinationDisplay:' + NABO_PER_LINJE + '\\b'));
  });
  it('uten ønske om tak: som før (ingen per-linje)', async () => {
    await hentStoppAvganger('NSR:StopPlace:T', 20);
    expect(bodies[0]).not.toMatch(/PerLineAndDestinationDisplay/);
  });
  it('avvist per-linje-tak: ett nytt forsøk uten, ikke tom liste', async () => {
    avvisPerLinje = true;   // Entur avviser HVER spørring med argumentet, ikke bare den første
    const sp = await hentStoppAvganger('NSR:StopPlace:T', NABO_AVGANGER, null, null, NABO_PER_LINJE);
    expect(sp && sp.name).toBe('Mortensrud T'); expect(bodies.length).toBeGreaterThanOrEqual(2);
    expect(bodies[bodies.length - 1]).not.toMatch(/PerLineAndDestinationDisplay/); expect(bodies[bodies.length - 1]).toMatch(new RegExp('numberOfDepartures:' + NABO_AVGANGER + '\\b'));
  });
  it('avvisningen huskes: neste nabohenting betaler ikke to forespørsler', async () => {
    avvisPerLinje = true;
    await hentStoppAvganger('NSR:StopPlace:T', NABO_AVGANGER, null, null, NABO_PER_LINJE);
    bodies.length = 0; await hentStoppAvganger('NSR:StopPlace:T', NABO_AVGANGER, null, null, NABO_PER_LINJE);
    expect(bodies).toHaveLength(1); expect(bodies[0]).not.toMatch(/PerLineAndDestinationDisplay/);
  });
  it('svar på taket sies høyt (kan være flere); svar under taket er stille', async () => {
    const kall = i => ({ expectedDepartureTime: new Date(NÅ + i * 60000).toISOString(), destinationDisplay: { frontText: 'X' }, serviceJourney: { id: 'SJ:' + i, line: { id: 'L', publicCode: '3' } } });
    svar = [{ data: { stopPlace: { name: 'Mortensrud T', estimatedCalls: Array.from({ length: NABO_AVGANGER }, (_, i) => kall(i)) } } }];
    logMsg.mockClear(); await hentStoppAvganger('NSR:StopPlace:T', NABO_AVGANGER, null, null, NABO_PER_LINJE);
    expect(logMsg.mock.calls.some(c => /kom på taket/.test(c[0]))).toBe(true);
    svar = [{ data: { stopPlace: { name: 'Liten', estimatedCalls: [kall(1), kall(2)] } } }];
    logMsg.mockClear(); await hentStoppAvganger('NSR:StopPlace:T', NABO_AVGANGER, null, null, NABO_PER_LINJE);
    expect(logMsg.mock.calls.some(c => /kom på taket/.test(c[0]))).toBe(false);
  });
  it('tavla henter naboene med navngitte konstanter, ikke tallet 20', () => {
    const a = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/hentStoppAvganger\(n\.id, NABO_AVGANGER, null, null, NABO_PER_LINJE\)/);
    expect(a).not.toMatch(/hentStoppAvganger\(n\.id, 20\)/);
  });
  it('konstantene: nabo spør om minst tre ganger så mange som før (20), per-linje-taket lik hovedstoppets', () => {
    expect(NABO_AVGANGER).toBeGreaterThanOrEqual(60);
    expect(NABO_PER_LINJE).toBe(3);
  });
});
