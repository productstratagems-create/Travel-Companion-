import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../src/state.js', () => ({
  state: {
    walkOvr: null, statLL: {}, homeLL: null, dIdx: 0, walkFromLL: null,
    nearestStation: null, nearestStations: [],
    posAsked: true, posAt: undefined, gpsError: null, posRejAt: undefined,
    posAcc: undefined, posTrail: [], posTrailLang: [],
  },
  intervals: { board: null, track: null, sel: null },
}));
vi.mock('../src/config.js', () => ({ default: { defaultWalkMinutes: 8, dirs: [{ key: 'out' }] } }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn() }));

import { gangTil, posGråNå } from '../src/geo.js';
import { posState, posGrå } from '../src/position.js';
import { whereLabel, stopHeadHtml } from '../src/views/auto.js';
import { state } from '../src/state.js';

/* S2-rettelsen (v1.218.615): grå posisjon = appen vet ikke godt nok hvor du er til å avgjøre
   om en avgang kan nås. Tre nivåer holdes fra hverandre: posisjonen finnes / er brukbar /
   avgangen er gjennomførbar. Grå ⇒ ukjent gjennomførbarhet: ingen gangtid som dømmer. */
const NOW = Date.UTC(2026, 11, 1, 20, 0, 0);
const STOPP = { lat: 59.8500, lon: 10.8300 };
const HER = { lat: 59.8494, lon: 10.8296 };

function sett(p) {
  Object.assign(state, { homeLL: HER, posAsked: true, posAt: NOW, gpsError: null, posRejAt: undefined, posAcc: 10, walkFromLL: null }, p);
}
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); });
afterEach(() => vi.useRealTimers());

describe('gangTil og grå posisjon', () => {
  const GRÅ = {
    gammel: { posAt: NOW - 90 * 1000 },
    'borte 10 min': { posAt: NOW - 10 * 60 * 1000 },
    'borte 2 t': { posAt: NOW - 2 * 3600 * 1000 },
    'ukjent alder': { posAt: undefined },
    avslått: { posAt: NOW - 3600 * 1000, gpsError: 'denied', posRejAt: NOW - 1000 },
  };
  for (const [navn, p] of Object.entries(GRÅ)) {
    it('«' + navn + '»: grå, og ingen gangtid som kan dømme rekker/ikke', () => {
      sett(p);
      expect(posGrå(posState({ homeLL: state.homeLL, posAt: state.posAt, gpsError: state.gpsError, rejAt: state.posRejAt, asked: true, acc: state.posAcc, now: NOW }))).toBe(true);
      expect(posGråNå()).toBe(true);
      expect(gangTil(STOPP)).toBe(null);
    });
  }
  it('fersk posisjon: gangtid som før', () => {
    sett({});
    expect(posGråNå()).toBe(false);
    const g = gangTil(STOPP);
    expect(g && Number.isFinite(g.mins)).toBe(true);
  });
  it('redusert presisjon (fersk, unøyaktig) er ikke grå: gangtid som før', () => {
    sett({ posAcc: 400 });
    expect(posGråNå()).toBe(false);
    expect(gangTil(STOPP)).not.toBe(null);
  });
  it('ingen posisjon: fortsatt ingen gangtid (uendret)', () => {
    sett({ homeLL: null, posAt: undefined, posAsked: false });
    expect(gangTil(STOPP)).toBe(null);
  });
  it('et valgt sted er ikke GPS: gangtid fra stedet gjelder selv om GPS er gammel', () => {
    sett({ posAt: NOW - 3600 * 1000, walkFromLL: { lat: 59.8496, lon: 10.8298 } });
    expect(gangTil(STOPP)).not.toBe(null);
  });
});

describe('overskriften sier ikke «du er ved» fra en grå posisjon', () => {
  it('grå: «nærmeste stopp», også når siste kjente posisjon er ved stoppet', () => {
    expect(whereLabel(false, null, 16, false, true)).toBe('nærmeste stopp');
  });
  it('fersk: «du er ved» som før', () => {
    expect(whereLabel(false, null, 16, false, false)).toBe('du er ved');
  });
});

describe('overskriften sier følgen, ikke målingen', () => {
  const stop = { id: 'NSR:StopPlace:1', name: 'Mortensrud', lat: 59.85, lon: 10.83, distM: 16 };
  it('grå: «kan ikke si hva du rekker» — og ingen sensor-setning', () => {
    sett({ posAt: NOW - 3600 * 1000 });
    const h = stopHeadHtml(stop, 0, false, { walkDist: 16, pos: { kind: 'gammel', label: 'posisjon 60 min gammel' } });
    expect(h).toContain('kan ikke si hva du rekker');
    expect(h).not.toContain('posisjon 60 min gammel');
  });
  it('valgt sted: gammel GPS er uten betydning, ingen slik setning', () => {
    sett({ posAt: NOW - 3600 * 1000, walkFromLL: { lat: 59.8496, lon: 10.8298 } });
    expect(stopHeadHtml(stop, 0, false, { walkMins: 2, pos: { kind: 'gammel', label: '' } })).not.toContain('kan ikke si');
  });
  it('fersk: ingen slik setning', () => {
    sett({});
    expect(stopHeadHtml(stop, 0, false, { walkMins: 5, pos: { kind: 'ok', label: '' } })).not.toContain('kan ikke si');
  });
  it('i fart: ingen slik setning (gangtid gjelder ikke da heller)', () => {
    sett({});
    expect(stopHeadHtml(stop, 0, false, { iFart: true, pos: { kind: 'gammel', label: '' } })).not.toContain('kan ikke si');
  });
});

describe('bindinger', () => {
  it('auto.js leser gråheten fra posGråNå, ikke en kopi', async () => {
    const { readFileSync } = await import('node:fs');
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const gråPos = posGråForDom\(\)/);
    expect(a).toMatch(/wH \? wH\.dist : null, fart \|\| gråPos\)\);/);   // hysteresen holder ikke «du er ved» fra grå posisjon
    expect(a).toMatch(/ikkeNærmest\(hodeStopp, _stops\(\)\), gråPos\)/);
  });
});

describe('perrongtid er også en gangtid fra posisjonen', () => {
  it('_perrongFor gir ingen perrongtid fra en grå posisjon', async () => {
    const { readFileSync } = await import('node:fs');
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/if \(!stopp \|\| !stopp\.id\) return null;\n  if \(posGråForDom\(\)\) return null;/);
  });
});
