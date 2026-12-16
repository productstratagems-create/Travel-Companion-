// Flyplass som reisemål, steg 2 (v1.218.557): chipen «mot flyplassen» i den ene chip-modellen (Auto-tavle/Reisekort og Reise leser den).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { retningsvalg, filtrerRetning, AT_RETNINGER, AT_RETNING_TEKST, tomForklaring } from '../src/retningsvalg.js';
import { flyDom, retningDom, hjemoverDom } from '../src/reiseoppgaver.js';
import { nærmesteFlyplass, flyKortnavn, flyTekst, FLYPLASSER } from '../src/api/flyplasser.js';
import { byggUtvalg } from '../src/views/reise/inngang.js';

const NÅ = Date.parse('2026-12-16T08:00:00+01:00');
const st = (id, name, lat, lon) => ({ id, name, lat, lon });
const S = { OSLO: st('NSR:StopPlace:3', 'Oslo S', 59.9110, 10.7500), LST: st('NSR:StopPlace:31', 'Lillestrøm', 59.9556, 11.0494), OSL: st('NSR:StopPlace:32', 'Oslo lufthavn', 60.1939, 11.1004), DRM: st('NSR:StopPlace:33', 'Drammen', 59.7440, 10.2040), SKI: st('NSR:StopPlace:34', 'Ski', 59.7197, 10.8346) };
const kall = (stopp, min, kode, mode) => ({ quay: { id: 'Q' + stopp[0].id.slice(-2) }, serviceJourney: { line: { id: 'L:' + kode, publicCode: kode, transportMode: mode }, estimatedCalls: stopp.map((s, i) => ({ quay: { id: 'q' + s.id.slice(-2), name: s.name, stopPlace: { id: s.id, name: s.name, latitude: s.lat, longitude: s.lon }, latitude: s.lat, longitude: s.lon }, aimedArrivalTime: new Date(NÅ + (min + i * 8) * 60000).toISOString(), expectedArrivalTime: new Date(NÅ + (min + i * 8) * 60000).toISOString() })) } });
const dir = (stopp, min, kode = 'F1', mode = 'rail') => { const c = kall(stopp, min, kode, mode); return { frontText: stopp[stopp.length - 1].name, lines: [{ id: 'L:' + kode, code: kode, mode }], calls: [{ ms: NÅ + min * 60000, call: c }], call: c, nextMs: NÅ + min * 60000 }; };
const uten = (kode = 'F9') => ({ lines: [{ id: 'L:' + kode, code: kode }], call: { quay: { id: 'x' }, serviceJourney: { line: { id: 'L:' + kode } } }, calls: [{ ms: NÅ + 6 * 60000, call: { quay: { id: 'x' }, serviceJourney: { line: { id: 'L:' + kode } } } }] });
const fly = nærmesteFlyplass(S.OSLO);
const per = (her, dirs, flyplass = fly) => { const ktx = { her, fraNavn: her.name, gang: 8, nå: NÅ, hjemListe: [], flyplass }; return [{ synlige: dirs, gruppe: d => retningDom(d, ktx), hjem: d => !!hjemoverDom(d, ktx).hjem, fly: d => flyDom(d, ktx) }]; };
const id = r => r.chips.map(c => c.id + (c.tom ? ':tom' : ''));

