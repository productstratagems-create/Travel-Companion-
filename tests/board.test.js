import { describe, it, expect, vi } from 'vitest';

// board.js pulls in Leaflet, maps and a lot of sibling views. Stub the heavy
// edges so the pure display helpers can be exercised on their own.
vi.mock('leaflet', () => ({ default: {} }));
// The real module reaches Leaflet, so it is stubbed — but SIDE_VEHICLE_MAX_PX
// is read at module scope to size the strip's clustering threshold, so the
// stub has to carry the real number or the clustering tests below measure a
// board nobody ships. mapIcons.test.js pins it to this same 38.
vi.mock('../src/ui/mapIcons.js', () => ({
  makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(),
  mapHalo: vi.fn(() => '#fff'), sideVehicleSvg: vi.fn(() => '<svg/>'),
  SIDE_VEHICLE_MAX_PX: 38,
}));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));

import { filterByModes, boardRows, dedupeDepartures, _headingDeg, _buildStrip, _stripSummary, _stripLabel,
  STRIP_LABEL_MAX,
  _platformState, _clusterTrains, _spreadCluster, _relaxPositions,
  _approachingVehicles, APPROACH_WINDOW_MS, _widenLo, _stopsReadable, _isolateLine, _corridorKey, CORRIDOR_MAX_M, _legCorridorStops, _journeyModesAllowed, _scrollRowIntoList, _corridorStyle, _interpolateVehiclePos, _interpolateOnPath,
  _nextPageAt, _mergePage, MAX_ROWS, _rowQuay, stopBoardExtras, _onwardStops, _stripGroups } from '../src/views/board.js';
import { measurePath } from '../src/ui/path.js';
import { haver } from '../src/geo.js';

const iso = (hh, mm, ss) => `2026-05-24T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}+02:00`;

// A trip-planner result: has _legs, so it takes the per-minute bucket path.
const trip = (depIso, arrIso, id) => ({
  expectedDepartureTime: depIso,
  _finalArrival: arrIso,
  _legs: [{ mode: 'metro', serviceJourney: { id } }],
  serviceJourney: { id },
});

// A departure-board result: no _legs.
const boardDep = (depIso, id) => ({
  expectedDepartureTime: depIso,
  serviceJourney: { id, line: { publicCode: '3', transportMode: 'metro' } },
});

const depTimes = rows => rows.map(r => r.c.expectedDepartureTime);
const ids = rows => rows.map(r => (r.c.serviceJourney || {}).id);

// Two patterns for the SAME boarding: the trip planner returns one per way of
// walking away at the far end, so they share a service journey and differ only
// in arrival. These are what dedupe exists to collapse.
const variant = (dep, arr, id, tag) => ({
  expectedDepartureTime: dep,
  _finalArrival: arr,
  _legs: [{ mode: 'metro', serviceJourney: { id } }],
  serviceJourney: { id },
  _tag: tag,
});
const tags = rows => rows.map(r => r.c._tag);

describe('dedupeDepartures — trip-planner results', () => {
  it('keeps the EARLIEST departure among variants of one journey, even if the later one arrives sooner', () => {
    // The regression: ranking by arrival let 10:05:55 evict 10:05:05.
    const out = dedupeDepartures([
      variant(iso(10, 5, 5),  iso(10, 40, 0), 'SJ:1', 'slow-but-first'),
      variant(iso(10, 5, 55), iso(10, 30, 0), 'SJ:1', 'fast-but-later'),
    ]);
    expect(out).toHaveLength(1);
    expect(tags(out)).toEqual(['slow-but-first']);
  });

  it('breaks a true tie (identical departure instant) by earliest arrival', () => {
    const out = dedupeDepartures([
      variant(iso(10, 5, 0), iso(10, 40, 0), 'SJ:1', 'slower'),
      variant(iso(10, 5, 0), iso(10, 30, 0), 'SJ:1', 'faster'),
    ]);
    expect(out).toHaveLength(1);
    expect(tags(out)).toEqual(['faster']);
  });

  // The reported bug, and the reason the key is an identity rather than a
  // clock minute: on a shared trunk two lines leave seconds apart, and the
  // minute bucket deleted one of them — usually the reader's next departure.
  it('keeps two DIFFERENT journeys that leave within the same minute', () => {
    const out = dedupeDepartures([
      trip(iso(10, 5, 5),  iso(10, 40, 0), 'SJ:line-3'),
      trip(iso(10, 5, 50), iso(10, 30, 0), 'SJ:line-2'),
    ]);
    expect(ids(out)).toEqual(['SJ:line-3', 'SJ:line-2']);
  });

  // Without an id there is no identity to key on, so the old minute bucket
  // still guards against a minute full of variations of one trip.
  it('falls back to the departure minute when the journey has no id', () => {
    const noId = (dep, arr) => ({
      expectedDepartureTime: dep, _finalArrival: arr,
      _legs: [{ mode: 'metro' }], serviceJourney: {},
    });
    const out = dedupeDepartures([noId(iso(10, 5, 5), iso(10, 40, 0)), noId(iso(10, 5, 55), iso(10, 30, 0))]);
    expect(out).toHaveLength(1);
    expect(depTimes(out)).toEqual([iso(10, 5, 5)]);
  });

  it('keeps departures that fall in different minutes', () => {
    const out = dedupeDepartures([
      trip(iso(10, 5, 30), iso(10, 40, 0), 'a'),
      trip(iso(10, 6, 30), iso(10, 41, 0), 'b'),
      trip(iso(10, 7, 30), iso(10, 42, 0), 'c'),
    ]);
    expect(ids(out)).toEqual(['a', 'b', 'c']);
  });

  it('returns rows sorted ascending by departure time regardless of input order', () => {
    const out = dedupeDepartures([
      trip(iso(10, 9, 0), iso(10, 45, 0), 'c'),
      trip(iso(10, 5, 0), iso(10, 40, 0), 'a'),
      trip(iso(10, 7, 0), iso(10, 42, 0), 'b'),
    ]);
    expect(ids(out)).toEqual(['a', 'b', 'c']);
  });

  it('does not drop an early departure that has no known arrival time', () => {
    const out = dedupeDepartures([
      { expectedDepartureTime: iso(10, 5, 5), _finalArrival: null, _legs: [{ mode: 'metro' }], serviceJourney: { id: 'SJ:1' } },
      variant(iso(10, 5, 55), iso(10, 30, 0), 'SJ:1', 'later-with-arrival'),
    ]);
    expect(ids(out)).toEqual(['SJ:1']);
    expect(depTimes(out)).toEqual([iso(10, 5, 5)]);
  });
});

describe('dedupeDepartures — departure-board results', () => {
  it('keeps distinct services that share a departure minute', () => {
    const out = dedupeDepartures([
      boardDep(iso(10, 5, 0), 'metro-3'),
      boardDep(iso(10, 5, 0), 'bus-37'),
    ]);
    expect(out).toHaveLength(2);
    expect(ids(out).sort()).toEqual(['bus-37', 'metro-3']);
  });

  it('merges exact duplicates of the same service journey', () => {
    const out = dedupeDepartures([
      boardDep(iso(10, 5, 0), 'metro-3'),
      boardDep(iso(10, 5, 0), 'metro-3'),
    ]);
    expect(out).toHaveLength(1);
  });

  it('keeps entries with no serviceJourney id distinct via their original index', () => {
    const out = dedupeDepartures([
      { expectedDepartureTime: iso(10, 5, 0) },
      { expectedDepartureTime: iso(10, 5, 0) },
    ]);
    expect(out).toHaveLength(2);
  });
});

describe('dedupeDepartures — edge cases', () => {
  it('handles an empty list', () => {
    expect(dedupeDepartures([])).toEqual([]);
  });

  it('handles null/undefined input', () => {
    expect(dedupeDepartures(null)).toEqual([]);
    expect(dedupeDepartures(undefined)).toEqual([]);
  });

  it('preserves the original index so callers can build stable row keys', () => {
    const out = dedupeDepartures([trip(iso(10, 5, 0), iso(10, 40, 0), 'a')]);
    expect(out[0]).toHaveProperty('origIdx', 0);
  });

  it('exposes departure times unmodified', () => {
    const out = dedupeDepartures([trip(iso(10, 5, 0), iso(10, 40, 0), 'a')]);
    expect(depTimes(out)).toEqual([iso(10, 5, 0)]);
  });
});

// ── Vehicle heading ─────────────────────────────────────────────────────────
// Pure, and wrong in a way that still looks plausible on a map if the
// longitude scaling is skipped — so it is worth pinning down numerically.
describe('_headingDeg', () => {
  const OSLO = 59.91;

  it('reads compass degrees clockwise from north', () => {
    expect(_headingDeg(OSLO, 10.75, OSLO + 0.01, 10.75)).toBeCloseTo(0, 5);    // north
    expect(_headingDeg(OSLO, 10.75, OSLO, 10.76)).toBeCloseTo(90, 5);          // east
    expect(_headingDeg(OSLO, 10.75, OSLO - 0.01, 10.75)).toBeCloseTo(180, 5);  // south
    expect(_headingDeg(OSLO, 10.75, OSLO, 10.74)).toBeCloseTo(270, 5);         // west
  });

  it('scales longitude by cos(lat) — the bug a screenshot would never show', () => {
    // Equal degree steps north and east. A degree of longitude is about half a
    // degree of latitude this far north, so the true bearing is well under 45.
    const h = _headingDeg(OSLO, 10.75, OSLO + 0.01, 10.76);
    expect(h).toBeGreaterThan(20);
    expect(h).toBeLessThan(30);
    // Without the cos(lat) term this would come out at exactly 45.
    expect(Math.abs(h - 45)).toBeGreaterThan(15);
  });

  it('is null for two identical points, so the symbol stays unrotated', () => {
    expect(_headingDeg(OSLO, 10.75, OSLO, 10.75)).toBeNull();
  });

  it('never returns a negative angle', () => {
    for (const [dLat, dLon] of [[1, -1], [-1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0]]) {
      const h = _headingDeg(OSLO, 10.75, OSLO + dLat * 0.01, 10.75 + dLon * 0.01);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(360);
    }
  });
});

