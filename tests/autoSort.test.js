/**
 * Sorting the auto-reise list by type.
 *
 * Asked for: T-bane, Ruter-buss, andre busser, tog — and inside each group,
 * the soonest departure first. The list had exactly one order before this
 * (auto.js: `.sort((a, b) => a.nextMs - b.nextMs)`), so the reader could not
 * choose, and a bus one minute away always outranked the metro they wanted.
 *
 * The hard part is NOT the ordering. It is that the app has no operator data
 * at all: boardGQL selects `line{id publicCode transportMode presentation}`
 * and nothing else — no authority, no operator, no transportSubmode. "Ruter"
 * is read from the NeTEx codespace prefix of `line.id`, which is already in
 * the answer. Every rule about that fallback is tested here.
 */
import { describe, it, expect } from 'vitest';
import { groupDirections, dirRank, dirModus, dirCmp, sortDirs, dirRows, quayLabel, nearbyAlternatives, RANKS, sortEndLabels, shouldShowSort } from '../src/views/auto.js';
import { NEAR_STOP_MAX_M } from '../src/geo.js';

const NOW = Date.UTC(2026, 4, 26, 15, 0, 0);
const at = (min) => new Date(NOW + min * 60000).toISOString();

/** A call the way the stop board actually delivers one. */
const call = (front, code, min, mode, lineId) => ({
  destinationDisplay: { frontText: front },
  expectedDepartureTime: at(min),
  serviceJourney: {
    id: code + ':' + min,
    line: {
      id: lineId === undefined ? 'RUT:Line:' + code : lineId,
      publicCode: code,
      transportMode: mode,
      presentation: { colour: 'f5a000' },
    },
    estimatedCalls: [],
  },
});

const names = (rows) => rows.map(d => d.frontText);

describe('the order before this change', () => {
  // The before picture. Without it the rest is an assertion, not a fix.
  it('is time alone — the metro you want sits last', () => {
    const out = groupDirections([
      call('Vestli', '5', 9, 'metro'),
      call('Helsfyr', '37', 2, 'bus'),
      call('Gardermoen', 'F4', 1, 'bus', 'VYX:Line:F4'),
      call('Lillestrøm', 'R14', 4, 'rail', 'NSB:Line:R14'),
    ], NOW);
    expect(names(out)).toEqual(['Gardermoen', 'Helsfyr', 'Lillestrøm', 'Vestli']);
  });
});

describe('dirRank', () => {
  const row = (mode, lineId) => ({ call: call('X', '1', 1, mode, lineId) });
  // The local operator is now told to the ranker rather than hardcoded. In
  // Oslo that is Ruter, and every assertion below is the Oslo case unchanged.
  const rank = (r) => dirRank(r, 'RUT:');

  it('puts the six groups in the order that was asked for', () => {
    expect(rank(row('metro'))).toBe(0);
    expect(rank(row('tram'))).toBe(1);
    expect(rank(row('bus', 'RUT:Line:37'))).toBe(2);
    expect(rank(row('bus', 'VYX:Line:F4'))).toBe(3);
    expect(rank(row('rail', 'NSB:Line:R14'))).toBe(4);
    // A boat is its own group now; it used to fall through to «ukjent».
    expect(rank(row('water'))).toBe(5);
    expect(RANKS[5].key).toBe('water');
  });

  // In Bergen the very same rows rank the other way round, which is the whole
  // point: the local network is the one that runs here.
  it('mirrors itself when the local operator is Skyss', () => {
    expect(dirRank(row('bus', 'SKY:Line:2'), 'SKY:')).toBe(2);
    expect(dirRank(row('bus', 'RUT:Line:37'), 'SKY:')).toBe(3);
  });

  // No local operator known — one bus, or a dead heat — is ONE bus group,
  // not a confident wrong split.
  it('puts every bus in one group when the local operator is unknown', () => {
    expect(dirRank(row('bus', 'RUT:Line:37'), null)).toBe(3);
    expect(dirRank(row('bus', 'SKY:Line:2'), null)).toBe(3);
  });

  // The three ways the split can be missing data. All fall DOWNWARDS
  // into "andre busser": a local bus sinking is survivable, a row vanishing
  // is not.
  it('falls to andre busser when the codespace is missing or unknown', () => {
    expect(rank(row('bus', null))).toBe(3);
    expect(rank(row('bus', ''))).toBe(3);
    expect(rank(row('bus', 'FLI:Line:1'))).toBe(3);
  });

  it('does not mistake a codespace that merely contains RUT', () => {
    expect(rank(row('bus', 'BRUT:Line:9'))).toBe(3);
  });

  it('survives a row with no call at all', () => {
    const unknown = RANKS.findIndex(r => r.key === 'ukjent');
    expect(rank({})).toBe(unknown);
    expect(rank(null)).toBe(unknown);
  });
});

