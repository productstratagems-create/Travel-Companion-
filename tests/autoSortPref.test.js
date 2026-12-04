/**
 * Which order the auto-reise list opens in.
 *
 * Default is BY TYPE — that is what was asked for, and unlike t.autoMode
 * absence is safe to read as the default here: a reader who has never chosen
 * gets the order that was designed, and one tap gives back the old one.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/storage.js', () => {
  let store = {};
  return { storage: {
    get: (k) => store[k] ?? null,
    set: (k, v) => { store[k] = v; },
    remove: (k) => { delete store[k]; },
    _reset: () => { store = {}; },
  } };
});

import { loadAutoSort, saveAutoSort, loadForetrukketModus, saveForetrukketModus, FORETRUKNE_MODI } from '../src/geo.js';
import { storage } from '../src/storage.js';

beforeEach(() => storage._reset());

describe('loadAutoSort', () => {
  it('is ascending when the reader has never chosen', () => {
    expect(loadAutoSort()).toEqual({ desc: false });
  });

  it('round-trips both directions', () => {
    saveAutoSort(true);
    expect(loadAutoSort()).toEqual({ desc: true });
    saveAutoSort(false);
    expect(loadAutoSort()).toEqual({ desc: false });
  });

  // Written by the build that still offered a time-only sort. The mode is
  // gone; the direction is the only thing left to carry over, and someone who
  // left it on 'tid' gets the order that remains rather than an error.
  it.each([['type'], ['tid'], ['linjenummer'], ['']])(
    'reads the old value %s as ascending', (raw) => {
      storage.set('t.autoSort', raw);
      expect(loadAutoSort()).toEqual({ desc: false });
    });

  it('reads an old descending value as descending', () => {
    storage.set('t.autoSort', 'tid-desc');
    expect(loadAutoSort()).toEqual({ desc: true });
  });
});

describe('the key travels with the profile', () => {
  it('is in ALL_KEYS', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/storage.js', 'utf8').replace(/\/\/.*$/gm, '');
    expect(src).toContain("'t.autoSort'");
  });
});

// ── The switch, pinned from the file ──────────────────────────────────────
//
// Layout decided by looking at it on a 414px screen, so the reasons live in
// a comment and the numbers live here. At the settings size this control was
// the second most prominent thing on a screen whose whole job is "what leaves
// now", and it pushed the first departure below the fold.
describe('the sort switch markup', () => {
  it('sits outside #auto-body, which is rewritten every second', async () => {
    const fs = await import('node:fs');
    const html = fs.readFileSync('index.html', 'utf8');
    const auto = html.slice(html.indexOf('id="v-auto"'), html.indexOf('id="v-saved"'));
    expect(auto.indexOf('id="auto-sort"')).toBeGreaterThan(-1);
    expect(auto.indexOf('id="auto-sort"')).toBeLessThan(auto.indexOf('id="auto-body"'));
  });

  it('stays compact rather than settings-sized', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync('src/style/settings.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const block = css.slice(css.indexOf('#auto-sort .pref-btn'));
    expect(block).toMatch(/min-height:\s*32px/);
    // The generic .pref-btn is 44px and flex:1. Both are overridden here, and
    // dropping either brings the settings-sized block back.
    expect(block).toMatch(/flex:\s*0 0 auto/);
  });


  it('lays the button out as a row, not a column', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync('src/style/settings.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const block = css.slice(css.indexOf('#auto-sort .pref-btn'));
    // The settings .pref-btn is flex-direction: column, which stacked the
    // label and made the active button taller than the other one — the whole
    // row grew and shrank on every tap. Seen on a 414px screen.
    expect(block).toMatch(/flex-direction:\s*row/);
  });
});

describe('foretrukket transportmiddel (delt i t.autoSort, bakoverkompatibelt)', () => {
  it('ingen verdi og alle gamle verdier gir ingen foretrukket; retningen leses som før', () => {
    expect(loadForetrukketModus()).toBeNull();
    for (const v of ['type', 'type-desc', 'tid', 'tid-desc', 'linjenummer', '']) { storage.set('t.autoSort', v); expect(loadForetrukketModus()).toBeNull(); expect(loadAutoSort()).toEqual({ desc: v.endsWith('-desc') }); }
  });
  it('runde: lagrer modus, bevarer retningen begge veier (saveAutoSort sletter ikke valget, og valget sletter ikke retningen)', () => {
    saveAutoSort(true); saveForetrukketModus('metro'); expect(storage.get('t.autoSort')).toBe('type-desc|pref=metro'); expect(loadAutoSort()).toEqual({ desc: true }); expect(loadForetrukketModus()).toBe('metro');
    saveAutoSort(false); expect(storage.get('t.autoSort')).toBe('type|pref=metro'); expect(loadForetrukketModus()).toBe('metro');
    saveForetrukketModus('bus'); expect(storage.get('t.autoSort')).toBe('type|pref=bus'); saveForetrukketModus(null); expect(storage.get('t.autoSort')).toBe('type');
  });
  it('ugyldig modus lagres ikke og leses som ingen; alle gyldige modi tas imot', () => {
    saveForetrukketModus('metro'); saveForetrukketModus('ferge'); expect(loadForetrukketModus()).toBeNull(); storage.set('t.autoSort', 'type|pref=ferge'); expect(loadForetrukketModus()).toBeNull(); expect(loadAutoSort()).toEqual({ desc: false });
    for (const m of FORETRUKNE_MODI) { saveForetrukketModus(m); expect(loadForetrukketModus()).toBe(m); }
    expect(FORETRUKNE_MODI).toEqual(['metro', 'tram', 'bus', 'rail', 'water']);
  });
});