// ── Corridor strip maths ────────────────────────────────────────────────────
const stopCall = (name, mins, base = Date.UTC(2026, 4, 24, 8, 0, 0)) => {
  const t = new Date(base + mins * 60000).toISOString();
  return { quay: { stopPlace: { name } }, aimedArrivalTime: t, expectedArrivalTime: t,
           aimedDepartureTime: t, expectedDepartureTime: t };
};
const BASE = Date.UTC(2026, 4, 24, 8, 0, 0);
// Five stops, two minutes apart, leaving the first at 08:00.
const RUN = ['Vestli', 'Grorud', 'Økern', 'Tøyen', 'Jernbanetorget'].map((n, i) => stopCall(n, i * 2));
const at = (mins) => BASE + mins * 60000;

describe('_platformState — three-valued, because "unknown" is not "no"', () => {
  const LL = { lat: 59.9139, lon: 10.7522 };
  const near = { lat: 59.9141, lon: 10.7524 };     // ~28 m away
  const far = { lat: 59.9180, lon: 10.7600 };      // ~600 m away

  it('is "at" when the operator says it arrived and not that it left', () => {
    expect(_platformState({ actualArrivalTime: '2026-05-24T08:00:00Z' }, null, LL)).toBe('at');
  });

  it('is "gone" once an actual departure is reported', () => {
    expect(_platformState({ actualArrivalTime: '2026-05-24T08:00:00Z',
                            actualDepartureTime: '2026-05-24T08:00:30Z' }, null, LL)).toBe('gone');
  });

  it('trusts an actual departure even with no arrival reported', () => {
    expect(_platformState({ actualDepartureTime: '2026-05-24T08:00:30Z' }, null, LL)).toBe('gone');
  });

  it('falls back to a measured position at the stop', () => {
    expect(_platformState({}, near, LL)).toBe('at');
  });

  it('never says "gone" from position alone — far away may mean not yet here', () => {
    expect(_platformState({}, far, LL)).toBeNull();
  });

  it('prefers the operator over the position when they disagree', () => {
    expect(_platformState({ actualDepartureTime: '2026-05-24T08:00:30Z' }, near, LL)).toBe('gone');
  });

  it('is null when nothing can establish it, so the caller says nothing', () => {
    expect(_platformState({}, null, LL)).toBeNull();
    expect(_platformState({ expectedDepartureTime: '2026-05-24T08:00:00Z' }, null, LL)).toBeNull();
    expect(_platformState({}, near, null)).toBeNull();
    expect(_platformState(null, near, LL)).toBeNull();
  });
});

describe('_clusterTrains', () => {
  const T = (pos, mins) => ({ pos, mins });

  it('leaves well-separated trains alone', () => {
    const c = _clusterTrains([T(0), T(2), T(4)], 1);
    expect(c).toHaveLength(3);
    expect(c.every(x => x.items.length === 1)).toBe(true);
  });

  it('absorbs anything closer than the separation into the running cluster', () => {
    const c = _clusterTrains([T(0), T(0.3), T(0.6), T(5)], 1);
    expect(c).toHaveLength(2);
    expect(c[0].items).toHaveLength(3);
    expect(c[1].items).toHaveLength(1);
  });

  it('anchors on the first member, so the caller picks which end survives', () => {
    // Soonest-first is how the strip calls it: the countdown kept is the one
    // still worth acting on.
    const c = _clusterTrains([T(-1, 2), T(-1.3, 5), T(-1.6, 8)], 1);
    expect(c).toHaveLength(1);
    expect(c[0].pos).toBe(-1);
    expect(c[0].items[0].mins).toBe(2);
  });

  it('never loses a train', () => {
    const trains = Array.from({ length: 12 }, (_, i) => T(i * 0.2, i));
    const c = _clusterTrains(trains, 1);
    expect(c.reduce((n, x) => n + x.items.length, 0)).toBe(12);
  });

  it('measures distance both ways, so order of sign does not matter', () => {
    expect(_clusterTrains([T(2), T(1.5)], 1)).toHaveLength(1);
    expect(_clusterTrains([T(1.5), T(2)], 1)).toHaveLength(1);
  });

  // Two glyphs that both say "1t" cannot be told apart, so standing them
  // apart says nothing and costs room. Reported: several "1t" labels side by
  // side that should have been one.
  it('merges anything wearing the same label, however far apart', () => {
    const label = (t) => (t.mins < 60 ? String(t.mins) : Math.floor(t.mins / 60) + 't');
    const c = _clusterTrains([T(0, 65), T(40, 70), T(80, 119), T(90, 300)], 5, label);
    expect(c).toHaveLength(2);
    expect(c[0].items.map(t => t.mins)).toEqual([65, 70, 119]);
    expect(c[1].items.map(t => t.mins)).toEqual([300]);
  });

  it('still keeps labels that differ apart when there is room', () => {
    const label = (t) => String(t.mins);
    const c = _clusterTrains([T(0, 9), T(40, 10)], 5, label);
    expect(c).toHaveLength(2);
  });

  // The measured failure: 47 min and 65 min merged at 0.058 axis units while
  // sitting 4.7 percentage points apart — most of a glyph — and 70 min was
  // left standing beside them. Which one led flipped as the minutes ticked.
  it('measures in the caller’s unit, so the same gap decides the same way', () => {
    const c = _clusterTrains([T(73.6, 47), T(68.9, 65), T(67.6, 70)], 6.13);
    expect(c).toHaveLength(1);
    expect(c[0].items[0].mins).toBe(47);
  });

  it('does nothing with a separation of zero, and copes with an empty list', () => {
    expect(_clusterTrains([T(0), T(0.1)], 0)).toHaveLength(2);
    expect(_clusterTrains([], 1)).toEqual([]);
    expect(_clusterTrains(null, 1)).toEqual([]);
  });
});

describe('_spreadCluster — opening a cluster has to separate its members', () => {
  const T = (pos, mins) => ({ pos, mins });

  it('spreads members a full separation apart', () => {
    const out = _spreadCluster([T(-1, 6), T(-1.1, 12), T(-1.2, 18)], 1);
    const gaps = out.slice(1).map((x, i) => x.pos - out[i].pos);
    gaps.forEach(g => expect(g).toBeCloseTo(1, 6));
  });

  it('keeps the group centred where the cluster sat', () => {
    const items = [T(-2, 6), T(-2.2, 12)];
    const mid = (items[0].pos + items[1].pos) / 2;
    const out = _spreadCluster(items, 1);
    expect((out[0].pos + out[1].pos) / 2).toBeCloseTo(mid, 6);
  });

  it('lays members out in axis order, not the order it was handed them', () => {
    // Clustering anchors soonest-first, so items arrive as 6, 12, 18 while
    // their positions run the other way. Spreading in that order put the
    // soonest departure left of a later one — backwards on an axis where time
    // decreases towards your stop.
    const items = [T(-1, 6), T(-1.1, 12), T(-1.2, 18)];
    const out = _spreadCluster(items, 1);
    expect(out.map(x => x.item.mins)).toEqual([18, 12, 6]);
    for (let i = 1; i < out.length; i++) expect(out[i].pos).toBeGreaterThan(out[i - 1].pos);
  });

  it('leaves a lone train exactly where it is', () => {
    expect(_spreadCluster([T(-3, 9)], 1)).toEqual([{ pos: -3, item: { pos: -3, mins: 9 } }]);
  });

  it('copes with an empty cluster', () => {
    expect(_spreadCluster([], 1)).toEqual([]);
  });

  it('never loses a member', () => {
    const items = Array.from({ length: 5 }, (_, i) => T(-1 - i * 0.05, i));
    expect(_spreadCluster(items, 1)).toHaveLength(5);
  });
});

describe('_relaxPositions — an overlapping glyph swallows the taps beneath it', () => {
  const G = (pos) => ({ pos });

  it('pushes apart anything closer than the separation', () => {
    const out = _relaxPositions([G(0), G(0.2), G(0.3)], 1, -10, 10);
    for (let i = 1; i < out.length; i++) {
      expect(out[i].pos - out[i - 1].pos).toBeGreaterThanOrEqual(1 - 1e-9);
    }
  });

  it('leaves well-spaced groups untouched', () => {
    const out = _relaxPositions([G(0), G(2), G(4)], 1, -10, 10);
    expect(out.map(g => g.pos)).toEqual([0, 2, 4]);
  });

  it('slides the run back rather than spilling past the end', () => {
    const out = _relaxPositions([G(-0.2), G(-0.1), G(0)], 1, -4, 0);
    expect(out[out.length - 1].pos).toBeLessThanOrEqual(0 + 1e-9);
    expect(out[0].pos).toBeGreaterThanOrEqual(-4 - 1e-9);
  });

  it('squeezes rather than spilling when the half is genuinely too small', () => {
    // Three glyphs needing 2 units of room in a 1-unit half.
    const out = _relaxPositions([G(-0.5), G(-0.4), G(-0.3)], 1, -1, 0);
    expect(out[0].pos).toBeGreaterThanOrEqual(-1 - 1e-9);
    expect(out).toHaveLength(3);
  });

  it('sorts by position and never loses a group', () => {
    const out = _relaxPositions([G(3), G(1), G(2)], 0.1, -10, 10);
    expect(out.map(g => g.pos)).toEqual([1, 2, 3]);
  });

  it('copes with an empty half', () => {
    expect(_relaxPositions([], 1, -1, 0)).toEqual([]);
  });
});