describe('sortDirs', () => {
  const rows = () => groupDirections([
    call('Vestli', '5', 9, 'metro'),
    call('Helsfyr', '37', 2, 'bus'),
    call('Gardermoen', 'F4', 1, 'bus', 'VYX:Line:F4'),
    call('Lillestrøm', 'R14', 4, 'rail', 'NSB:Line:R14'),
  ], NOW);

  it('groups by type in the order asked for', () => {
    expect(names(sortDirs(rows(), false, 'RUT:')))
      .toEqual(['Vestli', 'Helsfyr', 'Gardermoen', 'Lillestrøm']);
  });

  // Half the request. Without this the groups are right and the rows inside
  // them are arbitrary, which on a platform is the half that matters.
  //
  // Reversed on purpose. groupDirections already sorts by time, so feeding
  // its output straight in leaves a stable sort with nothing to do and the
  // test passes even with the tie-break deleted — measured: that mutant
  // survived. The input has to disagree with the answer for the assertion to
  // mean anything.
  it('orders by soonest departure inside a group', () => {
    const rows = groupDirections([
      call('Helsfyr', '37', 8, 'bus'),
      call('Bogerud', '79', 3, 'bus'),
      call('Grorud', '31', 5, 'bus'),
    ], NOW).reverse();
    expect(names(rows)).toEqual(['Helsfyr', 'Grorud', 'Bogerud']);
    expect(names(sortDirs(rows, false, 'RUT:'))).toEqual(['Bogerud', 'Grorud', 'Helsfyr']);
  });


  it('does not touch the array it was given', () => {
    const before = rows();
    const copy = names(before);
    sortDirs(before, false, 'RUT:');
    expect(names(before)).toEqual(copy);
  });
});

describe('dirRows — the order and the index must agree', () => {
  const dirs = () => groupDirections([
    call('Vestli', '5', 9, 'metro'),
    call('Helsfyr', '37', 2, 'bus'),
    call('Gardermoen', 'F4', 1, 'bus', 'VYX:Line:F4'),
    call('Lillestrøm', 'R14', 4, 'rail', 'NSB:Line:R14'),
    call('Ljabru', '19', 6, 'tram'),
  ], NOW);

  // The one mistake here that would not look like a mistake: tapping "mot
  // Vestli" and getting the stops for a different direction. The screen reads
  // _dirs[data-i], so this invariant IS the click handler's correctness.
  it('leaves every index pointing at its own row', () => {
    const d = dirs();
    dirRows(d, false, null, 'RUT:').forEach(({ d: row, i }) => {
      expect(d[i]).toBe(row);
    });
  });

  it('sorts by type and drops nothing when nothing is filtered', () => {
    const out = dirRows(dirs(), false, null, 'RUT:');
    expect(out.map(x => x.d.frontText))
      .toEqual(['Vestli', 'Ljabru', 'Helsfyr', 'Gardermoen', 'Lillestrøm']);
  });

  // Filtering happens before sorting, and the indices must survive it — this
  // is where an index built after the filter would quietly go wrong.
  it('keeps indices right after a row is filtered out', () => {
    const d = dirs();
    const out = dirRows(d, false, row => row.frontText !== 'Helsfyr', 'RUT:');
    expect(out.map(x => x.d.frontText))
      .toEqual(['Vestli', 'Ljabru', 'Gardermoen', 'Lillestrøm']);
    out.forEach(({ d: row, i }) => expect(d[i]).toBe(row));
  });
});

