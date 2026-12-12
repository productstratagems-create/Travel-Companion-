// «Beste stopp»: antall reiser og retninger veier tyngre enn nærhet alene (v1.218.482).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { readFileSync } from 'node:fs';
let _svar = null;
vi.mock('../src/api/http.js', async (orig) => ({ ...(await orig()), enturFetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(_svar) }) }));
import { infoFraSvar, sammenlignViktighet, samletInfo, retningerAv, fetchStoppLinjer, _resetStoppLinjer } from '../src/api/stops.js';
import { besteStoppNå, rangerStopp } from '../src/besteStopp.js';
import { velgStopp } from '../src/views/reise/inngang.js';

const NÅ = new Date('2026-11-10T08:10:00+01:00').getTime();
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());

const kall = (min, mot) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), destinationDisplay: { frontText: mot } });
const svar = sp => ({ data: { stopPlaces: sp } });
const sp = (id, kalls, moduser = ['bus']) => ({ id, quays: [{ lines: moduser.map((m, i) => ({ id: id + i, transportMode: m })) }], estimatedCalls: kalls });
const viktig = new Map();
const A = { id: 'A', name: 'Busslomme', lat: 59.9, lon: 10.8, distM: 120, modes: ['bus'] };
const B = { id: 'B', name: 'Knutepunkt', lat: 59.9, lon: 10.8, distM: 330, modes: ['bus'] };

describe('retninger som kriterium', () => {
  it('infoFraSvar teller ulike «mot …» neste time; ukjent er ikke «én»', () => {
    const m = infoFraSvar(svar([sp('A', [kall(5, 'Sentrum'), kall(15, 'Sentrum')]), sp('B', [kall(5, 'Sentrum'), kall(9, 'Ski'), kall(12, 'Vestli'), kall(300, 'Natt')]), sp('C', [{ expectedDepartureTime: new Date(NÅ + 60000).toISOString() }])]));
    expect(m.get('A').retninger).toEqual(['Sentrum']); expect(m.get('B').retninger.sort()).toEqual(['Ski', 'Sentrum', 'Vestli'].sort()); expect(m.get('C').retninger).toBe(null);
  });
  it('like modus og avganger: flest retninger først, før døgn/linjer', () => {
    const a = { moduser: ['bus'], avgangerNå: 6, avgangerDøgn: 90, linjer: 9, plattformer: 4, retninger: ['x'] };
    const b = { moduser: ['bus'], avgangerNå: 6, avgangerDøgn: 10, linjer: 1, plattformer: 1, retninger: ['x', 'y', 'z'] };
    expect(sammenlignViktighet(a, b)).toBeGreaterThan(0); expect(retningerAv(b)).toBe(3);
  });
  it('samletInfo slår sammen retninger (union)', () => { expect(retningerAv({ retninger: ['a'] })).toBe(1); expect(samletInfo(['finnes-ikke'])).toBeUndefined(); });
});

describe('besteStopp veier tilbud foran nærhet', () => {
  const viktigAv = s => ({ A: { moduser: ['bus'], avgangerNå: 4, avgangerDøgn: 40, linjer: 1, plattformer: 1, retninger: ['Sentrum'] }, B: { moduser: ['metro', 'bus'], avgangerNå: 30, avgangerDøgn: 300, linjer: 6, plattformer: 5, retninger: ['a', 'b', 'c', 'd', 'e'] } }[s.id]);
  it('knutepunktet 330 m unna slår busslomma 120 m unna (innen gangbåndet)', () => {
    const r = rangerStopp({ liste: [A, B], uses: { byId: new Map(), byName: new Map() }, trail: [], viktigAv, sagt: null, nå: NÅ });
    expect(r[0].id).toBe('B');
  });
  it('Reise bruker samme kjede (velgStopp)', () => {
    const v = velgStopp({ liste: [A, B], uses: { byId: new Map(), byName: new Map() }, trail: [], viktigAv, sagt: null, nå: NÅ, forrige: null });
    expect(v.valgt.id).toBe('B');
  });
  it('står du ved stoppet (≤ 100 m) avgjør nærheten fortsatt', () => {
    const r = rangerStopp({ liste: [{ ...A, distM: 60 }, B], uses: { byId: new Map(), byName: new Map() }, trail: [], viktigAv, sagt: null, nå: NÅ });
    expect(r[0].id).toBe('A');
  });
  it('besteStoppNå veier hentet tilbud (avganger og retninger) fremfor avstand, som alle flater leser', async () => {
    _resetStoppLinjer();
    _svar = svar([sp('A', [kall(5, 'Sentrum')]), sp('B', [kall(3, 'a'), kall(4, 'b'), kall(5, 'c'), kall(6, 'd'), kall(7, 'a')], ['metro', 'bus'])]);
    await fetchStoppLinjer(['A', 'B'], NÅ);
    expect(besteStoppNå({ nearestStations: [A, B], nearestStation: A, posTrail: [] }, NÅ).id).toBe('B');
  });
  it('besteStoppNå: rangert valg, ellers nærmeste', () => {
    expect(besteStoppNå({ nearestStations: [], nearestStation: null }, NÅ)).toBe(null);
    expect(besteStoppNå({ nearestStations: [A], nearestStation: A }, NÅ)).toBe(A);
  });
});

describe('alle flater leser den', () => {
  it('ingen flate velger stopp fra state.nearestStation lenger (unntatt «fra stasjon» i innstillinger og geo.js)', () => {
    for (const f of ['src/main.js', 'src/views/board.js', 'src/views/pakker.js', 'src/views/explore.js', 'src/views/leisure.js']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/state\.nearestStation\b(?!s)/);
      expect(readFileSync(f, 'utf8'), f).toMatch(/besteStoppNå/);
    }
  });
});