describe('flyDom', () => {
  it('toget mot Gardermoen er «mot»; bussen mot Drammen er ikke; stoppliste mangler er «ukjent»', () => {
    const ktx = { her: S.OSLO, fraNavn: S.OSLO.name, gang: 8, nå: NÅ, flyplass: fly };
    expect(flyDom(dir([S.OSLO, S.LST, S.OSL], 6), ktx)).toBe('mot');
    expect(flyDom(dir([S.OSLO, S.DRM], 9, '12', 'bus'), ktx)).toBeNull();
    expect(flyDom(uten(), ktx)).toBe('ukjent');
  });
  it('uten flyplass innen radius: alltid null (ingen påstand)', () => {
    expect(flyDom(dir([S.OSLO, S.LST, S.OSL], 6), { her: S.OSLO, fraNavn: 'Oslo S', nå: NÅ, flyplass: null })).toBeNull();
    expect(flyDom(uten(), { her: S.OSLO, fraNavn: 'Oslo S', nå: NÅ, flyplass: null })).toBeNull();   // ukjent stoppliste er heller ikke «ukjent» uten flyplass
  });
});
describe('«mot flyplassen» betyr at linja går dit (målt i ekte app)', () => {
  it('en linje som bare kommer nærmere (Lillestrøm, 18 km unna) er ikke mot flyplassen; toget til flyplassen er', () => {
    const ktx = { her: S.OSLO, fraNavn: S.OSLO.name, gang: 8, nå: NÅ, flyplass: fly };
    expect(flyDom(dir([S.OSLO, S.LST], 6, 'R', 'rail'), ktx)).toBeNull();
    expect(flyDom(dir([S.OSLO, S.LST, S.OSL], 6), ktx)).toBe('mot');
  });
});
describe('navn og tekst', () => {
  it('kortnavn: Gardermoen, Flesland, «Bodø lufthavn» (ingen eget tilnavn)', () => {
    const f = k => FLYPLASSER.find(x => x.kode === k);
    expect(flyKortnavn(f('OSL'))).toBe('Gardermoen'); expect(flyKortnavn(f('BGO'))).toBe('Flesland'); expect(flyKortnavn(f('BOO'))).toBe('Bodø lufthavn'); expect(flyKortnavn(f('EVE'))).toBe('Evenes');
    expect(flyTekst(f('OSL'))).toBe('mot Gardermoen'); expect(flyTekst(null)).toBe('mot flyplassen');
  });
  it('AT_RETNINGER har fly; tekst og forklaring finnes', () => {
    expect(AT_RETNINGER).toContain('fly'); expect(AT_RETNING_TEKST.fly).toBe('mot flyplassen'); expect(tomForklaring('fly')).toBe('ingen herfra går mot flyplassen nå');
  });
});
describe('chip-modellen', () => {
  const T = dir([S.OSLO, S.LST, S.OSL], 6), B = dir([S.OSLO, S.DRM], 9, '12', 'bus'), SK = dir([S.OSLO, S.SKI], 11, 'L2', 'rail');
  it('flyChip står når en flyplass er innen radius, etter «hjemover», med linjene som går dit', () => {
    const r = retningsvalg({ per: per(S.OSLO, [T, B, SK]), flyNavn: 'mot Gardermoen' });
    expect(id(r)).toEqual(['alle', 'mot:tom', 'hjem:tom', 'fly', 'andre']); expect(r.chips.find(c => c.id === 'fly').linjer).toEqual(['F1']);
    expect(r.chips.find(c => c.id === 'fly').tekst).toBe('mot Gardermoen');
  });
  it('dempet og forklart når ingenting går dit; ingen chip uten flyplass i nærheten', () => {
    const r = retningsvalg({ per: per(S.OSLO, [B, SK]), flyNavn: 'mot Gardermoen' });
    expect(id(r)).toContain('fly:tom'); expect(r.chips.find(c => c.id === 'fly').forklaring).toBe(tomForklaring('fly'));
    expect(id(retningsvalg({ per: per(S.OSLO, [T, B], null), flyNavn: null }))).not.toContain('fly');
  });
  it('filtrerRetning: «fly» slipper gjennom mot + ukjent, aldri bort fra (ukjent filtreres ikke bort)', () => {
    const T3 = uten(), p = per(S.OSLO, [T, B, T3])[0];
    expect(filtrerRetning([T, B, T3], 'fly', p.gruppe, p.hjem, () => null, p.fly)).toEqual([T, T3]);
    expect(filtrerRetning([T, B, T3], 'alle', p.gruppe, p.hjem, () => null, p.fly)).toEqual([T, B, T3]);
  });
  it('rekkefølge i modellen med områder: fly står før områdene', () => {
    const r = retningsvalg({ per: per(S.OSLO, [T, B]), flyNavn: 'mot Gardermoen', omrIder: ['omr:a'] });
    expect(id(r).indexOf('fly')).toBeGreaterThan(id(r).indexOf('hjem:tom'));
  });
});
describe('arkitektur: presentasjonen eier ikke flyplassregelen', () => {
  it('filtrerRetning kaller domenets iFlyplass; regelen bor i reiseoppgaver.js', () => {
    expect(readFileSync('src/retningsvalg.js', 'utf8')).toMatch(/if \(valg === 'fly'\) return iFlyplass\(dirs, fly\);/);
    expect(readFileSync('src/reiseoppgaver.js', 'utf8')).toMatch(/export function iFlyplass\(/);
  });
});
describe('Reise (byggUtvalg) leser den samme modellen', () => {
  const stopp = [{ id: S.OSLO.id, navn: S.OSLO.name, lat: S.OSLO.lat, lon: S.OSLO.lon, gangMin: 8, raw: [dir([S.OSLO, S.LST, S.OSL], 6), dir([S.OSLO, S.DRM], 9, '12', 'bus'), dir([S.OSLO, S.SKI], 11, 'L2', 'rail')] }];
  it('knappene har «mot Gardermoen» og valget filtrerer til toget', () => {
    const u = byggUtvalg({ stopp, nå: NÅ });
    expect(u.knapper.find(k => k.id === 'fly')).toMatchObject({ tekst: 'mot Gardermoen', tom: false });
    const v = byggUtvalg({ stopp, nå: NÅ, retning: 'fly' });
    expect(v.aktiv).toBe('fly'); expect([...v.valgte].map(d => d.lines[0].code)).toEqual(['F1']);
  });
  it('lagres som de andre valgene (gyldig valg)', () => { expect(readFileSync('src/views/reise/inngang.js', 'utf8')).toMatch(/AT_RETNINGER\.includes\(v\)/); });
});
describe('Auto-tavle/Reisekort bruker samme definisjoner', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('flyDom + nærmesteFlyplass i tavla og i hurtigvalg-filteret; chiptekst fra flyTekst', () => {
    expect(a).toMatch(/fly: d => flyDom\(d, /); expect(a).toMatch(/flyNavn: _flyNavn/); expect(a).toMatch(/k === 'fly' \? /);
    expect(a).toMatch(/filtrerRetning\(dirs, valg, d => retningGruppe\([^;]*d => flyDom\(d, /);
  });
});
