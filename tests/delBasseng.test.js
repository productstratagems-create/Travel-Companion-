// Det delte kandidatbassenget: matet ved kilden (entur-laget), ikke av én visning; tåler ugyldig input; samme Map for alle.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
let svar = null;
vi.mock('../src/api/http.js', async orig => ({ ...(await orig()), enturFetch: vi.fn(async () => ({ ok: true, json: async () => svar })) }));
import { DELT_BASSENG, matBasseng, bassengInn, bassengUt, kandidatKall, BASSENG_MS, BASSENG_MAKS } from '../src/api/kandidatBasseng.js';
import { hentStoppAvganger } from '../src/api/entur.js';
import * as auto from '../src/views/auto.js';

const NÅ = Date.UTC(2026, 11, 5, 8, 0, 0), MIN = 60000, iso = m => new Date(NÅ + m * MIN).toISOString();
const kall = (id, slutt = 30) => ({ expectedDepartureTime: iso(2), destinationDisplay: { frontText: 'X' }, serviceJourney: { id, line: { id: 'L:' + id, publicCode: '3' }, estimatedCalls: [{ expectedArrivalTime: iso(2) }, { expectedArrivalTime: iso(slutt) }] } });
beforeEach(() => { DELT_BASSENG.clear(); svar = null; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });   // fast dato: lås klokka
afterEach(() => { vi.useRealTimers(); });

describe('matBasseng og det delte Map-et', () => {
  it('legger turene fra en hentet tavle i det ene bassenget; tåler tomt og ugyldig; aldri unntak', () => {
    matBasseng([kall('SJ:1'), kall('SJ:2')], NÅ); expect([...DELT_BASSENG.keys()].sort()).toEqual(['SJ:1', 'SJ:2']);
    for (const ugyldig of [null, undefined, [], 'x', 5, [null], [{}]]) expect(() => matBasseng(ugyldig, NÅ)).not.toThrow(); expect(DELT_BASSENG.size).toBe(2);
  });
  it('samme Map i auto.js (Auto-reise leser det samme bassenget), og re-eksporten gir de samme funksjonene', () => {
    expect(auto.bassengInn).toBe(bassengInn); expect(auto.kandidatKall).toBe(kandidatKall); expect(auto.BASSENG_MS).toBe(BASSENG_MS);
    expect(fs.readFileSync('src/views/auto.js', 'utf8')).toMatch(/const _kandidatBasseng = DELT_BASSENG;/);
  });
  it('utløp og tak som før: sett for lenge siden eller ferdig tur fjernes; tavla først i kandidatKall', () => {
    matBasseng([kall('SJ:1', 3)], NÅ); expect(bassengUt(DELT_BASSENG, NÅ + 5 * MIN).size).toBe(0);   // turen er ferdig
    matBasseng([kall('SJ:2', 400)], NÅ); expect(bassengUt(DELT_BASSENG, NÅ + BASSENG_MS + 1).size).toBe(0); matBasseng([kall('SJ:3', 400)], NÅ);
    const tavle = [kall('SJ:9', 400)]; expect(kandidatKall(tavle, DELT_BASSENG, NÅ).map(c => c.serviceJourney.id)).toEqual(['SJ:9', 'SJ:3']); expect(BASSENG_MAKS).toBe(400);
  });
});

describe('entur-laget mater bassenget ved kilden (ingen nye kall)', () => {
  it('hentStoppAvganger fyller det delte bassenget med turene den fikk', async () => {
    svar = { data: { stopPlace: { name: 'Bogerud', estimatedCalls: [kall('SJ:A'), kall('SJ:B')] } } };
    const sp = await hentStoppAvganger('NSR:StopPlace:1', 10); expect(sp.name).toBe('Bogerud'); expect([...DELT_BASSENG.keys()].sort()).toEqual(['SJ:A', 'SJ:B']);
  });
  it('en feil eller tom henting gir ingen oppføringer og ingen unntak', async () => {
    svar = { data: { stopPlace: null } }; expect(await hentStoppAvganger('NSR:StopPlace:1', 10)).toBeNull(); expect(DELT_BASSENG.size).toBe(0);
  });
  it('kildetekst: begge avgangshentingene (tavla og stoppvisningen) mater bassenget', () => {
    const e = fs.readFileSync('src/api/entur.js', 'utf8'); expect(e.match(/matBasseng\(/g)).toHaveLength(2); expect(e).toMatch(/from '\.\/kandidatBasseng\.js'/);
  });
});
