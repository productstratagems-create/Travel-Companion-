// v1.218.732 — Kjøretøyposisjoner på tavla: Enturs data eller ingen markør. Ingen posisjon på en rett strek mellom stopp; målt posisjon snappes bare til Enturs form.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { plasserKjøretøy, _interpolateOnPath, _posVedStopp } from '../src/api/forventetPos.js';

const T0 = Date.UTC(2026, 10, 24, 15, 0);
const MIN = 60_000;
const iso = ms => new Date(ms).toISOString();
const kai = (lat, lon) => ({ latitude: lat, longitude: lon });
// To stopp ~1,1 km fra hverandre; bussen forlater A 15:00, er ved B 15:10 (står til 15:11).
const sjc = [
  { quay: kai(59.8617, 10.8285), expectedArrivalTime: iso(T0 - MIN), expectedDepartureTime: iso(T0) },
  { quay: kai(59.8710, 10.8285), expectedArrivalTime: iso(T0 + 10 * MIN), expectedDepartureTime: iso(T0 + 11 * MIN) },
];
// Enturs form mellom stoppene: en bue ØST for den rette linja (kjøretøyet svinger ut).
const FORM = [[59.8617, 10.8285], [59.8650, 10.8330], [59.8680, 10.8330], [59.8710, 10.8285]];
const MIDT = T0 + 5 * MIN;

describe('plasserKjøretøy (v1.218.732)', () => {
  it('REPRODUKSJON: gamle `_interpolateOnPath` uten form ga et punkt på den rette streken mellom kaiene', () => {
    const gammel = _interpolateOnPath(sjc, MIDT, null);
    expect(gammel).not.toBeNull();
    expect(gammel.lon).toBeCloseTo(10.8285, 4);   // rett nord: ingen svinger
  });
  it('uten sanntid og uten form, mellom stopp → ingen markør', () => {
    expect(plasserKjøretøy({ sjc, now: MIDT, form: null, snapDist: 25 })).toBeNull();
    expect(plasserKjøretøy({ sjc, now: MIDT, form: [], snapDist: 25 })).toBeNull();
  });
  it('med Enturs form → et punkt PÅ formen (ikke på den rette streken)', () => {
    const r = plasserKjøretøy({ sjc, now: MIDT, form: FORM, snapDist: 25 });
    expect(r.estimert).toBe(true);
    expect(r.pos.lon).toBeGreaterThan(10.829);   // på buen, øst for rett linje
  });
  it('står ved stopp uten form → stoppets koordinater; parkert ved første stopp; ferdig tur → null', () => {
    const tre = [...sjc, { quay: kai(59.8800, 10.8285), expectedArrivalTime: iso(T0 + 20 * MIN), expectedDepartureTime: iso(T0 + 20 * MIN) }];
    const ved = plasserKjøretøy({ sjc: tre, now: T0 + 10.5 * MIN, form: null, snapDist: 25 });
    expect(ved.pos).toEqual({ lat: 59.871, lon: 10.8285 });
    const parkert = plasserKjøretøy({ sjc, now: T0 - 30_000, form: null, snapDist: 25 });
    expect(parkert.pos).toEqual({ lat: 59.8617, lon: 10.8285 });
    expect(plasserKjøretøy({ sjc, now: T0 + 30 * MIN, form: FORM, snapDist: 25 })).toBeNull();
    expect(_posVedStopp(sjc, MIDT)).toBeNull();
  });
  it('sanntid: innen snapDist → på formen med formens retning; utenfor → der den ble målt; uten form → der den ble målt', () => {
    const nær = { lat: 59.8650, lon: 10.83302, bearing: 123 };   // ~1 m fra formen
    const r = plasserKjøretøy({ live: nær, sjc, now: MIDT, form: FORM, snapDist: 25 });
    expect(r.estimert).toBe(false);
    expect(r.pos.lon).toBeCloseTo(10.833, 3);
    expect(r.bearing).not.toBe(123);   // formens tangent, ikke målerens
    const fjern = { lat: 59.8650, lon: 10.8400, bearing: 77 };   // ~370 m fra formen
    expect(plasserKjøretøy({ live: fjern, sjc, now: MIDT, form: FORM, snapDist: 25 })).toMatchObject({ pos: { lat: 59.865, lon: 10.84 }, bearing: 77 });
    expect(plasserKjøretøy({ live: nær, sjc, now: MIDT, form: null, snapDist: 25 })).toMatchObject({ pos: { lat: 59.865, lon: 10.83302 }, bearing: 123 });
  });
  it('formen finnes men dekker ikke stoppene → ingen markør (ikke en rett strek mellom kaiene)', () => {
    const feil = [[60.5, 11.5], [60.6, 11.6], [60.7, 11.7]];   // en annen trase, langt unna
    expect(plasserKjøretøy({ sjc, now: MIDT, form: feil, snapDist: 25 })).toBeNull();
    expect(_interpolateOnPath(sjc, MIDT, feil, { kjede: false })).toBeNull();
    expect(_interpolateOnPath(sjc, MIDT, feil)).not.toBeNull();   // Underveis/standard uendret
  });
  it('kilde: tavla plasserer via plasserKjøretøy, snapper bare til formen', () => {
    const b = readFileSync('src/views/board.js', 'utf8');
    expect(b).toMatch(/plasserKjøretøy\(\{ live, sjc, now, form:/);
    expect(b).not.toMatch(/_interpolateOnPath\(sjc, now, path\)/);
    expect(b).toMatch(/snapToCorridor\(pos, _bFormPts, _bRouteSnapDist\)/);
  });
});
