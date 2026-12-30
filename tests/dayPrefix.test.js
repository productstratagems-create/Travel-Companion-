/**
 * Which day a departure falls on.
 *
 * The app had no date formatting at all — zero hits for toLocaleDateString or
 * a month name anywhere in src/ — and it never needed one. Before v1.86.3 the
 * trip planner's search window was sized by local frequency and effectively
 * never reached past midnight, so every departure on screen was today's.
 *
 * With a full day of window a rural stop answers with tomorrow's 07:05, and
 * "07:05" alone is then a time that has already passed. Reported from Storaas
 * Gjestegård, where the first two departures were 19 hours out.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { clk, clkDay, dayPrefix } from '../src/ui/fmt.js';

const at = (d, h, m) => new Date(2026, 8, d, h, m, 0).getTime();   // September 2026

describe('dayPrefix', () => {
  it('says nothing about today', () => {
    expect(dayPrefix(at(6, 23, 30), at(6, 10, 0))).toBe('');
    expect(dayPrefix(at(6, 10, 1), at(6, 10, 0))).toBe('');
  });

  it('names tomorrow', () => {
    expect(dayPrefix(at(7, 7, 5), at(6, 10, 32))).toBe('i morgen ');
  });

  it('names the weekday further out', () => {
    // 8 Sep 2026 is a Tuesday.
    expect(dayPrefix(at(8, 7, 5), at(6, 10, 0))).toBe('tir 8. sep ');   // v1.218.780: med dato
  });

  // ── The two cases a duration threshold gets wrong ───────────────────────
  //
  // This is why the helper compares DATES. "More than n hours away" is the
  // obvious implementation and it is wrong at both ends.
  it('calls two minutes across midnight tomorrow', () => {
    expect(dayPrefix(at(7, 0, 1), at(6, 23, 59))).toBe('i morgen ');
  });

  it('calls twenty-three hours inside one day today', () => {
    expect(dayPrefix(at(6, 23, 30), at(6, 0, 30))).toBe('');
  });

  it('says nothing about a time already past', () => {
    expect(dayPrefix(at(5, 7, 0), at(6, 10, 0))).toBe('');
  });

  it('survives rubbish rather than printing NaN', () => {
    expect(dayPrefix('ikke en dato', at(6, 10, 0))).toBe('');
  });
});

describe('clk and clkDay', () => {
  it('clk is the plain clock, unchanged', () => {
    expect(clk(at(7, 7, 5))).toBe('07:05');
  });

  it('clkDay is the clock with the day in front when it needs one', () => {
    expect(clkDay(at(6, 14, 5), at(6, 10, 0))).toBe('14:05');
    expect(clkDay(at(7, 7, 5), at(6, 10, 32))).toBe('i morgen 07:05');
  });
});

// ── One clock, and the rule applied wherever a time answers "when" ───────
//
// Asked for: "Avganger og ankomster i inneværende døgn uten dato, dato med
// tidspunkter utenfor inneværende døgn." v1.87.0 did that for the departure
// board and deliberately left five other views with their own private copy of
// the clock — and a departure tomorrow read "07:05" on every one of them.
describe('the clock has one definition', () => {
  const FILES = [
    'src/views/board.js', 'src/views/selected.js', 'src/views/track.js',
    'src/views/plan.js', 'src/views/spectate.js', 'src/journey.js',
  ];

  it('is defined once, in fmt.js, and copied nowhere', async () => {
    const fs = await import('node:fs');
    FILES.forEach(f => {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/function clk\s*\(/);
      expect(src, f).toMatch(/from '\.{1,2}\/(ui\/)?fmt\.js'/);
    });
  });

  it('is imported by every view that shows a time', async () => {
    const fs = await import('node:fs');
    FILES.forEach(f => {
      expect(fs.readFileSync(f, 'utf8'), f).toMatch(/\bclk\b/);
    });
  });
});

describe('the rule reaches the screens a departure opens onto', () => {
  const has = async (file, needle) => {
    const fs = await import('node:fs');
    return fs.readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
      .includes(needle);
  };

  // The detail view: the headline departure and arrival are the answer to
  // "when", and they were plain clocks.
  it('the journey detail names the day on both ends', async () => {
    // Dagen står i etiketten siden v1.213.3, ikke i det store tallet: i
    // tallet brøt «I MORGEN 00:03» over to linjer i en halv celle.
    expect(await has('src/views/selected.js', "avgår ' + esc(jdEtikett(jdDag(depTs, arrT, now).dep")).toBe(true);
    expect(await has('src/views/selected.js', "ankommer ' + esc(jdEtikett(jdDag(depTs, arrT, now).ank")).toBe(true);
  });

  it('the active plan names it on departure and arrival', async () => {
    // v1.218.159: avgangen med dag står på kortets første linje; status er nedtelling.
    expect(await has('src/views/plan.js', "clkDay(firstDep) + ' ' + placeName(first.from)")).toBe(true);
    // v1.218.159: kortet sier dagen på avgangen, og på ankomsten når den er en annen dag.
    expect(await has('src/views/plan.js', "? clk(arrTs) : clkDay(arrTs))")).toBe(true);
  });

  // Deliberately NOT changed: the per-stop columns in the tracking view and
  // the itinerary. They are contiguous times under a headline that already
  // carries the day, and the columns are two characters wide — the same shape
  // as the board's big clock, where "i morgen 07:21" wrapped with the "i"
  // rendering as a hairline.
  it('leaves the dense stop columns on the plain clock', async () => {
    expect(await has('src/views/track.js', "stop-clock\">' + (r.arrT ? clk(r.arrT)")).toBe(true);
  });
});

// Auto-reise could not write a day at all until v1.122.0: `_timesHtml` shows
// minute counts and drops anything already past, so a departure on Monday
// would have rendered as a raw «2900». The stop that reported this —
// Storaas Gjestegård — is the same one scratchpad/tomorrowProbe.mjs was
// written for, one screen over.
describe('auto-reise can say which day', () => {
  it('uses clkDay for a departure beyond today', () => {
    const src = require('node:fs')
      .readFileSync('src/views/auto.js', 'utf8').replace(/\/\/[^\n]*/g, '');
    expect(src).toMatch(/clkDay\(next, now\)/);
    expect(src).toMatch(/from '\.\.\/ui\/fmt\.js'/);
  });
});

