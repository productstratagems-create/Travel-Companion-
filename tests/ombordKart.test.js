import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ombordKart } from '../src/ombordKart.js';
import { ombordModus } from '../src/ombordTilstand.js';
const NÅ = Date.parse('2026-12-18T08:30:00+01:00');
const c = (id, navn, lat, lon, min) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } } });
const kand = (calls) => ({ nøkkel: 'SJ:3', linje: '3', front: 'Kolsås', farge: 'EC700C', call: { serviceJourney: { line: { presentation: { colour: 'EC700C' } }, estimatedCalls: calls } } });
const T3 = kand([c('A', 'Brynseng', 59.9, 10.8, -5), c('B', 'Hellerud', 59.91, 10.81, 1), c('C', 'Tøyen', 59.915, 10.77, 5), c('D', 'Jernbanetorget', 59.911, 10.75, 8)]);
const snap = (kilde) => ({ nå: NÅ, dom: { kind: 'vet-ikke', kandidater: [] }, lås: { k: { nøkkel: 'SJ:3', linje: '3', front: 'Kolsås' }, kilde }, påLinja: null });
describe('ombordModus: bare bekreftet tur gir ombord-kart', () => {
  it('tabell', () => {
    expect(ombordModus(snap('sikker'))).toBe('ombord'); expect(ombordModus(snap('valgt'))).toBe('ombord'); expect(ombordModus(snap('reise'))).toBe('ombord');
    expect(ombordModus(snap('gjettet'))).toBe('stopp'); expect(ombordModus(null)).toBe('stopp');
    expect(ombordModus(snap('sikker'), true)).toBe('stopp');   // egen reise har eget kart
  });
});
describe('ombordKart', () => {
  it('trasé fra deg og fram; passerte stopp utelatt; neste og avstigning (siste når mål er ukjent)', () => {
    const r = ombordKart({ k: T3, nå: NÅ, pos: { lat: 59.905, lon: 10.8 } });
    expect(r.stopp.map(s => s.name)).toEqual(['', 'Hellerud', 'Tøyen', 'Jernbanetorget']);
    expect(r.neste.name).toBe('Hellerud'); expect(r.avstigning.name).toBe('Jernbanetorget'); expect(r.farge).toBe('#EC700C');
  });
  it('kjent mål avgrenser trasé og avstigning', () => {
    const r = ombordKart({ k: T3, nå: NÅ, ofte: ['Tøyen'] });
    expect(r.avstigning.name).toBe('Tøyen'); expect(r.stopp.map(s => s.name)).toEqual(['Hellerud', 'Tøyen']);
  });
  it('uten koordinater, uten tur eller uten stopp igjen: null (ingen gjetting)', () => {
    expect(ombordKart({ k: null, nå: NÅ })).toBeNull();
    expect(ombordKart({ k: kand([c('A', 'X', null, null, 3)]), nå: NÅ })).toBeNull();
    expect(ombordKart({ k: kand([c('A', 'X', 59, 10, -3)]), nå: NÅ })).toBeNull();
  });
  it('nøkkelen endres med neste stopp (kartet tegnes på nytt), ikke med posisjonen', () => {
    const a = ombordKart({ k: T3, nå: NÅ, pos: { lat: 59.9, lon: 10.8 } }).nøkkel;
    expect(ombordKart({ k: T3, nå: NÅ, pos: { lat: 59.95, lon: 10.9 } }).nøkkel).toBe(a);
    expect(ombordKart({ k: T3, nå: NÅ + 2 * 60000 }).nøkkel).not.toBe(a);
  });
});
describe('_renderMap bruker ombord-modus', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('kartnøkkel og rKey har ombord-leddet, og greina tegner ikke gangsti', () => {
    expect(s).toMatch(/'\|om' \+ \(_ombKart \? _ombKart\.nøkkel : '-'\)/);
    expect(s).toMatch(/\(_ombKart \? 'om:' \+ _ombKart\.nøkkel/);
    const g = s.slice(s.indexOf('if (_ombKart) {'), s.indexOf('// ── FRAME FIRST, THEN DRAW'));
    expect(g).toContain('return;'); expect(g).not.toMatch(/drawWalk|_atGangTil|walkPts/);
    expect(s).toMatch(/ombordModus\(hentOmbord\(\)\) === 'ombord'/);
  });
});