// ── Reported from Skullerud, with a picture ───────────────────────────────
//
// The metro 3 and the bus 76 both say "Mortensrud", and the row carried both
// badges — reading "spor 1", the metro's platform, because the platform is
// taken from the soonest call. Someone taking the bus was sent to the metro
// track. It also makes sorting by type meaningless: a row that is two modes
// has no type to sort on.
describe('a row is one mode', () => {
  const q = (front, code, min, mode, quay) => ({
    destinationDisplay: { frontText: front },
    expectedDepartureTime: at(min),
    quay: { publicCode: quay, name: 'Skullerud ' + quay },
    serviceJourney: {
      id: code + ':' + min,
      line: { id: 'RUT:Line:' + code, publicCode: code, transportMode: mode, presentation: { colour: 'f5a000' } },
      estimatedCalls: [],
    },
  });

  it('splits a metro and a bus that share a front text', () => {
    const out = groupDirections([
      q('Mortensrud', '3', 3, 'metro', '1'),
      q('Mortensrud', '76', 10, 'bus', 'J'),
    ], NOW);
    expect(out).toHaveLength(2);
    expect(out.map(d => d.lines.map(l => l.code))).toEqual([['3'], ['76']]);
    // The point of splitting: each row can now name its own platform.
    expect(out.map(d => quayLabel(d.call))).toEqual(['spor 1', 'plattform J']);
  });

  // Asked for after the mode split: one row is one LINE. Two bus lines to the
  // same place are two rows, so each carries its own next departures.
  it('gives two lines of the same mode a row each', () => {
    const out = groupDirections([
      q('Helsfyr', '76', 3, 'bus', 'J'),
      q('Helsfyr', '79', 6, 'bus', 'J'),
    ], NOW);
    expect(out).toHaveLength(2);
    expect(out.map(d => d.lines.map(l => l.code))).toEqual([['76'], ['79']]);
    expect(out.map(d => d.times.length)).toEqual([1, 1]);
  });

  // The hole the line key closes that the mode key could not: with
  // transportMode absent from both, mode-keying folded them straight back
  // into one row and the Skullerud platform lie returned. Measured before
  // this change.
  it('keeps two lines apart even with no transportMode at all', () => {
    const out = groupDirections([
      q('Mortensrud', '3', 3, undefined, '1'),
      q('Mortensrud', '76', 10, undefined, 'J'),
    ], NOW);
    expect(out).toHaveLength(2);
    expect(out.map(d => quayLabel(d.call))).toEqual(['plattform 1', 'plattform J']);
  });

  it('gives every row a single badge, so it has one type and one platform', () => {
    const out = groupDirections([
      q('Vestli', '1', 2, 'metro', '1'),
      q('Vestli', '2', 4, 'metro', '1'),
      q('Vestli', '3', 6, 'metro', '1'),
    ], NOW);
    expect(out.map(d => d.lines.length)).toEqual([1, 1, 1]);
  });

  it('gives every row a single rank once they are split', () => {
    const out = sortDirs(groupDirections([
      q('Mortensrud', '76', 3, 'bus', 'J'),
      q('Mortensrud', '3', 10, 'metro', '1'),
    ], NOW), false);
    expect(out.map(d => dirRank(d, 'RUT:'))).toEqual([0, 2]);
  });
});