// ── The strip as a departure timeline ───────────────────────────────────────
describe('_buildStrip', () => {
  const LINE = { id: 'RUT:Line:5', publicCode: '5' };
  const DIR = { from: 'Grorud', to: 'Jernbanetorget' };
  const NOW = Date.UTC(2026, 4, 24, 8, 0, 0);
  const dep = (mins, id, line) => ({
    expectedDepartureTime: new Date(NOW + mins * 60000).toISOString(),
    destinationDisplay: { frontText: 'Jernbanetorget' },
    serviceJourney: { id, line: line || LINE, estimatedCalls: [] },
  });

  it('keeps the countdown the list row shows', () => {
    const s = _buildStrip([dep(6, 'a')], DIR, '5', NOW, new Map());
    expect(s.trains[0].mins).toBe(6);
  });

  it('truncates like the list does, not rounds', () => {
    const d = dep(0, 'a');
    d.expectedDepartureTime = new Date(NOW + 2 * 60000 + 40000).toISOString();
    expect(_buildStrip([d], DIR, '5', NOW, new Map()).trains[0].mins).toBe(2);
  });

  it('runs the axis from the horizon to your stop', () => {
    const s = _buildStrip([dep(15, 'a'), dep(30, 'b'), dep(60, 'c')], DIR, '5', NOW, new Map());
    // Sorted furthest first; the last one sits nearest your stop.
    expect(s.trains.map(t => t.mins)).toEqual([60, 30, 15]);
    expect(s.trains[0].pos).toBeCloseTo(-1, 6);      // at the horizon
    expect(s.trains[2].pos).toBeCloseTo(-0.25, 6);   // a quarter of an hour out
  });

  // The reported screen: one departure five hours out set the scale, and two,
  // seventeen and forty-seven minutes were squeezed between 73.6% and 85.5%
  // of the rail while 70% of it stood empty.
  it('does not let a far departure set the scale for the near ones', () => {
    const near = [dep(2, 'a'), dep(17, 'b'), dep(47, 'c')];
    const alone = _buildStrip(near, DIR, '5', NOW, new Map());
    const withFar = _buildStrip([...near, dep(310, 'f')], DIR, '5', NOW, new Map());
    const posOf = (s, m) => s.trains.find(t => t.mins === m).pos;
    [2, 17, 47].forEach(m => expect(posOf(withFar, m)).toBeCloseTo(posOf(alone, m), 9));
  });

  it('clamps everything past the horizon to one position, so it clusters', () => {
    const s = _buildStrip([dep(61, 'a'), dep(310, 'b'), dep(1400, 'c')], DIR, '5', NOW, new Map());
    expect(s.trains.map(t => t.pos)).toEqual([-1, -1, -1]);
  });

  it('keeps a departure just inside the horizon on the axis', () => {
    const s = _buildStrip([dep(59, 'a')], DIR, '5', NOW, new Map());
    expect(s.trains[0].pos).toBeCloseTo(-59 / 60, 6);
  });

  it('ignores other lines', () => {
    const other = dep(6, 'x', { id: 'RUT:Line:2', publicCode: '2' });
    expect(_buildStrip([other], DIR, '5', NOW, new Map()).trains).toHaveLength(0);
  });

  it('never lists the same journey twice', () => {
    const d = dep(6, 'same');
    expect(_buildStrip([d, d], DIR, '5', NOW, new Map()).trains).toHaveLength(1);
  });

  it('carries the origin, and copes with nothing to show', () => {
    expect(_buildStrip([], DIR, '5', NOW, new Map())).toEqual({ trains: [], from: 'Grorud' });
  });
});

describe('_stripSummary', () => {
  const D = (mins) => ({ trains: mins.map(m => ({ mins: m })), from: 'Økern' });

  /* SKREVET OM I v1.188.0. Den bandt HELE strengen med `toBe`, og falt da
   * setningen fikk en kildeopplysning bakpå — på bokstavene, ikke på
   * påstanden. Og fiksturen her er nettopp «ingenting er målt»: `D` lager
   * tog uten `live`, så stripa SKAL si «etter rutetid» for disse.
   *
   * Påstanden er at setningen teller avgangene og navngir den første. */
  it('counts the departures and names the soonest', () => {
    const t = _stripSummary(D([6, 12, 21]));
    expect(t).toContain('3 tog');
    expect(t).toContain('Økern');
    expect(t).toContain('neste om 6 min');
  });

  it('does not assume the list arrived sorted', () => {
    expect(_stripSummary(D([21, 6, 12]))).toContain('neste om 6 min');
  });

  it('says so plainly when there is nothing', () => {
    expect(_stripSummary(D([]))).toBe('Ingen avganger på linja nå');
    expect(_stripSummary(null)).toBe('Ingen avganger på linja nå');
  });

  it('falls back when the stop is unknown', () => {
    const t = _stripSummary({ trains: [{ mins: 4 }] });
    expect(t).toContain('1 tog på vei til stoppet ditt');
    expect(t).toContain('neste om 4 min');
  });
});

// ── Departures that have already gone ───────────────────────────────────────
//
// The board now asks the API for a two-minute lookback, so a train whose time
// has passed stays on screen instead of falling out at the next 20-second
// poll. That is the whole point: a train running a minute late is standing at
// the platform, and before this the app had already forgotten it.
describe('_buildStrip — the lookback window', () => {
  const LINE = { id: 'RUT:Line:5', publicCode: '5' };
  const DIR = { from: 'Grorud', to: 'Jernbanetorget' };
  const NOW = Date.UTC(2026, 4, 24, 8, 0, 0);
  const at = (mins, id, secs) => ({
    expectedDepartureTime: new Date(NOW + mins * 60000 + (secs || 0) * 1000).toISOString(),
    destinationDisplay: { frontText: 'Jernbanetorget' },
    serviceJourney: { id, line: LINE, estimatedCalls: [] },
  });
  const strip = (deps) => _buildStrip(deps, DIR, '5', NOW, new Map());

  it('keeps a departure that has already gone, rather than dropping it', () => {
    const s = strip([at(-2, 'gone'), at(4, 'next')]);
    expect(s.trains.map(t => t.id).sort()).toEqual(['gone', 'next']);
  });

  it('counts how long ago it went, in whole minutes', () => {
    expect(strip([at(-2, 'a')]).trains[0].ago).toBe(2);
    expect(strip([at(-1, 'a', -30)]).trains[0].ago).toBe(1);
    expect(strip([at(0, 'a', -30)]).trains[0].ago).toBe(0);
  });

  it('leaves ago null for a departure still to come, so the two states never blur', () => {
    // A signed countdown would collapse "due now" and "gone thirty seconds
    // ago" onto zero — the two things a person on a platform most needs told
    // apart.
    expect(strip([at(4, 'a')]).trains[0].ago).toBeNull();
    expect(strip([at(4, 'a')]).trains[0].departed).toBe(false);
    expect(strip([at(0, 'a', -1)]).trains[0].departed).toBe(true);
  });

  it('puts a departed train past your stop, and an upcoming one before it', () => {
    const s = strip([at(-1, 'gone'), at(4, 'next')]);
    const gone = s.trains.find(t => t.id === 'gone');
    const next = s.trains.find(t => t.id === 'next');
    expect(gone.pos).toBeGreaterThan(0);
    expect(next.pos).toBeLessThan(0);
  });

  // They deliberately share one position so _clusterTrains merges them into a
  // single glyph with a +N badge. Spreading them was tried and measured: the
  // rail's axis is not linear across your stop — the strip right of it maps
  // about 0.19 of the width onto an axis unit against ~0.82 on the left — so
  // three "separated" glyphs landed 6px apart at 414px, against a glyph
  // 46px wide at the time (38px since v1.65.0).
  // Overlapping glyphs swallow each other's taps.
  it('gives every departed train the same position, so they cluster', () => {
    const s = strip([at(-2, 'old'), at(-1, 'mid'), at(0, 'justnow', -5)]);
    const pos = s.trains.filter(t => t.departed).map(t => t.pos);
    expect(pos).toHaveLength(3);
    expect(new Set(pos).size).toBe(1);
    expect(pos[0]).toBe(0.5);   // _STRIP_GONE_AT
  });

  // Of the trains that have gone, the one that just went is the only one worth
  // a second look — so it must lead the cluster rather than whichever happened
  // to come first in the response.
  it('orders the departed most-recent-first, so the cluster leads with it', () => {
    const s = strip([at(-2, 'old'), at(0, 'justnow', -5), at(-1, 'mid')]);
    const gone = s.trains.filter(t => t.departed);
    expect(gone.map(t => t.id)).toEqual(['justnow', 'mid', 'old']);
  });
});

// ── Which trains belong on the map ──────────────────────────────────────────
//
// Reported: the board map showed trains that were not on or between the
// chosen stations. Two halves of one render disagreed — markers were placed
// across the service journey's ENTIRE run while the corridor was clipped to
// boarding→alighting. The board lists departures ~45 min out and a metro run
// is ~40, so most of that list had not left its terminus yet and every one
// was drawn parked there: measured at 281px from a 382px-wide map's corridor,
// all sixteen on the same point.
describe('_approachingVehicles', () => {
  const LINE = { id: 'RUT:Line:3', publicCode: '3' };
  const NOW = Date.UTC(2026, 4, 24, 8, 0, 0);
  const T = (mins) => new Date(NOW + mins * 60000).toISOString();

  // A run whose own first departure is `startMin` from now, calling at your
  // stop `depMin` from now.
  const dep = (depMin, startMin, id, line) => ({
    c: {
      expectedDepartureTime: T(depMin),
      destinationDisplay: { frontText: 'Jernbanetorget' },
      serviceJourney: {
        id, line: line || LINE,
        estimatedCalls: [0, 1, 2, 3].map(i => ({
          quay: { stopPlace: { name: 'S' + i, latitude: 59.86 + i * 0.01, longitude: 10.83 } },
          aimedArrivalTime: T(startMin + i * 10), expectedArrivalTime: T(startMin + i * 10),
          aimedDepartureTime: T(startMin + i * 10), expectedDepartureTime: T(startMin + i * 10),
        })),
      },
    },
  });
  const run = (deps) => _approachingVehicles(deps, '3', NOW, new Map());

  it('draws a train that is on its way to you', () => {
    expect(run([dep(8, -10, 'a')]).map(v => v.jid)).toEqual(['a']);
  });

  it('leaves out one still far up the line', () => {
    expect(run([dep(40, -2, 'a')])).toEqual([]);
    expect(APPROACH_WINDOW_MS).toBe(15 * 60_000);
  });

  // A train waiting at a terminus is genuinely there, and inside the window
  // that terminus is at most fifteen minutes of line behind you — which the
  // corridor is widened to hold. Excluding these emptied the map entirely
  // wherever the boarding stop is itself a terminus.
  it('keeps one waiting at a terminus inside the window', () => {
    expect(run([dep(10, 5, 'a')]).map(v => v.jid)).toEqual(['a']);
  });

  it('keeps one that has just left your stop — it is on your stretch', () => {
    expect(run([dep(-1, -20, 'a')]).map(v => v.jid)).toEqual(['a']);
  });

  it('ignores other lines and duplicate journeys', () => {
    const other = dep(5, -10, 'x', { id: 'RUT:Line:2', publicCode: '2' });
    expect(run([dep(5, -10, 'a'), other, dep(6, -10, 'a')]).map(v => v.jid)).toEqual(['a']);
  });

  it('carries a position for everything it returns, so the caller cannot draw a hole', () => {
    run([dep(8, -10, 'a')]).forEach(v => {
      expect(typeof v.pos.lat).toBe('number');
      expect(typeof v.pos.lon).toBe('number');
    });
  });

  it('returns nothing rather than throwing on junk', () => {
    expect(_approachingVehicles(null, '3', NOW, new Map())).toEqual([]);
    expect(run([{ c: {} }])).toEqual([]);
    expect(run([{ c: { serviceJourney: { line: LINE, estimatedCalls: [] } } }])).toEqual([]);
  });
});

