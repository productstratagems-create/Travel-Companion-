// @vitest-environment jsdom
// v1.218.787: kjøremodus huskes (omstart) og slutter ikke av å stå stille — bare av gange etter parkering, eller brukerens eget svar.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { storage } from '../src/storage.js';
import { bilTilstand, bilGangTikk, gangSidenAv, lesBilSvar, lagreBilSvar, BIL_KEY_SVAR, BIL_TTL_MS, BIL_PARKERT_MS, BIL_GANG_MS } from '../src/bilModus.js';

const NÅ = 1_800_000_000_000, MIN = 60_000;
const T = (o = {}) => bilTilstand({ iFart: false, kollektiv: false, svar: { mode: 'bil', tid: NÅ - 20 * MIN, sist: NÅ - 15 * MIN }, sistFart: null, nå: NÅ, ...o });
beforeEach(() => { try { localStorage.clear(); } catch { /* */ } });

describe('å stå stille avslutter ikke', () => {
  it('10 og 60 minutter stille etter svaret: fortsatt bil (REPRO: i dag ble det «ingen» etter 5 min)', () => {
    expect(T({ sistFart: NÅ - 10 * MIN })).toBe('bil');
    expect(T({ svar: { mode: 'bil', tid: NÅ - 60 * MIN, sist: NÅ - 60 * MIN } })).toBe('bil');
  });
  it('3 t etter siste bevegelse: slutt; bevegelse fornyer', () => {
    expect(T({ svar: { mode: 'bil', tid: NÅ - 5 * 3600_000, sist: NÅ - BIL_TTL_MS } })).toBe('ingen');
    expect(T({ svar: { mode: 'bil', tid: NÅ - 5 * 3600_000, sist: NÅ - 2 * 3600_000 } })).toBe('bil');
    expect(T({ iFart: true, svar: { mode: 'bil', tid: NÅ - 5 * 3600_000 }, sistFart: NÅ })).toBe('bil');
  });
});

describe('husket svar', () => {
  it('skrives og leses tilbake (omstart)', () => {
    lagreBilSvar({ mode: 'bil', tid: NÅ, sist: NÅ }); expect(lesBilSvar()).toEqual({ mode: 'bil', tid: NÅ, sist: NÅ });
  });
  it('ugyldig lagring og ukjent modus gir null; null sletter', () => {
    storage.set(BIL_KEY_SVAR, '{ikke json'); expect(lesBilSvar()).toBeNull();
    storage.set(BIL_KEY_SVAR, JSON.stringify({ mode: 'noe', tid: 1 })); expect(lesBilSvar()).toBeNull();
    lagreBilSvar({ mode: 'bil', tid: NÅ }); lagreBilSvar(null); expect(lesBilSvar()).toBeNull();
  });
  it('nøkkelen følger profilen (ALL_KEYS)', () => expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.bilSvar'"));
});

describe('gange etter parkering avslutter', () => {
  const kjør = (steg) => { let st = null; for (const [min, fart] of steg) st = bilGangTikk(st, { fartMS: fart, nå: NÅ + min * MIN }); return st; };
  it('parkert 3 min, så gange: gangSiden settes; etter 3 min gange er det slutt', () => {
    const st = kjør([[0, 0.1], [4, 0.1], [5, 1.4], [6, 1.4]]);
    expect(gangSidenAv(st)).toBe(NÅ + 5 * MIN);
    expect(T({ gangSiden: NÅ + 5 * MIN, nå: NÅ + 5 * MIN + BIL_GANG_MS })).toBe('ingen');
    expect(T({ gangSiden: NÅ + 5 * MIN, nå: NÅ + 5 * MIN + BIL_GANG_MS - 1 })).toBe('bil');
  });
  it('gangfart uten forutgående parkering (kø-krabbing): ingen gangSiden', () => {
    expect(gangSidenAv(kjør([[0, 1.4], [1, 1.4], [5, 1.4]]))).toBeNull();
    expect(gangSidenAv(kjør([[0, 0.1], [1, 1.4], [2, 1.4]]))).toBeNull();   // stått kort (lyskryss), ikke parkert
  });
  it('gange FØR parkering teller ikke selv om bilen senere står parkert', () => {
    expect(gangSidenAv(kjør([[0, 1.4], [1, 0.1], [5, 0.1]]))).toBeNull();
  });
  it('bilen kjører igjen: alt nullstilles', () => {
    expect(gangSidenAv(kjør([[0, 0.1], [4, 0.1], [5, 1.4], [6, 8]]))).toBeNull();
  });
  it('stillstand alene (1 t) gir aldri gangSiden; ukjent fart endrer ingenting', () => {
    expect(gangSidenAv(kjør([[0, 0.1], [60, 0.1]]))).toBeNull();
    const st = bilGangTikk(null, { fartMS: 0.1, nå: NÅ }); expect(bilGangTikk(st, { fartMS: null, nå: NÅ + 9 * MIN })).toBe(st);
    expect(BIL_PARKERT_MS).toBe(3 * MIN);
  });
  it('pause under gange (lyskryss til fots) nullstiller ikke', () => {
    expect(gangSidenAv(kjør([[0, 0.1], [4, 0.1], [5, 1.4], [6, 0.1], [7, 1.4]]))).toBe(NÅ + 5 * MIN);
  });
});

describe('kildebinding i auto.js', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('svaret leses ved oppstart, lagres ved svar og fornyes av bevegelse; gange mates inn', () => {
    expect(s).toMatch(/let _bilSvar = lesBilSvar\(\)/); expect(s).toMatch(/lagreBilSvar\(_bilSvar\); _bilGang = null/);
    expect(s).toMatch(/_bilGang = bilGangTikk\(_bilGang, \{ fartMS: hvorErDu\(nå\)\.fartMS, nå \}\)/);
    expect(s).toMatch(/gangSiden: gangSidenAv\(_bilGang\)/); expect(s).toMatch(/_fartNå && nå - \(_bilSvar\.sist \|\| _bilSvar\.tid\) > 60_000/);
  });
});