// ── Ascending and descending ──────────────────────────────────────────────
//
// Asked for: the sort buttons should toggle between ascending and descending.
// Descending on TYPE reverses the groups and NOT the clock inside them — the
// reader chooses which type to see first, but a departure 37 minutes out
// above one 3 minutes out helps nobody standing on a platform.
describe('direction', () => {
  const rows = () => groupDirections([
    call('Vestli', '5', 9, 'metro'),
    call('Helsfyr', '37', 2, 'bus'),
    call('Bogerud', '79', 8, 'bus'),
    call('Gardermoen', 'F4', 1, 'bus', 'VYX:Line:F4'),
    call('Lillestrøm', 'R14', 4, 'rail', 'NSB:Line:R14'),
  ], NOW);

  it('reverses the groups on type', () => {
    expect(names(sortDirs(rows(), true, 'RUT:')))
      .toEqual(['Lillestrøm', 'Gardermoen', 'Helsfyr', 'Bogerud', 'Vestli']);
  });

  // The half that must NOT reverse. Helsfyr (2 min) stays above Bogerud
  // (8 min) even though their group has moved up the list.
  it('keeps the soonest first inside a group when descending', () => {
    const out = sortDirs(rows(), true, 'RUT:');
    const bus = out.filter(d => ['Helsfyr', 'Bogerud'].includes(d.frontText));
    expect(names(bus)).toEqual(['Helsfyr', 'Bogerud']);
  });


});

// ── Which other stops get offered ─────────────────────────────────────────
//
// Asked for: show the stops within 850 m. The rule used to end in
// .slice(0, 4), so a stop well inside the limit could still be invisible —
// measured, "Skullerud stasjon" at 650 m vanished behind three nearer ones.
// A distance limit with a hidden count limit behind it is not a distance
// limit, and no assertion about the fetched list could see the difference.
describe('nearbyAlternatives', () => {
  const s = (name, distM) => ({ id: 'NSR:' + name, name, distM });

  it('offers every stop inside the limit, however many there are', () => {
    const here = s('Her', 0);
    const list = [here, ...Array.from({ length: 9 },
      (_, i) => s('Stopp ' + i, 40 + i * 80))];
    const out = nearbyAlternatives(list, here);
    expect(out).toHaveLength(9);
    expect(out.every(x => x.distM <= NEAR_STOP_MAX_M)).toBe(true);
  });

  it('drops the stop you are already at, and only that one', () => {
    const here = s('Her', 20);
    expect(nearbyAlternatives([here, s('Annet', 20)], here).map(x => x.name))
      .toEqual(['Annet']);
  });

  it('drops a stop beyond the limit', () => {
    const here = s('Her', 0);
    const out = nearbyAlternatives([here, s('Innafor', NEAR_STOP_MAX_M), s('Utafor', NEAR_STOP_MAX_M + 1)], here);
    expect(out.map(x => x.name)).toEqual(['Innafor']);
  });

  // "We did not measure it" is not the same fact as "it is far away", and it
  // came from the same nearby query either way.
  it('keeps a stop whose distance is unknown', () => {
    const here = s('Her', 0);
    expect(nearbyAlternatives([here, s('Umålt', null)], here).map(x => x.name))
      .toEqual(['Umålt']);
  });
});

// ── One sort, and the buttons say what it does ────────────────────────────
//
// Asked for: type primary, time secondary — and the time-only sort removed as
// a choice. Sorting by the clock across every type is not an order anyone
// wanted, and offering it meant half the taps produced a list nobody asked
// for. Deleted rather than hidden: an unreachable mode is a second definition
// of the order, waiting to be switched back on.
describe('the switch labels come from the rank table', () => {
  it('names the two ends of RANKS, not "stigende" and "synkende"', () => {
    const ends = sortEndLabels();
    const named = RANKS.filter(r => r.label);
    expect(ends.asc).toBe(named[0].label);
    expect(ends.desc).toBe(named[named.length - 1].label);
    expect(ends.asc).toBe('T-bane');
    expect(ends.desc).toBe('Båt');
  });

  // The whole reason RANKS is a table: move a group and the buttons follow.
  // Written as a chain of ifs, the labels would have gone on lying.
  it('keeps the labels and the order as one thing', () => {
    RANKS.forEach((r, i) => {
      if (r.key === 'metro') expect(i).toBe(0);
      if (r.key === 'water') expect(i).toBe(RANKS.length - 2);
    });
    // The unknown group is last and deliberately unlabelled: nothing on
    // screen should claim to know what it is.
    expect(RANKS[RANKS.length - 1].label).toBe(null);
  });
});

