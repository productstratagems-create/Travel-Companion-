// Flyplass: stoppet nærmest flyplassen også i avgangsdetaljene og på kartet (v1.218.566).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FLYPLASSER, stoppNærmestFlyplass, flyRammePunkter, FLY_RAMME_KM } from '../src/api/flyplasser.js';
import { flyAvFraBein } from '../src/flyAvReise.js';
import { flyAvDetaljHtml } from '../src/ui/flyFrist.js';

const OSL = FLYPLASSER.find(f => f.kode === 'OSL');
const sted = (navn, dLat, dLon) => ({ latitude: OSL.lat + dLat, longitude: OSL.lon + dLon, name: navn });
const bein = (fra, til, mode = 'rail') => ({ mode, fromPlace: fra, toPlace: til });
describe('stoppNærmestFlyplass bærer koordinatene (kartet trenger dem)', () => {
  it('lat/lon følger med', () => {
    const r = stoppNærmestFlyplass([{ name: 'G', id: 'x', lat: OSL.lat + 0.001, lon: OSL.lon }], OSL);
    expect(r.lat).toBeCloseTo(OSL.lat + 0.001, 5); expect(r.lon).toBeCloseTo(OSL.lon, 5);
  });
});
describe('flyAvFraBein: alle kollektivetapper, ikke bare første', () => {
  it('reise med bytte: det av alle etappenes stopp som ligger nærmest flyplassen', () => {
    const r = flyAvFraBein([bein(sted('Oslo S', -0.28, -0.35), sted('Lillestrøm', -0.24, -0.05)), { mode: 'foot', fromPlace: sted('x', 0, 0), toPlace: sted('y', 0, 0) }, bein(sted('Lillestrøm', -0.24, -0.05), sted('Oslo lufthavn', 0.0005, -0.0005))], OSL);
    expect(r.navn).toBe('Oslo lufthavn'); expect(r.m).toBeLessThan(100);
  });
  it('gange teller ikke; ingen koordinater / ingen bein / ingen flyplass → null', () => {
    expect(flyAvFraBein([{ mode: 'foot', fromPlace: sted('a', 0, 0), toPlace: sted('b', 0, 0) }], OSL)).toBeNull();
    expect(flyAvFraBein([bein({ name: 'u' }, { name: 'v' })], OSL)).toBeNull(); expect(flyAvFraBein([], OSL)).toBeNull(); expect(flyAvFraBein(null, OSL)).toBeNull();
    expect(flyAvFraBein([bein(sted('a', 0.01, 0), sted('b', 0.02, 0))], null)).toBeNull();
  });
});
describe('flyRammePunkter: flyplassen i rammen bare når den er nær', () => {
  const bruker = { lat: OSL.lat - 0.05, lon: OSL.lon };   // ca. 5,5 km unna
  it('innen FLY_RAMME_KM: flyplassen og «av her»-stoppet er med', () => {
    expect(FLY_RAMME_KM).toBe(12);
    const p = flyRammePunkter(bruker, OSL, { lat: OSL.lat - 0.002, lon: OSL.lon });
    expect(p).toEqual([[OSL.lat, OSL.lon], [OSL.lat - 0.002, OSL.lon]]);
  });
  it('lenger unna (35 km til Oslo S): ingen punkter — lokalkartet zoomes ikke ut til regionnivå', () => {
    expect(flyRammePunkter({ lat: 59.911, lon: 10.75 }, OSL, { lat: OSL.lat, lon: OSL.lon })).toEqual([]);
    expect(flyRammePunkter(null, OSL, null)).toEqual([]); expect(flyRammePunkter(bruker, null, null)).toEqual([]);
  });
});
describe('flyAvDetaljHtml (avgangsdetaljene)', () => {
  it('«✈ Gå av ved … · ved flyplassen», tom uten opplysning, escaped', () => {
    expect(flyAvDetaljHtml({ navn: 'Oslo lufthavn stasjon', m: 227 })).toContain('✈ Gå av ved Oslo lufthavn stasjon · ved flyplassen');
    expect(flyAvDetaljHtml(null)).toBe(''); expect(flyAvDetaljHtml({ navn: '<b>x</b>', m: 5000 })).not.toContain('<b>');
  });
});
describe('bindinger', () => {
  const a = readFileSync('src/views/auto.js', 'utf8'), s = readFileSync('src/views/selected.js', 'utf8');
  it('auto.js legger _flyAv på det som åpnes (rad, kombi, flyrad) — bare i flyplass-chipen', () => {
    expect((a.match(/c\._flyAv = /g) || []).length).toBeGreaterThanOrEqual(3); expect(a).toMatch(/_atRetning === 'fly'[^\n]*c\._flyAv|c\._flyAv = _atRetning === 'fly'/);
  });
  it('selected.js viser linja fra _flyAv', () => { expect(s).toMatch(/flyAvDetaljHtml\(c\._flyAv\)/); });
  it('kartet: flyplass + «av her» tegnes bare for «fly», med ro og i nøkkelen og rammen', () => {
    expect(a).toMatch(/if \(_atRetning === 'fly' && _flyKart\)/); expect(a).toMatch(/'\|f' \+ \(_flyKart/); expect(a).toMatch(/flyRammePunkter\(userPos, /); expect(a).toMatch(/roligVerdi\(_roFly, /);
  });
});
