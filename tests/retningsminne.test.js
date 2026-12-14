// Retningsvalgets minne (v1.218.518): kortlevd valg (12 t / «husk»), lokal logg, lært rekkefølge — bare rekkefølge, aldri forhåndsvalg.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { levende, leggTilLogg, lærtRekkefølge, VALG_LEVETID_T, LOGG_MAKS, LÆR_MIN_VALG, LÆR_ANDEL } from '../src/retningsminne.js';
import { retningsvalg } from '../src/retningsvalg.js';
import { lagretRetning, lagretRekkevidde, noterValg, lesLogg, valgMinneHtml, HUSK_KEY, VALG_TID_KEY, AT_RETNING_KEY, REKKEVIDDE_KEY } from '../src/views/auto.js';
import { storage } from '../src/storage.js';

const H = 3_600_000, MAN_MORGEN = new Date(2026, 11, 14, 7, 30).getTime(), LØR_KVELD = new Date(2026, 11, 19, 21, 30).getTime();
beforeEach(() => { localStorage.clear(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(MAN_MORGEN); });
afterEach(() => vi.useRealTimers());

describe('levende (kortlevd valg)', () => {
  it('11 t 59 min gjelder, 12 t 01 min er utløpt; «husk» overstyrer; ukjent alder/fremtidig tid er utløpt', () => {
    expect(levende({ tid: MAN_MORGEN - (VALG_LEVETID_T * H - 60000), nå: MAN_MORGEN })).toBe(true);
    expect(levende({ tid: MAN_MORGEN - (VALG_LEVETID_T * H + 60000), nå: MAN_MORGEN })).toBe(false);
    expect(levende({ tid: MAN_MORGEN - 99 * H, husk: true, nå: MAN_MORGEN })).toBe(true);
    expect(levende({ tid: NaN, nå: MAN_MORGEN })).toBe(false); expect(levende({ nå: MAN_MORGEN })).toBe(false); expect(levende({ tid: MAN_MORGEN + H, nå: MAN_MORGEN })).toBe(false);
    expect(VALG_LEVETID_T).toBe(12);
  });
});

describe('lagret valg i Reisekort/Reise', () => {
  it('REGRESJON: «nært» og «hjemover» valgt i går henger ikke igjen — nye valg gjelder, huskede gjør det alltid', () => {
    storage.set(AT_RETNING_KEY, 'hjem'); storage.set(REKKEVIDDE_KEY, 'lokalt');
    expect(lagretRetning()).toBe('alle'); expect(lagretRekkevidde()).toBe(null);   // uten tidsstempel (gamle lagrede valg) = utløpt
    noterValg('hjem', true); expect(lagretRetning()).toBe('hjem'); expect(lagretRekkevidde()).toBe('lokalt');
    vi.setSystemTime(MAN_MORGEN + 13 * H); expect(lagretRetning()).toBe('alle'); expect(lagretRekkevidde()).toBe(null);
    storage.set(HUSK_KEY, '1'); expect(lagretRetning()).toBe('hjem'); expect(lagretRekkevidde()).toBe('lokalt');
  });
  it('«husk valget» og «nullstill» vises bare når et valg er aktivt', () => {
    expect(valgMinneHtml('alle', null)).toBe(''); const h = valgMinneHtml('hjem', null); expect(h).toContain('data-husk-valg'); expect(h).toContain('data-nullstill-valg'); expect(h).toMatch(/gjelder i 12 timer/);
    storage.set(HUSK_KEY, '1'); expect(valgMinneHtml('alle', 'lokalt')).toMatch(/valget huskes|Valget står til du nullstiller/);
  });
});

describe('logg og lært rekkefølge', () => {
  const logg = (v, n, nå = MAN_MORGEN) => Array.from({ length: n }, () => ({ v, b: Math.floor(new Date(nå).getHours() / 2), h: false, t: nå }));
  it('leggTilLogg: bare formål (ikke «alle»), høyst 60, nyeste sist', () => {
    expect(leggTilLogg([], 'alle')).toEqual([]); let l = []; for (let i = 0; i < LOGG_MAKS + 5; i++) l = leggTilLogg(l, i % 2 ? 'mot' : 'hjem', MAN_MORGEN + i); expect(l.length).toBe(LOGG_MAKS); expect(l[l.length - 1].t).toBe(MAN_MORGEN + LOGG_MAKS + 4);
  });
  it('for få valg → ingen endring; ≥ 5 i vinduet og ≥ 60 % → det dominerende først; ellers ingen', () => {
    expect(lærtRekkefølge(logg('hjem', LÆR_MIN_VALG - 1), MAN_MORGEN)).toEqual([]);
    expect(lærtRekkefølge(logg('hjem', LÆR_MIN_VALG), MAN_MORGEN)).toEqual(['hjem']);
    expect(lærtRekkefølge([...logg('hjem', 3), ...logg('mot', 3)], MAN_MORGEN)).toEqual([]);   // 50 % < 60 %
    expect(lærtRekkefølge([...logg('hjem', 4), ...logg('mot', 2)], MAN_MORGEN)).toEqual(['hjem']);   // 67 %
    expect(LÆR_ANDEL).toBe(0.6); expect(LÆR_MIN_VALG).toBe(5);
  });
  it('vinduet teller: hverdagsmorgen-valg påvirker ikke lørdagskvelden', () => {
    const l = logg('mot', 8, MAN_MORGEN); expect(lærtRekkefølge(l, MAN_MORGEN)).toEqual(['mot']); expect(lærtRekkefølge(l, LØR_KVELD)).toEqual([]);
  });
  it('noterValg logger lokalt (bare formål) og stempler tiden', () => {
    noterValg('mot', true); noterValg('alle', false); expect(lesLogg().map(e => e.v)).toEqual(['mot']); expect(Number(storage.get(VALG_TID_KEY))).toBe(MAN_MORGEN);
  });
});

describe('rekkefølgen på chippene', () => {
  const d = (kode, m) => ({ lines: [{ id: 'L' + kode, code: kode }], call: { serviceJourney: { line: { id: 'L' + kode } } }, calls: [] });
  const per = [{ synlige: [d('3'), d('73')], gruppe: x => (x.lines[0].code === '3' ? 'mot' : null), hjem: x => x.lines[0].code === '73' }];
  it('lært formål står først etter «alle»; uten lært rekkefølge som før (bare rekkefølge, ingen forhåndsvalg)', () => {
    expect(retningsvalg({ per, hjemListe: [{ id: 'h' }] }).chips.map(c => c.id)).toEqual(['alle', 'mot', 'hjem']);
    expect(retningsvalg({ per, hjemListe: [{ id: 'h' }], rekkefølge: ['hjem'] }).chips.map(c => c.id)).toEqual(['alle', 'hjem', 'mot']);
    expect(retningsvalg({ per, hjemListe: [{ id: 'h' }], rekkefølge: ['finnesikke'] }).chips.map(c => c.id)).toEqual(['alle', 'mot', 'hjem']);
  });
  it('kilden: auto.js og Reise sender lært rekkefølge til modellen, og tømmer ikke valget stille', () => {
    const a = readFileSync('src/views/auto.js', 'utf8'), r = readFileSync('src/views/reise/inngang.js', 'utf8');
    expect(a).toMatch(/lærtRekkefølge\(lesLogg\(\), nå\)/); expect(r).toMatch(/lært: lærtRekkefølge\(lesLogg\(\), nå\)/); expect(r).toMatch(/noterValg\(v, v !== 'alle'\)/);
  });
});