describe('_widenLo — the corridor reaches back to the NEXT train', () => {
  // A line running due north, one stop every ~1.1 km.
  const stops = Array.from({ length: 15 }, (_, i) => ({ lat: 59.86 + i * 0.01, lon: 10.83 }));
  const at = (i) => ({ pos: { lat: stops[i].lat, lon: stops[i].lon } });

  // The reported bug, as one assertion. `vehicles` arrives soonest-first, so
  // the train at stop 8 is the one you would actually catch; the ones at 5
  // and 2 are behind it and used to drag the drawn line back with them. On a
  // five-line trunk that reached across the city for a two-minute ride.
  it('stops at the soonest train, ignoring the ones behind it', () => {
    expect(_widenLo(stops, 8, [at(8), at(5), at(2)])).toBe(8);
  });

  it('still reaches all the way back for a lone distant one — the bus case', () => {
    expect(_widenLo(stops, 8, [at(2)])).toBe(2);
  });

  it('leaves the corridor alone when the next train is already on it', () => {
    expect(_widenLo(stops, 5, [at(7), at(9)])).toBe(5);
  });

  it('is unchanged with nothing to draw', () => {
    expect(_widenLo(stops, 5, [])).toBe(5);
    expect(_widenLo(stops, 5, null)).toBe(5);
    expect(_widenLo(stops, 5, [{ pos: null }])).toBe(5);
    expect(_widenLo([{ lat: 59.9, lon: 10.7 }], 5, [at(0)])).toBe(5);
  });

  // Rounding to the NEAREST stop would put the train that widened the
  // corridor just off the end of it — and renderVehicleMarkers now declines
  // to draw anything that far off, so the map would come out empty.
  it('reaches the stop BEHIND the train, not the nearest one', () => {
    const justPast = { pos: { lat: stops[3].lat + 0.0009, lon: 10.83 } };  // nearest is 3
    expect(_widenLo(stops, 8, [justPast])).toBe(3);
    const nearlyThere = { pos: { lat: stops[4].lat - 0.0009, lon: 10.83 } }; // nearest is 4
    expect(_widenLo(stops, 8, [nearlyThere])).toBe(3);
  });
});

// ── Same stops in the same order means one piece of track ───────────────────
describe('_corridorKey', () => {
  const st = (id, name) => ({ id, name, lat: 59.9, lon: 10.7 });

  // The failure this replaces: the dedupe compared JSON of the decoded point
  // arrays. Five metro lines through one tunnel return five encoded
  // polylines that decode to five nearly-identical arrays, so nothing ever
  // matched and five identical orange strokes stacked into one fat band.
  it('is equal for lines calling at the same stops, whatever the geometry', () => {
    const a = [st('NSR:1', 'Nationaltheatret'), st('NSR:2', 'Majorstuen')];
    const b = [st('NSR:1', 'Nationaltheatret'), st('NSR:2', 'Majorstuen')];
    expect(_corridorKey(a)).toBe(_corridorKey(b));
  });

  it('differs the moment a line goes somewhere else', () => {
    const trunk = [st('NSR:1', 'A'), st('NSR:2', 'B')];
    expect(_corridorKey(trunk)).not.toBe(_corridorKey([st('NSR:1', 'A'), st('NSR:9', 'C')]));
    // Order is part of it: the same two stops the other way round is the
    // other direction, not the same corridor.
    expect(_corridorKey(trunk)).not.toBe(_corridorKey([st('NSR:2', 'B'), st('NSR:1', 'A')]));
  });

  it('falls back to the name, then the coordinate, when there is no id', () => {
    expect(_corridorKey([st('', 'Ryen')])).toBe('Ryen');
    expect(_corridorKey([{ lat: 59.9, lon: 10.7 }])).toBe('59.9,10.7');
    expect(_corridorKey([])).toBe('');
    expect(_corridorKey(null)).toBe('');
  });
});

describe('CORRIDOR_MAX_M', () => {
  // Doing a different job from snapDist (25/50 m): that asks whether a fix is
  // precise enough to put on the rail, this asks whether the train is on the
  // drawn stretch at all. A stop apart on a metro is about a kilometre, so
  // the two must not be near each other.
  it('is far larger than the snapping tolerance, and well under one stop', () => {
    expect(CORRIDOR_MAX_M).toBeGreaterThan(50);
    expect(CORRIDOR_MAX_M).toBeLessThan(1000);
  });
});

// ── Intermediate stops only when there is room to read them ─────────────────
describe('_stopsReadable', () => {
  // Evenly spaced along one axis, as the corridor is on screen.
  const row = (n, gap) => Array.from({ length: n }, (_, i) => ({ x: i * gap, y: 0 }));

  it('hides the beads when fifteen stops share a phone-width map', () => {
    // 382px of map, fourteen gaps — about 27px… but the corridor is fitted
    // with padding, so the real spacing is tighter than the map is wide.
    expect(_stopsReadable(row(15, 12))).toBe(false);
  });

  it('shows them once there is room', () => {
    expect(_stopsReadable(row(15, 40))).toBe(true);
  });

  it('uses the median, so one unusually close pair does not blank the rest', () => {
    const pts = row(9, 40);
    pts.splice(4, 0, { x: pts[4].x + 2, y: 0 });   // one near-duplicate stop
    expect(_stopsReadable(pts)).toBe(true);
  });

  it('says yes when there is nothing between the ends to crowd', () => {
    expect(_stopsReadable(row(2, 1))).toBe(true);
    expect(_stopsReadable([])).toBe(true);
    expect(_stopsReadable(null)).toBe(true);
  });

  it('measures in two dimensions, not just along x', () => {
    const diag = Array.from({ length: 15 }, (_, i) => ({ x: i * 30, y: i * 30 }));
    expect(_stopsReadable(diag)).toBe(true);          // ~42px apart
    expect(_stopsReadable(diag, 60)).toBe(false);
  });
});

// ── Flere linjer samtidig ───────────────────────────────────────────────────
//
// The line filter was radio while the departure list beneath it is filtered
// only by mode — so the list showed every line that takes you there and the
// strip above it showed one. On a route served by four lines you saw a
// quarter of your options with nothing saying so.
describe('_isolateLine', () => {
  const ALL = ['1', '2', '3'];

  // The change: this was a switch-off model, so getting down to one line on
  // the five-line metro trunk took four taps, and every pill read as "on"
  // at rest with nothing to suggest tapping did anything.
  it('shows only the line you tapped', () => {
    expect([..._isolateLine(new Set(), '2', ALL)]).toEqual(['2']);
    expect([..._isolateLine(new Set(['1']), '2', ALL)]).toEqual(['2']);
  });

  // An empty set means ALL everywhere that reads the filter, so this is the
  // way back — and it is one tap, not four.
  it('brings them all back on the second tap', () => {
    expect(_isolateLine(new Set(['2']), '2', ALL).size).toBe(0);
  });

  // The way back is tapping the line that is ALONE, not any line that
  // happens to be in the selection — otherwise a stored multi-line filter
  // would clear itself on the first tap instead of isolating.
  it('isolates rather than clearing when the tapped line is not alone', () => {
    expect([..._isolateLine(new Set(['1', '2']), '1', ALL)]).toEqual(['1']);
  });

  it('never represents "none of them"', () => {
    let cur = new Set();
    ALL.forEach(c => { cur = _isolateLine(cur, c, ALL); expect(cur.size).toBe(1); });
  });

  it('ignores a code that is not on this route', () => {
    expect(_isolateLine(new Set(['1']), '9', ALL)).toEqual(new Set(['1']));
  });

  // Isolating the only line is not a filter, and marking it as one would dim
  // every other pill on a route that has none.
  it('leaves a one-line route unfiltered', () => {
    expect(_isolateLine(new Set(), '1', ['1']).size).toBe(0);
  });
});