// The switch names the ends of what is ACTUALLY at this stop. It used to name
// the ends of RANKS outright, so a Bergen stop with no metro still offered
// «T-bane først» — a control naming a group it cannot show.
describe('sortEndLabels names what is here', () => {
  const d = (mode, lineId) => ({ call: call('X', '1', 1, mode, lineId) });

  it('says T-bane and Tog at an Oslo stop that has both', () => {
    expect(sortEndLabels([d('metro'), d('rail', 'NSB:Line:R14')], 'RUT:'))
      .toMatchObject({ asc: 'T-bane', desc: 'Tog' });   // no boat at this stop
  });

  // v1.218.41: Bybanen heter Bybanen (gjennomgang av Bergen). Fortsatt ikke «T-bane».
  it('says Bybanen at a Bergen stop where Bybanen is the rail-bound mode', () => {
    const ends = sortEndLabels([d('tram', 'SKY:Line:1'), d('bus', 'SKY:Line:5')], 'SKY:');
    expect(ends.asc).toBe('Bybanen');
    expect(sortEndLabels([d('tram', 'RUT:Line:17'), d('bus', 'RUT:Line:20')], 'RUT:').asc).toBe('Trikk');
    expect(ends.asc).not.toBe('T-bane');
  });

  it('falls back to the full table before anything has loaded', () => {
    expect(sortEndLabels([], null)).toMatchObject({ asc: 'T-bane', desc: 'Båt' });
    expect(sortEndLabels()).toMatchObject({ asc: 'T-bane', desc: 'Båt' });
  });
});


// ── A sort switch with one group to sort (v1.111.1) ────────────────────────
//
// Reported with a screenshot from Mortensrud: every departure was a local bus,
// so both ends of the RANKS table named the same group and the switch offered
// «Lokalbuss først» twice — two buttons, one highlighted, no way to tell them
// apart and no difference if you tapped. _showSort's own doc already said «a
// control that cannot change anything is worse than no control»; it had no way
// to know when that was true.
describe('sortEndLabels and a list with nothing to order', () => {
  const dir = (mode, code) => ({
    lines: [{ code, mode }],
    call: { serviceJourney: { line: { transportMode: mode, publicCode: code } } },
  });

  it('is not meaningful when one group is all there is', () => {
    const ends = sortEndLabels([dir('bus', '73'), dir('bus', '71')], 'RUT');
    expect(ends.asc).toBe(ends.desc);
    expect(ends.meaningful).toBe(false);
  });

  it('is meaningful the moment a second group appears', () => {
    const ends = sortEndLabels([dir('bus', '73'), dir('metro', '3')], 'RUT');
    expect(ends.asc).not.toBe(ends.desc);
    expect(ends.meaningful).toBe(true);
  });

  // Before anything has loaded the full table stands in, and that has many
  // groups — so the control is meaningful and the screen does not flicker it
  // away and back as departures arrive.
  it('is meaningful before anything has loaded', () => {
    expect(sortEndLabels([], 'RUT').meaningful).toBe(true);
  });
});