describe('dag sammen med klokkeslett for reiser etter i dag (v1.218.780)', () => {
  it('REPRODUKSJON: morgendagens avgang og en lenger fram viser dag + dato; i dag viser bare klokkeslettet', async () => {
    const { tavleRadHtml } = await import('../src/ui/tavleRad.js');
    const nå = at(6, 10, 0);
    const rad = ms => ({ ms, rekker: true, gåOm: 400, d: { frontText: 'Mortensrud', lines: [{ code: '73', mode: 'bus' }] }, call: { quay: { publicCode: '2' } }, ank: null });
    const i_dag = tavleRadHtml(rad(at(6, 19, 30)), nå, 0), i_morgen = tavleRadHtml(rad(at(7, 6, 12)), nå, 0), senere = tavleRadHtml(rad(at(10, 6, 12)), nå, 0);
    expect(i_dag).not.toContain('at-min-dag'); expect(i_dag).toContain('19:30');
    expect(i_morgen).toContain('<small class="at-min-dag">i morgen</small>06:12');
    expect(senere).toContain('<small class="at-min-dag">tor 10. sep</small>06:12');
  });
  it('ankomst over midnatt regnes mot AVGANGSDAGEN; sommertids-/månedsskifte gir riktig dato', () => {
    expect(clkDay(at(7, 0, 40), at(6, 23, 50))).toBe('i morgen 00:40');
    expect(clkDay(new Date(2026, 9, 31, 6, 0).getTime(), new Date(2026, 9, 24, 12, 0).getTime())).toBe('lør 31. okt 06:00');
    expect(dayPrefix(new Date(2026, 11, 31, 9, 0).getTime(), new Date(2026, 11, 29, 9, 0).getTime())).toBe('tor 31. des ');
    expect(dayPrefix(at(6, 0, 5), at(6, 23, 59))).toBe('');   // samme kalenderdag, ikke 24 timer
  });
  it('kildebinding: Fokus-kortet, anbefalt-kortet og stripa bruker dag-helperen', () => {
    const f = readFileSync('src/ui/fokusHandling.js', 'utf8'), a = readFileSync('src/ui/anbefalingKort.js', 'utf8'), c = readFileSync('src/ui/chip.js', 'utf8');
    expect(f).toContain('esc(clkDay(x.ms, nå))'); expect(f).toContain("dayPrefix(x.ms, nå).trim()");
    expect(a).toContain('grunnTekst(a.grunn'); expect(readFileSync('src/ui/grunnTekst.js', 'utf8')).toContain('clkDay(a, ms)');   // begrunnelsen bor i grunnTekst (v1.218.783) expect(c).toContain('clkDay(ankomstMs(state.jny))');
  });
});

describe('ankomst og tidssone (v1.218.780)', () => {
  it('rad med ankomst etter midnatt: «framme i morgen 00:40»; anbefalt-kortets begrunnelse samme', async () => {
    const { tavleRadHtml } = await import('../src/ui/tavleRad.js'), { anbefalingKortHtml } = await import('../src/ui/anbefalingKort.js');
    const nå = at(6, 22, 0);
    const x = { ms: at(6, 23, 50), rekker: true, gåOm: 20, d: { frontText: 'Gardermoen', lines: [{ code: 'FB10', mode: 'bus' }] }, call: { quay: { publicCode: 'F' } }, ank: { ms: at(7, 0, 40) } };
    expect(tavleRadHtml(x, nå, 0)).toContain('framme</small>i morgen 00:40');
    const h = anbefalingKortHtml({ a: { rad: x, grunn: 'tidligst-framme', alternativer: [] }, i: 0, margin: { tone: 'ok', tekst: 'ok', min: 5 }, nå });
    expect(h).toContain('Tidligst framme (i morgen 00:40)');
  });
  it('dagen regnes i lokal tid, ikke UTC (Oslo 00:30 er forrige dag i UTC)', () => {
    const gammel = process.env.TZ; process.env.TZ = 'Europe/Oslo';
    try {
      const nå = new Date('2026-12-30T22:00:00Z').getTime();          // 30. des 23:00 i Oslo
      expect(dayPrefix(new Date('2026-12-30T23:30:00Z').getTime(), nå)).toBe('i morgen ');   // 31. des 00:30 lokalt
    } finally { if (gammel === undefined) delete process.env.TZ; else process.env.TZ = gammel; }
  });
});