describe('_buildStrip — several lines on one axis', () => {
  const NOW = Date.UTC(2026, 4, 24, 8, 0, 0);
  const DIR = { from: 'Grorud', to: 'Jernbanetorget' };
  const line = (code, colour) => ({ id: 'RUT:Line:' + code, publicCode: code, presentation: { colour } });
  const dep = (mins, id, code, colour) => ({
    expectedDepartureTime: new Date(NOW + mins * 60000).toISOString(),
    destinationDisplay: { frontText: 'Jernbanetorget' },
    serviceJourney: { id, line: line(code, colour), estimatedCalls: [] },
  });
  const deps = [dep(4, 'a', '3', 'f5a000'), dep(7, 'b', '5', '00b9f2'), dep(11, 'c', '3', 'f5a000')];

  it('shows every line that is on, interleaved by time', () => {
    const s = _buildStrip(deps, DIR, new Set(), NOW, new Map());
    expect(s.trains.map(t => t.mins)).toEqual([11, 7, 4]);   // furthest first, as the axis runs
    expect(s.trains.map(t => t.line).sort()).toEqual(['3', '3', '5']);
  });

  it('gives each train its own line colour, so a glyph says which line it is', () => {
    const s = _buildStrip(deps, DIR, new Set(), NOW, new Map());
    expect(s.trains.find(t => t.line === '5').colour).toBe('#00b9f2');
    expect(s.trains.find(t => t.line === '3').colour).toBe('#f5a000');
  });

  it('drops a line that has been switched off', () => {
    const s = _buildStrip(deps, DIR, new Set(['3']), NOW, new Map());
    expect(s.trains.map(t => t.line)).toEqual(['3', '3']);
  });

  // The old single-code form is still what the unit tests upstream pass.
  it('still accepts a single line code', () => {
    expect(_buildStrip(deps, DIR, '5', NOW, new Map()).trains.map(t => t.line)).toEqual(['5']);
  });
});

// ── Hele reisen, også over bytte ────────────────────────────────────────────
//
// The board map built its whole corridor from the departure's serviceJourney,
// which adaptTripPattern sets to the FIRST leg. On Mortensrud → Frognerseteren
// that drew as far as the interchange and stopped — and findStopIdx, unable to
// find the real destination among leg one's stops, fell back to the nearest
// point and landed there too.
describe('_legCorridorStops', () => {
  const NAMES = ['Mortensrud', 'Bøler', 'Helsfyr', 'Stortinget', 'Majorstuen', 'Frognerseteren'];
  const call = (i) => ({ quay: { stopPlace: { name: NAMES[i], latitude: 59.86 + i * 0.01, longitude: 10.83 - i * 0.01 } } });
  const leg = (fromI, toI, callIdx) => ({
    fromPlace: { name: NAMES[fromI], latitude: 59.86 + fromI * 0.01, longitude: 10.83 - fromI * 0.01 },
    toPlace:   { name: NAMES[toI],   latitude: 59.86 + toI * 0.01,   longitude: 10.83 - toI * 0.01 },
    serviceJourney: { estimatedCalls: callIdx.map(call) },
  });

  it('clips a leg to its own ends, not the journey’s', () => {
    // Leg one runs Mortensrud→Stortinget on a service that continues further.
    const l = leg(0, 3, [0, 1, 2, 3, 4]);
    expect(_legCorridorStops(l).map(s => s.name)).toEqual(
      ['Mortensrud', 'Bøler', 'Helsfyr', 'Stortinget']);
  });

  it('gives the second leg the stops the first one never had', () => {
    const l2 = leg(3, 5, [3, 4, 5]);
    const names = _legCorridorStops(l2).map(s => s.name);
    expect(names[0]).toBe('Stortinget');
    expect(names).toContain('Frognerseteren');
  });

  it('falls back to coordinates when the name does not match a stop', () => {
    const l = leg(0, 3, [0, 1, 2, 3]);
    l.toPlace = { name: 'Et sted uten treff', latitude: 59.88, longitude: 10.81 };
    expect(_legCorridorStops(l).map(s => s.name)).toContain('Helsfyr');
  });

  it('returns nothing rather than throwing when there is no leg to clip', () => {
    expect(_legCorridorStops(null)).toEqual([]);
    expect(_legCorridorStops({})).toEqual([]);
    expect(_legCorridorStops({ serviceJourney: { estimatedCalls: [call(0)] } })).toEqual([]);
  });

  // The bug in one assertion: a two-leg journey has to yield two corridors,
  // and the second must reach the destination.
  it('covers the destination across a change, which one leg alone cannot', () => {
    const legs = [leg(0, 3, [0, 1, 2, 3]), leg(3, 5, [3, 4, 5])];
    const all = legs.flatMap(l => _legCorridorStops(l).map(s => s.name));
    expect(all).toContain('Mortensrud');
    expect(all).toContain('Frognerseteren');
    // Leg one alone stops at the interchange — that was the whole map.
    expect(_legCorridorStops(legs[0]).map(s => s.name)).not.toContain('Frognerseteren');
  });
});

// ── Modusfiltrene ser hele reisen ───────────────────────────────────────────
//
// _depMode returns the FIRST leg's mode, and the pills filtered on it. So a
// journey that is metro then bus counted as metro alone: switching Buss off
// left all sixteen rows standing, and switching T-bane off removed every one.
describe('_journeyModesAllowed', () => {
  const ALL = ['metro', 'tram', 'bus', 'rail'];

  it('shows a single-mode journey when its mode is on', () => {
    expect(_journeyModesAllowed(['metro'], ALL)).toBe(true);
    expect(_journeyModesAllowed(['metro'], ['tram', 'bus', 'rail'])).toBe(false);
  });

  // The reported case, both directions.
  it('hides a metro-and-bus journey when either mode is switched off', () => {
    expect(_journeyModesAllowed(['metro', 'bus'], ALL)).toBe(true);
    expect(_journeyModesAllowed(['metro', 'bus'], ['metro', 'tram', 'rail'])).toBe(false);
    expect(_journeyModesAllowed(['metro', 'bus'], ['tram', 'bus', 'rail'])).toBe(false);
  });

  it('does not hide a journey whose modes are unknown', () => {
    expect(_journeyModesAllowed([], ALL)).toBe(true);
    expect(_journeyModesAllowed(null, ALL)).toBe(true);
  });

  it('hides everything when nothing is on', () => {
    expect(_journeyModesAllowed(['metro'], [])).toBe(false);
    expect(_journeyModesAllowed(['metro'], null)).toBe(false);
  });
});

// ── Trykk på en perle skal treffe raden ─────────────────────────────────────
//
// The target was computed from row.offsetTop, which is relative to the
// nearest POSITIONED ancestor. #dep-list is position:static, so offsetParent
// was BODY and every target was off by the distance from the top of the page
// down to the list — measured at 418px. The row got highlighted off-screen.
describe('_scrollRowIntoList', () => {
  const LIST = { top: 418, height: 318 };
  const CLIENT = 318, SCROLL = 1280;
  const row = (topOnScreen, height) => ({ top: topOnScreen, height: height == null ? 80 : height });

  it('leaves the first row alone — centring it would mean scrolling above the top', () => {
    // Its true offset in the list is 0; offsetTop would have said 418.
    expect(_scrollRowIntoList(LIST, row(418), 0, CLIENT, SCROLL)).toBe(0);
  });

  it('centres a row further down', () => {
    // 600px into the content, list scrolled to 0 → 600 - (318-80)/2 = 481.
    expect(_scrollRowIntoList(LIST, row(418 + 600), 0, CLIENT, SCROLL)).toBe(481);
  });

  it('accounts for where the list is already scrolled to', () => {
    // Same row, but the list has already moved 200px: on screen it sits 200
    // higher, and the answer must not move with it.
    expect(_scrollRowIntoList(LIST, row(418 + 400), 200, CLIENT, SCROLL)).toBe(481);
  });

  it('never scrolls past the end of the content', () => {
    expect(_scrollRowIntoList(LIST, row(418 + 1260), 0, CLIENT, SCROLL)).toBe(SCROLL - CLIENT);
  });

  it('copes with a list that does not scroll at all', () => {
    expect(_scrollRowIntoList(LIST, row(418), 0, 400, 400)).toBe(0);
    expect(_scrollRowIntoList(LIST, row(418), 0, CLIENT, 0)).toBe(0);
  });
});

// ── Korridorstil ────────────────────────────────────────────────────────────
//
// Three places built these two style objects by hand, and the loop drawing
// the non-primary lines spread the PRIMARY line's style over them. So the bus
// corridor came out solid and 4px whenever a metro line happened to have the
// soonest departure: the same bus, two thicknesses, depending on what else
// was selected.
// v1.175.0 REWROTE THESE, AND THE REASON MATTERS.
//
// They bound `weight: 2` and `dashArray: '1 7'` — the literal numbers. Those
// numbers were the REPORTED BUG: «Busslinjen har en veldig tynn og uleselig
// strek.» A test that pins the defect is a test that defends it, and this one
// would have had to be deleted to fix the screen.
//
// So they bind the CLAIM instead. The distinction between a bus and a train
// is real and stays; what changed is that it is no longer said with thinness
// and transparency, which read as «unimportant» rather than «uncertain».
describe('_corridorStyle', () => {
  it('draws a bus dashed, and a rail mode solid', () => {
    expect(_corridorStyle('bus', '#e5006d').dashArray).toBeTruthy();
    ['metro', 'tram', 'rail'].forEach(m => {
      expect(_corridorStyle(m, '#f5a000').dashArray, m).toBeUndefined();
    });
  });

  /* THE PAYLOAD. The second line on the board is the other line you chose,
   * and it is drawn at the same strength as the first. */
  it('never draws a bus weaker than a rail line', () => {
    const bus = _corridorStyle('bus', '#e5006d');
    const rail = _corridorStyle('metro', '#f5a000');
    expect(bus.weight).toBe(rail.weight);
    expect(bus.opacity).toBe(rail.opacity);
    expect(bus.lineCap).toBe(rail.lineCap);   // round in both — it was in one
  });

  it('passes the colour through untouched', () => {
    expect(_corridorStyle('bus', '#e5006d').color).toBe('#e5006d');
  });

  // The bug in one line: the style must come from the mode it is given, never
  // from whichever line happened to be drawn first.
  it('depends on nothing but the mode it is handed', () => {
    expect(_corridorStyle('bus', '#000')).toEqual(_corridorStyle('bus', '#000'));
    expect(_corridorStyle('bus', '#000').dashArray)
      .not.toBe(_corridorStyle('metro', '#000').dashArray);
  });

  it('treats an unknown mode as rail rather than as a bus', () => {
    expect(_corridorStyle(undefined, '#000').dashArray).toBeUndefined();
  });

  /* A CHORD IS A GUESS, AND THAT IS THE AXIS THE OLD NUMBERS BELONGED ON.
   * Not bus versus rail — alignment versus chord. */
  it('spends less ink on a corridor it had to guess', () => {
    const exact = _corridorStyle('bus', '#000');
    const guess = _corridorStyle('bus', '#000', { exact: false });
    expect(guess.opacity).toBeLessThan(exact.opacity);
    // But still a real line. The guess is weaker, not invisible, and the
    // width is what carries readability at phone size.
    expect(guess.weight).toBe(exact.weight);
    expect(guess.opacity).toBeGreaterThan(0.5);
  });
});

