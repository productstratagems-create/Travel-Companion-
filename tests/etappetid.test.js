// v1.218.611: etappetid.js — samme regel som de fire private kopiene hadde (expected foran aimed; siste etappes slutt).
import { describe, it, expect } from 'vitest';
import { legStart, legSlutt, framme } from '../src/etappetid.js';
const iso = n => new Date(Date.UTC(2026, 11, 14, 8, n)).toISOString();
describe('etappetid', () => {
  it('sanntid foran rutetid, rutetid når sanntid mangler', () => {
    expect(legSlutt({ aimedEndTime: iso(10), expectedEndTime: iso(13) })).toBe(Date.parse(iso(13)));
    expect(legSlutt({ aimedEndTime: iso(10) })).toBe(Date.parse(iso(10)));
    expect(legStart({ aimedStartTime: iso(1), expectedStartTime: iso(2) })).toBe(Date.parse(iso(2)));
  });
  it('framme = siste etappes slutt (ikke den første, ikke start + varighet)', () => {
    expect(framme({ legs: [{ expectedEndTime: iso(5) }, { expectedEndTime: iso(25) }] })).toBe(Date.parse(iso(25)));
  });
  it('mangler tiden: NaN, aldri en feil', () => {
    for (const x of [null, undefined, {}, { legs: [] }, { legs: [{}] }]) expect(framme(x)).toBeNaN();
    expect(legSlutt(null)).toBeNaN(); expect(legStart(undefined)).toBeNaN();
  });
});
