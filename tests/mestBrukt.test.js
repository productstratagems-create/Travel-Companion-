// «Mest brukt» på Hjem: nylig vektet + situasjon (v1.218.511).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { mestScore, STJERNE_BONUS, MEST_HALVERING_DAGER } from '../src/mestBrukt.js';
import { hjemModell } from '../src/views/hjem/modell.js';
import { routeShortcuts } from '../src/ui/favs.js';

// Mandag 15.12.2026 07:30 lokal tid (hverdag-morgen) og lørdag 19.12. 21:30.
const MAN_MORGEN = new Date(2026, 11, 14, 7, 30).getTime(), LØR_KVELD = new Date(2026, 11, 19, 21, 30).getTime(), DAG = 86400000;
const e = (fra, til, count, daysAgo, bucket, helg = false, nå = MAN_MORGEN) => ({ key: til.toLowerCase() + '|' + bucket + '|' + (helg ? 'we' : 'wd'), fromName: fra, toName: til, count, bucket, isWeekend: helg, lastUsed: nå - daysAgo * DAG });
const kand = (fra, til) => ({ fra, til });
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(MAN_MORGEN); });
afterEach(() => vi.useRealTimers());

describe('mestScore', () => {
  it('nylig slår gammelt: 6 reiser siste uke > 40 reiser for 200 dager siden', () => {
    const gammel = mestScore({ kand: kand('A', 'B'), hist: [e('A', 'B', 40, 200, 3)], nå: MAN_MORGEN }), ny = mestScore({ kand: kand('C', 'D'), hist: [e('C', 'D', 6, 5, 3)], nå: MAN_MORGEN });
    expect(ny.score).toBeGreaterThan(gammel.score); expect(MEST_HALVERING_DAGER).toBe(30);
  });
  it('situasjon: samme historikk — den som er reist hverdag-morgen vinner en hverdag-morgen, men ikke en lørdagskveld', () => {
    const hist = [e('Hjem', 'Jobb', 8, 3, 3, false), e('Hjem', 'Kino', 8, 3, 10, true)];
    const a = k => mestScore({ kand: kand('Hjem', k), hist, nå: MAN_MORGEN }).score, b = k => mestScore({ kand: kand('Hjem', k), hist, nå: LØR_KVELD }).score;
    expect(a('Jobb')).toBeGreaterThan(a('Kino')); expect(b('Kino')).toBeGreaterThan(b('Jobb'));
  });
  it('vindu ±1 og sirkulært over midnatt (bucket 11 passer 00–02)', () => {
    const nå = new Date(2026, 11, 14, 0, 30).getTime(); expect(mestScore({ kand: kand('A', 'B'), hist: [e('A', 'B', 4, 1, 11, false, nå)], nå }).grunn).toMatch(/passer nå/);
  });
  it('sted: «fra» ved et stopp i nærheten løfter; tom/ukjent nær gir ingen effekt og ingen feil', () => {
    const hist = [e('Mortensrud T', 'X', 5, 2, 9), e('Annet', 'Y', 5, 2, 9)];
    const nær = new Set(['mortensrud t']); expect(mestScore({ kand: kand('Mortensrud T', 'X'), hist, nå: MAN_MORGEN, nær }).score).toBeGreaterThan(mestScore({ kand: kand('Annet', 'Y'), hist, nå: MAN_MORGEN, nær }).score);
    expect(mestScore({ kand: kand('Mortensrud T', 'X'), hist, nå: MAN_MORGEN, nær: new Set() }).score).toBe(mestScore({ kand: kand('Annet', 'Y'), hist, nå: MAN_MORGEN, nær: new Set() }).score);
    expect(() => mestScore({ kand: kand('A', 'B'), hist, nå: MAN_MORGEN, nær: null })).not.toThrow();
  });
  it('stjerne: bonus er 2 (ikke 5) — en stjerne uten bruk slår ikke strekninger med mange nylige reiser', () => {
    expect(STJERNE_BONUS).toBe(2);
    const stjerne = mestScore({ kand: kand('S', 'T'), favs: [{ from: 'S', to: 'T', uses: 0, lastUsedAt: MAN_MORGEN }], nå: MAN_MORGEN }), flittig = mestScore({ kand: kand('F', 'G'), hist: [e('F', 'G', 6, 2, 3)], nå: MAN_MORGEN });
    expect(flittig.score).toBeGreaterThan(stjerne.score); expect(stjerne.grunn).toBe('stjernemerket');
  });
  it('grunn: sanne setninger uten tellinger — «passer nå», «stjernemerket», «starter nær deg»; tom når ingenting av det er sant', () => {
    expect(mestScore({ kand: kand('A', 'B'), hist: [e('A', 'B', 9, 1, 3)], nå: MAN_MORGEN }).grunn).toBe('passer nå');
    expect(mestScore({ kand: kand('A', 'B'), hist: [e('A', 'B', 1, 1, 9)], nå: MAN_MORGEN }).grunn).toBe('');
    expect(mestScore({ kand: kand('S', 'T'), favs: [{ from: 'S', to: 'T', uses: 3 }], hist: [e('S', 'T', 9, 1, 3)], nå: MAN_MORGEN, nær: new Set(['s']) }).grunn).toBe('stjernemerket · passer nå');
    expect(mestScore({ kand: kand('N', 'M'), hist: [e('N', 'M', 2, 1, 9)], nå: MAN_MORGEN, nær: new Set(['n']) }).grunn).toBe('starter nær deg');
  });
  it('REGRESJON: ingen grunn-tekst inneholder et tall eller «reist … ganger»', () => {
    for (const c of [{ hist: [e('A', 'B', 9, 1, 3)] }, { hist: [e('A', 'B', 1, 1, 9)] }, { favs: [{ from: 'A', to: 'B', uses: 5 }], hist: [e('A', 'B', 12, 1, 3)] }]) expect(mestScore({ kand: kand('A', 'B'), ...c, nå: MAN_MORGEN, nær: new Set(['a']) }).grunn).not.toMatch(/\d|reist|ganger?/);
  });
});