// ── Vehicles on the drawn line ───────────────────────────────────────────────
//
// The same quarter-circle as tests/path.test.js: a chord between its ends
// misses the arc by R(1 − cos45°) ≈ 293 m, which is exactly how far a marker
// used to float from the track drawn beneath it.
const VR = 1000, VC = { lat: 59.9139, lon: 10.7522 };
const V_LAT = 111320, V_LON = 111320 * Math.cos(VC.lat * Math.PI / 180);
const vAt = deg => {
  const r = deg * Math.PI / 180;
  return [VC.lat + (VR * Math.cos(r)) / V_LAT, VC.lon + (VR * Math.sin(r)) / V_LON];
};
const VARC = [];
for (let d = 0; d <= 90; d += 5) VARC.push(vAt(d));
const VA = VARC[0], VB = VARC[VARC.length - 1];
const VCHORD_MID = { lat: (VA[0] + VB[0]) / 2, lon: (VA[1] + VB[1]) / 2 };

const T0 = Date.parse('2026-05-24T10:00:00+02:00');
const vCall = (ll, arrMs, depMs) => ({
  quay: { latitude: ll[0], longitude: ll[1] },
  aimedArrivalTime: new Date(arrMs).toISOString(),
  expectedArrivalTime: new Date(arrMs).toISOString(),
  aimedDepartureTime: new Date(depMs).toISOString(),
  expectedDepartureTime: new Date(depMs).toISOString(),
});
// Two stops, ten minutes apart: the ends of the arc.
const VCALLS = [vCall(VA, T0, T0), vCall(VB, T0 + 600000, T0 + 600000)];

describe('_interpolateOnPath', () => {
  it('puts the vehicle on the drawn line, not on the chord between platforms', () => {
    const mid = T0 + 300000;
    const onPath = _interpolateOnPath(VCALLS, mid, VARC);
    const onChord = _interpolateVehiclePos(VCALLS, mid);
    // What the old code answers, stated as a number so the size of the bug is
    // on the record: the chord midpoint, ~293 m from the track.
    expect(haver(onChord.lat, onChord.lon, VCHORD_MID.lat, VCHORD_MID.lon)).toBeLessThan(1);
    expect(haver(onChord.lat, onChord.lon, vAt(45)[0], vAt(45)[1])).toBeGreaterThan(250);
    // What it answers now: on the arc.
    expect(haver(onPath.lat, onPath.lon, vAt(45)[0], vAt(45)[1])).toBeLessThan(10);
    expect(haver(onPath.lat, onPath.lon, VCHORD_MID.lat, VCHORD_MID.lon)).toBeGreaterThan(250);
  });

  it('keeps the timetable semantics exactly — the ends, the wait, and the end of the run', () => {
    expect(haver(_interpolateOnPath(VCALLS, T0, VARC).lat, _interpolateOnPath(VCALLS, T0, VARC).lon,
      VA[0], VA[1])).toBeLessThan(1);
    expect(haver(_interpolateOnPath(VCALLS, T0 + 600000, VARC).lat,
      _interpolateOnPath(VCALLS, T0 + 600000, VARC).lon, VB[0], VB[1])).toBeLessThan(1);
    // Before the first departure it is parked; after the last arrival the run
    // is over and there is nothing to draw — same as before.
    expect(_interpolateOnPath(VCALLS, T0 - 60000, VARC)).not.toBeNull();
    expect(_interpolateOnPath(VCALLS, T0 + 600001, VARC)).toBeNull();
    expect(_interpolateVehiclePos(VCALLS, T0 + 600001)).toBeNull();
  });

  it('advances along the line and never doubles back', () => {
    let prev = -1;
    for (let f = 0; f <= 1.0001; f += 0.05) {
      const p = _interpolateOnPath(VCALLS, T0 + 600000 * f, VARC);
      const along = haver(VA[0], VA[1], p.lat, p.lon);
      expect(along).toBeGreaterThanOrEqual(prev - 1);
      prev = along;
    }
    // And it really travelled the arc, not the chord.
    expect(measurePath(VARC).total).toBeGreaterThan(haver(VA[0], VA[1], VB[0], VB[1]) + 150);
  });

  it('takes its heading from the line it is on', () => {
    const q = _interpolateOnPath(VCALLS, T0 + 150000, VARC);
    // A quarter of the way along, the tangent is 22.5° off the chord — which
    // is the direction the old marker pointed while sitting on the curve.
    expect(Math.abs(q.heading - 112.5)).toBeLessThan(5);
    expect(Math.abs(_interpolateVehiclePos(VCALLS, T0 + 150000).heading - 135)).toBeLessThan(3);
  });

  // The guarantee that makes this safe to ship: without geometry, nothing
  // changes at all. Asserted against the old function rather than literals.
  it('degrades to exactly the old answer with no usable path', () => {
    const t = T0 + 200000;
    const old = _interpolateVehiclePos(VCALLS, t);
    expect(_interpolateOnPath(VCALLS, t, null)).toEqual(old);
    expect(_interpolateOnPath(VCALLS, t, [])).toEqual(old);
    expect(_interpolateOnPath(VCALLS, t, [VA])).toEqual(old);
    // A path belonging to some other line entirely: the stops are nowhere
    // near it, so hanging the train on it would be worse than the chord.
    const elsewhere = [[60.5, 11.5], [60.6, 11.6]];
    expect(_interpolateOnPath(VCALLS, t, elsewhere)).toEqual(old);
  });

  it('has nothing to say about calls it cannot read, same as before', () => {
    expect(_interpolateOnPath(null, T0, VARC)).toBeNull();
    expect(_interpolateOnPath([], T0, VARC)).toBeNull();
    expect(_interpolateOnPath([VCALLS[0]], T0, VARC)).toBeNull();
  });
});

// ── Infinite scroll ─────────────────────────────────────────────────────────
const pdep = (iso, id) => ({ expectedDepartureTime: iso, serviceJourney: { id } });

describe('_nextPageAt', () => {
  // OTP has no page cursor, so the horizon IS the time — one minute past the
  // last departure held. Asking from the same instant returns the same page
  // forever, which is the loop this avoids.
  it('is one minute past the latest departure held', () => {
    const deps = [pdep(iso(10, 5, 0), 'a'), pdep(iso(10, 21, 0), 'c'), pdep(iso(10, 9, 0), 'b')];
    expect(_nextPageAt(deps)).toBe(Date.parse(iso(10, 21, 0)) + 60000);
  });

  it('has no horizon without departures, and does not produce NaN from junk', () => {
    expect(_nextPageAt([])).toBeNull();
    expect(_nextPageAt(null)).toBeNull();
    expect(_nextPageAt([{ expectedDepartureTime: 'tull' }])).toBeNull();
  });
});

describe('_mergePage', () => {
  const near = [pdep(iso(10, 5, 0), 'a'), pdep(iso(10, 9, 0), 'b')];

  it('adds what is new and says how much', () => {
    const r = _mergePage([], near, [pdep(iso(10, 25, 0), 'c'), pdep(iso(10, 31, 0), 'd')]);
    expect(r.added).toBe(2);
    expect(r.pages.map(c => c.serviceJourney.id)).toEqual(['c', 'd']);
  });

  it('ignores journeys already held, in the near window or an earlier page', () => {
    const r = _mergePage([pdep(iso(10, 25, 0), 'c')], near,
      [pdep(iso(10, 5, 0), 'a'), pdep(iso(10, 25, 0), 'c'), pdep(iso(10, 40, 0), 'e')]);
    expect(r.added).toBe(1);
    expect(r.pages.map(c => c.serviceJourney.id)).toEqual(['c', 'e']);
  });

  // A page that repeats what we have is how the end of the line announces
  // itself; without noticing it the list would ask forever.
  it('adds nothing when the page only repeats what is held', () => {
    expect(_mergePage([], near, near).added).toBe(0);
  });

  it('falls back to the departure time when a journey has no id', () => {
    const noId = { expectedDepartureTime: iso(10, 45, 0) };
    expect(_mergePage([], near, [noId, { ...noId }]).added).toBe(1);
  });

  it('survives an empty or missing page rather than throwing', () => {
    expect(_mergePage([], near, []).added).toBe(0);
    expect(_mergePage([], near, null).added).toBe(0);
  });
});

describe('the row cap', () => {
  // Set from measurement — the list is rebuilt at 1 Hz, and that is the cost
  // that decides how far scrolling can go.
  it('is a real number, comfortably above one screenful', () => {
    expect(MAX_ROWS).toBeGreaterThan(24);
    expect(MAX_ROWS).toBeLessThanOrEqual(120);
  });
});


// ── Which platform the row shows ───────────────────────────────────────────
//
// Reported: "du viser kun avganger fra ett av sporene (spor 2)". The board
// takes its platform from the TRIP PLANNER; the stop's own board carries the
// one the stop announces, and the realtime feed updates that one. At a
// terminus, where trains alternate between platforms, the two disagree — and
// sending someone to the wrong platform loses them the train.

const dep = (planned, sjId) => ({
  quay: { publicCode: planned },
  serviceJourney: sjId ? { id: sjId } : null,
});

