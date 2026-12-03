// Reise starter en reise via eksisterende doBoard, men blir i Reise (valgfri `skjerm`) og rører ikke Rutes rute. Uten opt er oppførselen uendret (Underveis).
import { describe, it, expect, vi, beforeEach } from 'vitest';
const kall = { show: [], track: 0, settRute: [] };
vi.mock('../../src/ui/nav.js', () => ({ show: v => { kall.show.push(v); }, oppdaterNav: () => {} }));
vi.mock('../../src/views/track.js', () => ({ buildTrackBar: () => {}, startTracking: () => { kall.track++; }, stopTracking: () => {} }));
vi.mock('../../src/views/board.js', () => ({ startBoard: () => {}, stopBoard: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ renderSelected: () => {}, startSelRefresh: () => {}, stopSelRefresh: () => {} }));
import { doBoard } from '../../src/journey.js';
import { state } from '../../src/state.js';

const T0 = Date.parse('2026-12-05T10:00:00Z'), iso = m => new Date(T0 + m * 60000).toISOString();
const stopp = (navn, id, m) => ({ quay: { stopPlace: { id, name: navn, latitude: 59.9, longitude: 10.7 } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
const avgang = () => ({ expectedDepartureTime: iso(5), aimedDepartureTime: iso(5), destinationDisplay: { frontText: 'Jernbanetorget' }, quay: { publicCode: 'B' }, serviceJourney: { id: 'SJ:1', line: { publicCode: '300', id: 'L:300', transportMode: 'bus', presentation: { colour: 'e60000', textColour: 'ffffff' } }, estimatedCalls: [stopp('Bogerud', 'NSR:StopPlace:1', 5), stopp('Helsfyr', 'NSR:StopPlace:2', 20), stopp('Jernbanetorget', 'NSR:StopPlace:3', 30)] } });
beforeEach(() => { kall.show = []; kall.track = 0; kall.settRute = []; state.sel = null; state.jny = null; window._settRute = r => kall.settRute.push(r); try { localStorage.clear(); } catch { /* */ } });

describe('doBoard med opt (Reise)', () => {
  it('starter reisen fra gitt avgang og dir, blir i Reise (v-reise), starter sporing, og endrer ikke Rutes rute', () => {
    doBoard({ c: avgang(), dir: { from: 'Bogerud', to: 'Jernbanetorget', key: 'reise' }, skjerm: 'v-reise' });
    expect(state.jny).toBeTruthy(); expect(state.jny.from).toBe('Bogerud'); expect(state.jny.dest).toBe('Jernbanetorget'); expect(state.jny.legs).toHaveLength(1); expect(state.jny.legs[0].fromStation).toBe('Bogerud'); expect(state.jny.legs[0].toStation).toBe('Jernbanetorget'); expect(state.jny.legs[0].lineCode).toBe('300');
    expect(kall.show).toEqual(['v-reise']); expect(kall.track).toBe(1); expect(kall.settRute).toEqual([]); expect(state.sel).toBeNull();
  });
  it('uten opt: uendret, doBoard leser state.sel og sender deg til Underveis (v-track)', () => {
    state.sel = { ...avgang(), _dir: { key: 'rute', from: 'Bogerud', to: 'Jernbanetorget' } };
    doBoard(); expect(state.jny).toBeTruthy(); expect(kall.show).toEqual(['v-track']); expect(kall.track).toBe(1);
  });
  it('uten avgang gjør doBoard ingenting (som før)', () => { doBoard(); expect(state.jny).toBeNull(); expect(kall.show).toEqual([]); doBoard({}); expect(state.jny).toBeNull(); });
});