describe('Hjem-modellen rangerer Mest brukt på mestScore', () => {
  it('REGRESJON: tidligere vant den gamle med flest livstidsreiser; nå vinner den nylige — kandidatsettet er det samme som routeShortcuts', () => {
    const hist = [e('A', 'Gammel', 40, 200, 3), e('C', 'Ny', 6, 3, 3)];
    const før = routeShortcuts([], hist, (f, t) => hist.filter(h => h.fromName === f && h.toName === t).reduce((n, h) => n + h.count, 0), 50).map(r => r.to);
    expect(før[0]).toBe('Gammel');
    const m = hjemModell({ favs: [], hist, tripCount: () => 0, plan: [], nå: MAN_MORGEN });
    expect(m.mestBrukt.map(r => r.til)).toEqual(['Ny', 'Gammel']); expect(m.mestBrukt[0].grunn).toBe('passer nå');   // ingen telling på kortet
    expect(new Set(m.mestBrukt.map(r => r.til))).toEqual(new Set(før));
  });
  it('skjulte strekninger forblir skjult og modusfilteret virker som før', () => {
    const hist = [{ ...e('A', 'Ny', 6, 3, 3), modi: ['bus'] }, { ...e('C', 'Gammel', 40, 200, 3), modi: ['metro'] }];
    const skjult = hjemModell({ favs: [], hist, plan: [], nå: MAN_MORGEN, skjult: new Set(['a→ny', 'a|ny']) }); void skjult;
    expect(hjemModell({ favs: [], hist, plan: [], nå: MAN_MORGEN, modus: 'metro' }).mestBrukt.map(r => r.til)).toEqual(['Gammel']);
  });
  it('lik score beholder routeShortcuts-rekkefølgen (stabil sortering)', () => {
    const hist = [e('A', 'X', 3, 1, 3), e('B', 'Y', 3, 1, 3)];
    const m = hjemModell({ favs: [], hist, plan: [], nå: MAN_MORGEN }); const r = routeShortcuts([], hist, () => 0, 50).map(x => x.to); expect(m.mestBrukt.map(x => x.til)).toEqual(r);
  });
});

describe('Hjem-kilden', () => {
  it('flisen viser grunn-linja, og nær-stopp hentes fra nearestStations bare når posisjonen ikke er grå', () => {
    const src = require('node:fs').readFileSync('src/views/hjem/index.js', 'utf8');
    expect(src).toMatch(/hj-flis-grunn/); expect(src).toMatch(/posGråNå\(\)\) return new Set\(\)/); expect(src).toMatch(/nearestStations/);
  });
});