describe('_rowQuay', () => {
  it('keeps the planned platform when the stop agrees', () => {
    const r = _rowQuay(dep('2', 'RUT:ServiceJourney:3-1'), { 'RUT:ServiceJourney:3-1': '2' });
    expect(r).toEqual({ quay: '2', changed: false });
  });

  // The reported case: the trip planner says 2, the stop says 1.
  it('shows the stop’s platform when they disagree, and says it changed', () => {
    const r = _rowQuay(dep('2', 'RUT:ServiceJourney:3-1'), { 'RUT:ServiceJourney:3-1': '1' });
    expect(r).toEqual({ quay: '1', changed: true });
  });

  // The one that would have switched the whole feature off in silence: the
  // realtime feed hands back a lowercase codespace where the trip planner
  // uses the NeTEx one. Match the raw strings and NOTHING lines up, which
  // reads as "these two never disagree" rather than as a bug.
  it('matches across the codespace casing the realtime feed uses', () => {
    const r = _rowQuay(dep('2', 'RUT:ServiceJourney:3-1'), { 'RUT:ServiceJourney:3-1': '1' });
    const lower = _rowQuay(dep('2', 'rut:ServiceJourney:3-1'), { 'RUT:ServiceJourney:3-1': '1' });
    expect(lower).toEqual(r);
    expect(lower.changed).toBe(true);
  });

  it('changes nothing for a journey the stop says nothing about', () => {
    expect(_rowQuay(dep('2', 'RUT:ServiceJourney:9'), { 'RUT:ServiceJourney:3-1': '1' }))
      .toEqual({ quay: '2', changed: false });
    expect(_rowQuay(dep('2', 'RUT:ServiceJourney:3-1'), null))
      .toEqual({ quay: '2', changed: false });
    expect(_rowQuay(dep('2', null), { 'x': '1' })).toEqual({ quay: '2', changed: false });
  });

  // An unlabelled platform is not a correction. Treating "?" as a
  // disagreement would tag every row on a stop whose board omits the field.
  it('never treats an unknown platform as a change', () => {
    expect(_rowQuay(dep('2', 'A'), { A: '?' })).toEqual({ quay: '2', changed: false });
  });

  // The stop is still the better answer when we had no plan at all — it just
  // is not a *change*, because there was nothing to change from.
  it('adopts the stop’s platform without crying change when we had none', () => {
    expect(_rowQuay(dep(undefined, 'A'), { A: '1' })).toEqual({ quay: '1', changed: false });
  });
});


// ── Departures the trip planner did not offer ──────────────────────────────
//
// Reported four times, ending with "slutt å filtrere bort avganger fra et
// spor". Nothing filtered by platform — we were asking the wrong question.
// `numTripPatterns:12` came back with 10, so OTP was not truncated by us; it
// simply does not offer every departure as a journey. The stop board is the
// other question: everything that leaves.

const sbCall = (code, front, mins, quay, jid) => ({
  expectedDepartureTime: new Date(Date.UTC(2026, 4, 26, 7, mins, 0)).toISOString(),
  destinationDisplay: { frontText: front },
  quay: { publicCode: quay },
  serviceJourney: { id: jid, line: { publicCode: code, transportMode: 'metro' } },
});
const tripDep = (code, front, jid) => ({
  serviceJourney: { id: jid },
  _legs: [{ line: { publicCode: code }, fromEstimatedCall: { destinationDisplay: { frontText: front } } }],
});
const SB0 = Date.UTC(2026, 4, 26, 7, 0, 0);

describe('stopBoardExtras', () => {
  const ours = [tripDep('3', 'Jernbanetorget', 'RUT:ServiceJourney:3-1')];

  it('puts back a departure the stop has and the journey search did not', () => {
    const out = stopBoardExtras(ours, [sbCall('3', 'Jernbanetorget', 20, '1', 'RUT:ServiceJourney:3-2')], SB0);
    expect(out).toHaveLength(1);
    expect(out[0].quay.publicCode).toBe('1');
    expect(out[0]._fromStopBoard).toBe(true);
    // We know when it leaves. We do NOT know when it arrives, and inventing
    // that number would be worse than the omission it fixes.
    expect(out[0]._finalArrival).toBeNull();
  });

  it('never adds one we already have, whatever the codespace casing', () => {
    expect(stopBoardExtras(ours, [sbCall('3', 'Jernbanetorget', 20, '1', 'RUT:ServiceJourney:3-1')], SB0)).toEqual([]);
    expect(stopBoardExtras(ours, [sbCall('3', 'Jernbanetorget', 20, '1', 'rut:ServiceJourney:3-1')], SB0)).toEqual([]);
  });

  // The one mistake on this screen that actively sends someone backwards.
  it('refuses the same line running the other way', () => {
    expect(stopBoardExtras(ours, [sbCall('3', 'Mortensrud', 20, '1', 'RUT:ServiceJourney:3-9')], SB0)).toEqual([]);
  });

  it('refuses a line the results never had', () => {
    expect(stopBoardExtras(ours, [sbCall('4', 'Jernbanetorget', 20, '1', 'RUT:ServiceJourney:4-1')], SB0)).toEqual([]);
  });

  // The board looks two minutes back on purpose; older than that has gone,
  // and putting it back is not a fix.
  it('leaves what has already gone where it is', () => {
    expect(stopBoardExtras(ours, [sbCall('3', 'Jernbanetorget', -10, '1', 'RUT:ServiceJourney:3-5')], SB0)).toEqual([]);
    expect(stopBoardExtras(ours, [sbCall('3', 'Jernbanetorget', 1, '1', 'RUT:ServiceJourney:3-6')], SB0)).toHaveLength(1);
  });

  // With no results to take a direction from, every stop-board departure is a
  // coin flip on which way it goes.
  it('adds nothing when it has no direction to trust', () => {
    expect(stopBoardExtras([], [sbCall('3', 'Jernbanetorget', 20, '1', 'X')], SB0)).toEqual([]);
    expect(stopBoardExtras(ours, null, SB0)).toEqual([]);
  });
});

// ── The terminus, which is where this actually goes wrong ──────────────────
//
// Reported, and it is the clue that cracked it: "feilen opptrer kun på
// start/endestasjonen, som har to spor for samme retning. På neste stopp
// oppgir du alle avgangene, også de du mister sett fra Mortensrud."
//
// A front-text match was a fine proxy for "same direction" at a stop where a
// direction has one platform. A terminus is exactly where it stops being one:
// the second platform can run a short-turn, so every train on it carries a
// destination that appears nowhere in the trip planner's answer — and a guard
// written only to exclude the OPPOSITE direction excluded a whole platform.

// A journey that leaves at :mm and then calls at these stops, in order.
const sbJourney = (code, front, mins, quay, jid, stops) => ({
  expectedDepartureTime: new Date(Date.UTC(2026, 4, 26, 7, mins, 0)).toISOString(),
  destinationDisplay: { frontText: front },
  quay: { publicCode: quay },
  serviceJourney: {
    id: jid,
    line: { publicCode: code, transportMode: 'metro' },
    estimatedCalls: stops.map((nm, i) => ({
      quay: { stopPlace: { name: nm } },
      expectedArrivalTime: new Date(Date.UTC(2026, 4, 26, 7, mins + i, 0)).toISOString(),
    })),
  },
});
const tripJourney = (code, front, mins, jid, stops) => ({
  serviceJourney: { id: jid },
  _legs: [{
    line: { publicCode: code },
    fromEstimatedCall: {
      destinationDisplay: { frontText: front },
      expectedDepartureTime: new Date(Date.UTC(2026, 4, 26, 7, mins, 0)).toISOString(),
    },
    serviceJourney: {
      estimatedCalls: stops.map((nm, i) => ({
        quay: { stopPlace: { name: nm } },
        expectedArrivalTime: new Date(Date.UTC(2026, 4, 26, 7, mins + i, 0)).toISOString(),
      })),
    },
  }],
});

describe('stopBoardExtras at a terminus with two platforms one way', () => {
  // Platform 2 runs through to Nationaltheatret; platform 1 short-turns at
  // Helsfyr. Both leave Mortensrud towards town and share every stop as far
  // as Helsfyr — but only platform 2's destination is one the trip planner
  // ever named.
  const ours = [tripJourney('3', 'Nationaltheatret', 4, 'RUT:ServiceJourney:3-A',
    ['Ryen', 'Helsfyr', 'Jernbanetorget', 'Nationaltheatret'])];
  const shortTurn = sbJourney('3', 'Helsfyr', 6, '1', 'RUT:ServiceJourney:3-B',
    ['Ryen', 'Helsfyr']);
  // The return working: same line, same stop, leaving the other way.
  const backwards = sbJourney('3', 'Mortensrud', 7, '1', 'RUT:ServiceJourney:3-C',
    ['Skullerud', 'Bogerud']);

  it('puts back the other platform’s short-turn, whose destination we never named', () => {
    const out = stopBoardExtras(ours, [shortTurn], SB0);
    expect(out).toHaveLength(1);
    expect(out[0].quay.publicCode).toBe('1');
    expect(out[0]._fromStopBoard).toBe(true);
    // Still honest about what we do not know.
    expect(out[0]._finalArrival).toBe(null);
  });

  // The one mistake on this screen that actively sends someone backwards.
  it('still refuses the same line running the other way', () => {
    expect(stopBoardExtras(ours, [backwards], SB0)).toHaveLength(0);
  });

  it('takes the short-turn and leaves the return working, given both at once', () => {
    const out = stopBoardExtras(ours, [shortTurn, backwards], SB0);
    expect(out.map(o => o.serviceJourney.id)).toEqual(['RUT:ServiceJourney:3-B']);
  });

  // A line the reader is not being shown at all is not "our way" just because
  // it happens to pass through a stop ours also visits.
  it('does not admit a line that is not already on the board', () => {
    const other = sbJourney('4', 'Bergkrystallen', 6, '1', 'RUT:ServiceJourney:4-A',
      ['Ryen', 'Helsfyr']);
    expect(stopBoardExtras(ours, [other], SB0)).toHaveLength(0);
  });

  // "We cannot tell" must not be read as "not our direction" — the retry path
  // in fetchTrip asks without the optional fields and gets no onward calls.
  it('falls back to the front text when a journey carries no onward calls', () => {
    const bare = sbCall('3', 'Nationaltheatret', 6, '1', 'RUT:ServiceJourney:3-D');
    expect(stopBoardExtras(ours, [bare], SB0)).toHaveLength(1);
  });
});