// The wiring, not the arithmetic. Two releases running have watched a correct
// rule do nothing because a renderer stopped asking for it, and a one-line
// condition inside a DOM function is exactly where that hides.
describe('shouldShowSort', () => {
  it('needs both the caller’s answer and something to order', () => {
    expect(shouldShowSort(true, { meaningful: true })).toBe(true);
    expect(shouldShowSort(true, { meaningful: false })).toBe(false);
    expect(shouldShowSort(false, { meaningful: true })).toBe(false);
  });

  it('shows nothing when it has no verdict to go on', () => {
    expect(shouldShowSort(true, null)).toBe(false);
  });

  // The reported screen, end to end: every departure a local bus.
  it('hides the switch at a stop served by one kind of vehicle', () => {
    const bus = (code) => ({
      lines: [{ code, mode: 'bus' }],
      call: { serviceJourney: { line: { transportMode: 'bus', publicCode: code } } },
    });
    expect(shouldShowSort(true, sortEndLabels([bus('73'), bus('71')], 'RUT'))).toBe(false);
  });
});

// And that _showSort actually asks. The verdict is pure and tested; the call
// is one line inside a DOM function no unit test can stand up, which is
// precisely where the last two releases lost a correct rule. Asserted against
// the source, with comments stripped — v1.110.0's own prose defeated this same
// check once by naming the function it was explaining.
describe('the sort switch asks before it shows', () => {
  it('routes its display through shouldShowSort', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/views/auto.js', 'utf8').replace(/\/\/[^\n]*/g, '');
    const i = src.indexOf('function _showSort(');
    expect(i).toBeGreaterThan(-1);
    const body = src.slice(i, i + 1400);
    expect(body).toMatch(/const show = shouldShowSort\(on, ends\);/);
    // v1.218.28: én knapp på linja med «du er ved», styrt av samme `show`.
    expect(body).toMatch(/knapp\.hidden = !show;/);
  });
});

describe('foretrukket modus løftes først i lista (toppkortet røres ikke)', () => {
  const rows = () => groupDirections([
    call('Vestli', '5', 9, 'metro'), call('Helsfyr', '37', 2, 'bus'), call('Gardermoen', 'F4', 1, 'bus', 'VYX:Line:F4'), call('Lillestrøm', 'R14', 4, 'rail', 'NSB:Line:R14'),
  ], NOW);
  it('dirModus leser modus som dirRank gjør', () => { expect(rows().map(dirModus).sort()).toEqual(['bus', 'bus', 'metro', 'rail']); expect(dirModus(null)).toBe(normModeOrNull()); });
  it('uten pref uendret; med pref kommer modusen først, resten i vanlig rekkefølge', () => {
    expect(names(sortDirs(rows(), false, 'RUT:'))).toEqual(['Vestli', 'Helsfyr', 'Gardermoen', 'Lillestrøm']);
    expect(names(rows().sort(dirCmp(false, 'RUT:', 'rail')))).toEqual(['Lillestrøm', 'Vestli', 'Helsfyr', 'Gardermoen']);
    expect(names(rows().sort(dirCmp(false, 'RUT:', 'bus')))).toEqual(['Helsfyr', 'Gardermoen', 'Vestli', 'Lillestrøm']);
  });
  it('pref går foran retningen (desc): foretrukket først, så resten snudd', () => {
    expect(names(rows().sort(dirCmp(true, 'RUT:', 'metro')))).toEqual(['Vestli', 'Lillestrøm', 'Gardermoen', 'Helsfyr']);
  });
  it('pref som ikke finnes endrer ingenting; dirRows tar pref som siste argument', () => {
    expect(names(rows().sort(dirCmp(false, 'RUT:', 'water')))).toEqual(['Vestli', 'Helsfyr', 'Gardermoen', 'Lillestrøm']);
    expect(dirRows(rows(), false, null, 'RUT:', 'rail').map(x => x.d.frontText)).toEqual(['Lillestrøm', 'Vestli', 'Helsfyr', 'Gardermoen']);
  });
  it('kildetekst: lista leser valget fra lagringen, «du er ved»-kortet gjør ikke', () => {
    const src = require('node:fs').readFileSync('src/views/auto.js', 'utf8'); expect(src).toMatch(/localCodespace\(_dirs\), loadForetrukketModus\(\)\)/); expect(src).toContain('STO HER, OG ER FJERNET MED VILJE');
  });
});
const normModeOrNull = () => dirModus({});