describe('_onwardStops', () => {
  const sj = {
    estimatedCalls: [
      { quay: { stopPlace: { name: 'Mortensrud' } }, expectedArrivalTime: '2026-05-26T07:04:00.000Z' },
      { quay: { stopPlace: { name: 'Ryen' } },       expectedArrivalTime: '2026-05-26T07:08:00.000Z' },
    ],
  };
  const at = (h, m) => Date.UTC(2026, 4, 26, h, m, 0);

  // The stop you are standing at is not somewhere the train is going. Include
  // it and the return working shares a stop with every departure there is.
  it('excludes the call you are leaving from', () => {
    expect([..._onwardStops(sj, at(7, 4))]).toEqual(['Ryen']);
  });

  it('is empty rather than wrong when the journey carries no calls', () => {
    expect(_onwardStops(null, at(7, 4)).size).toBe(0);
    expect(_onwardStops({ estimatedCalls: [] }, at(7, 4)).size).toBe(0);
  });

  // Without a departure time there is no "after", so every stop on the line
  // would count as ahead of you — including the ones behind you, which is
  // exactly how the return working would sneak back onto the board. Not
  // knowing has to mean an empty answer, so the caller falls back.
  it('is empty when we do not know when it leaves', () => {
    expect(_onwardStops(sj, NaN).size).toBe(0);
    expect(_onwardStops(sj, undefined).size).toBe(0);
  });
});

// ── The strip's glyph says how long until it goes ───────────────────────
//
// The minutes, which is what the strip has always meant: the position says
// WHEN along the rail, and the label says the same thing as a number you can
// act on. v1.87.0 briefly put the line number here instead, on a misreading.
//
// The scale exists because the glyph is 30px wide. A bus body is 30px and the
// label is 11px mono — about 6.6px a character — so three characters is the
// ceiling. Raw minutes were unbounded, and since the search window became a
// full day a departure twenty hours out is a normal case: "1209" is 26px of
// ink, which is what was reported as "12411209".
describe('_stripLabel', () => {
  const lead = (over) => ({
    mins: 9, ago: null, line: '415', colour: '#e5006d',
    mode: 'bus', departed: false, id: 'a', ...over,
  });

  it('is the exact minutes under an hour', () => {
    expect(_stripLabel(lead({ mins: 9 }))).toBe('9');
    expect(_stripLabel(lead({ mins: 59 }))).toBe('59');
  });

  it('becomes hours from an hour, and days from a day', () => {
    expect(_stripLabel(lead({ mins: 60 }))).toBe('1 t');
    expect(_stripLabel(lead({ mins: 1209 }))).toBe('20t');   // the reported case
    expect(_stripLabel(lead({ mins: 1439 }))).toBe('23t');
    expect(_stripLabel(lead({ mins: 599 }))).toBe('9 t'); expect(_stripLabel(lead({ mins: 600 }))).toBe('10t');   // v1.218.724: «20 t» er 4 tegn, ikonet tar 3
    expect(_stripLabel(lead({ mins: 1440 }))).toBe('1d');
  });

  // Floored, not rounded: at this size the label is a marker, and "1t" for
  // ninety minutes is a promise the departure keeps. Rounding up would have
  // the glyph claim more time than there is.
  it('floors rather than rounds, so it never overstates the wait', () => {
    expect(_stripLabel(lead({ mins: 119 }))).toBe('1 t');
    expect(_stripLabel(lead({ mins: 90 }))).toBe('1 t');
  });

  // The two things a reader acts on without thinking.
  it('still says how long ago one left, and "nå"', () => {
    expect(_stripLabel(lead({ ago: 3, departed: true }))).toBe('-3');
    expect(_stripLabel(lead({ ago: 0, departed: true }))).toBe('nå');
    expect(_stripLabel(lead({ mins: 0 }))).toBe('nå');
  });

  // The whole reason the scale exists: three characters is what fits.
  it('never exceeds three characters, at any wait', () => {
    for (const m of [1, 9, 59, 60, 61, 599, 600, 1439, 1440, 2880, 10000]) {
      expect(_stripLabel(lead({ mins: m })).length, String(m))
        .toBeLessThanOrEqual(STRIP_LABEL_MAX);
    }
  });

  it('survives nothing at all, and rubbish minutes', () => {
    expect(_stripLabel(null)).toBe('');
    expect(_stripLabel(lead({ mins: NaN }))).toBe('nå');
  });
});

// The summary and the tooltip say the wait the way the row already does.
// "neste om 1209 min" is correct and unreadable; the row has said "20t 9m"
// since v1.21.
describe('_stripSummary and long waits', () => {
  const t = (mins) => ({ mins, ago: null, pos: -0.5, line: '415',
    colour: '#e5006d', mode: 'bus', departed: false, id: 'x' + mins });

  it('says hours once the wait passes an hour', () => {
    expect(_stripSummary({ trains: [t(1241), t(1209)], from: 'Storaas' }))
      .toContain('20 t 9 min');
    expect(_stripSummary({ trains: [t(1209)], from: 'Storaas' }))
      .not.toContain('1209 min');
  });

  it('leaves a short wait alone', () => {
    expect(_stripSummary({ trains: [t(9)], from: 'Ryen' })).toContain('9 min');
  });
});


// The unit test above proves _clusterTrains is right. It cannot prove the
// RENDERER hands it the right thing — and that is exactly what went wrong:
// positions in axis units, a separation in axis units, on an axis that is not
// linear. This is the seam where the hand-off itself is checked.
describe('_stripGroups — the hand-off, in one unit', () => {
  const T = (mins, id) => ({ id, mins, ago: null, departed: false, pos: -Math.min(1, mins / 60) });
  const at = (g, mins) => g.groups.find(x => x.items.some(i => i.mins === mins));

  // The reported screen, measured: 5t · 47 · 1t+1 · 2, with 47 standing left
  // of a later departure.
  it('lays the glyphs out in falling minutes, left to right', () => {
    const g = _stripGroups([T(2, 'a'), T(17, 'b'), T(47, 'c'), T(65, 'd'), T(70, 'e'), T(310, 'f')], 750);
    // Sooner is always further right. The reported screen broke exactly this:
    // 47 min stood LEFT of a departure an hour later.
    const byPos = g.groups.slice().sort((a, b) => a.pos - b.pos);
    const soonest = byPos.map(x => Math.min(...x.items.map(t => t.mins)));
    expect(soonest).toEqual([...soonest].sort((a, b) => b - a));
  });

  it('puts everything past the horizon in one glyph at the left end', () => {
    const g = _stripGroups([T(2, 'a'), T(65, 'd'), T(70, 'e'), T(310, 'f')], 750);
    const far = at(g, 310);
    expect(far.items.map(t => t.mins)).toEqual([65, 70, 310]);
    expect(far.pos).toBeLessThan(at(g, 2).pos);
  });

  it('separates every glyph by at least its own width', () => {
    const g = _stripGroups([T(2, 'a'), T(17, 'b'), T(47, 'c'), T(310, 'f')], 750);
    const sepPct = 100 * 46 / 750;
    const pos = g.groups.map(x => x.pos).sort((a, b) => a - b);
    for (let i = 1; i < pos.length; i++) expect(pos[i] - pos[i - 1]).toBeGreaterThanOrEqual(sepPct - 0.6);
  });

  // The shuffling, as a property: a far departure must not move the near ones.
  it('is unmoved by a departure beyond the horizon appearing', () => {
    const near = [T(2, 'a'), T(17, 'b'), T(47, 'c')];
    const before = _stripGroups(near, 750);
    const after = _stripGroups([...near, T(310, 'f')], 750);
    [2, 17, 47].forEach(m => expect(at(after, m).pos).toBeCloseTo(at(before, m).pos, 6));
  });
});


// ── The mode filter, and the one it silently stopped applying ────────────
//
// The guard means «if every mode is on, do not bother filtering». It was a
// literal 4, written when BOARD_MODES had four entries; v1.97.0 added `water`
// and left the 4 behind. Switching off exactly ONE mode therefore left four
// active, the guard read «all on», and the filter did nothing — the pill went
// dark and the list did not change.
//
// Found while building the step buttons on the detail screen, which promise
// to walk the list the reader saw. That promise is empty if the reader's
// filter was never applied.
describe('filterByModes', () => {
  const row = (mode) => ({ c: { serviceJourney: { line: { transportMode: mode } } } });
  const ALL = ['metro', 'tram', 'bus', 'rail', 'water'];
  const list = [row('metro'), row('bus'), row('water')];

  it('does nothing when every mode is on', () => {
    expect(filterByModes(list, ALL)).toEqual(list);
  });

  // THE CASE THAT WAS BROKEN. Four of five on, and the fifth must go.
  it('applies with exactly one mode switched off', () => {
    const on = ALL.filter(m => m !== 'bus');
    const out = filterByModes(list, on);
    expect(out.length).toBe(2);
    expect(out.map(r => r.c.serviceJourney.line.transportMode)).not.toContain('bus');
  });

  it('applies with several switched off', () => {
    expect(filterByModes(list, ['metro']).length).toBe(1);
  });

  it('keeps a row whose modes cannot be read', () => {
    const unknown = [{ c: {} }];
    expect(filterByModes(unknown, ['metro']).length).toBe(1);
  });

  it('survives a missing list or missing modes', () => {
    expect(filterByModes(null, ['metro'])).toEqual([]);
    expect(filterByModes(list, null).length).toBe(0);
  });
});

// The detail screen's step buttons walk THIS list, so it has to exist and be
// an array even before a board has been drawn.
describe('boardRows', () => {
  it('is an array before anything has been rendered', () => {
    expect(Array.isArray(boardRows())).toBe(true);
  });
});
