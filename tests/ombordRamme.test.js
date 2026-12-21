// Om bord-kartet i Reisekort (skive 1): ekte spor delt ved deg, og rammen følger steget (deg + neste, deg + avstigning) — som Underveis.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ombordKart, delSpor, SPOR_AVVIK_M } from '../src/ombordKart.js';

const NÅ = Date.parse('2026-12-21T11:56:00+01:00');
const c = (id, navn, lat, lon, min) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } } });
// Sporet går rett sørover langs lon 10.80, hvert 0,001° (ca. 111 m), fra 59.930 til 59.880.
const SPOR = Array.from({ length: 51 }, (_, i) => [59.93 - i * 0.001, 10.8]);
const kand = (calls) => ({ nøkkel: 'SJ:3', linje: '3', front: 'Mortensrud', farge: 'EC700C', call: { serviceJourney: { line: { presentation: { colour: 'EC700C' } }, estimatedCalls: calls } } });
// Fem stopp igjen: Bøler (2 min), Bogerud (4), Skullerud (6), Mortensrud (8) — og Hellerud er passert.
const T = kand([c('H', 'Hellerud', 59.935, 10.8, -3), c('B', 'Bøler', 59.915, 10.8, 2), c('G', 'Bogerud', 59.905, 10.8, 4), c('S', 'Skullerud', 59.895, 10.8, 6), c('M', 'Mortensrud', 59.885, 10.8, 8)]);
const PÅ_VEI = { lat: 59.922, lon: 10.8002 };   // 1 km nord for Bøler, bare ved siden av sporet

describe('delSpor', () => {
  it('bak deg dempet, foran deg til avstigningen — ingenting etter avstigningen', () => {
    const d = delSpor(SPOR, PÅ_VEI, { lat: 59.895, lon: 10.8 });
    expect(d.på[0]).toBeCloseTo(59.922, 3);
    expect(d.bak[0]).toEqual(SPOR[0]); expect(d.bak[d.bak.length - 1]).toEqual(d.på);
    expect(d.foran[0]).toEqual(d.på); expect(d.foran[d.foran.length - 1][0]).toBeCloseTo(59.895, 3);
    expect(Math.min(...d.foran.map(p => p[0]))).toBeGreaterThan(59.894);   // ikke lenger sør enn Skullerud
  });
  it('uten spor, med for kort spor eller uten posisjon: ingen deling (kartet faller tilbake på stopp-for-stopp)', () => {
    expect(delSpor(null, PÅ_VEI, { lat: 59.9, lon: 10.8 })).toBeNull();
    expect(delSpor([[59.9, 10.8]], PÅ_VEI, { lat: 59.9, lon: 10.8 })).toBeNull();
    expect(delSpor(SPOR, null, { lat: 59.895, lon: 10.8 }).bak).toEqual([]);
  });
  it('langt fra sporet (tunnel, dårlig fiks): prikken tvinges ikke på linja; strekene går fra neste stopp', () => {
    const d = delSpor(SPOR, { lat: 59.922, lon: 10.84 }, { lat: 59.895, lon: 10.8 }, { lat: 59.915, lon: 10.8 });
    expect(d.på).toBeNull(); expect(d.bak).toEqual([]); expect(d.foran[0][0]).toBeCloseTo(59.915, 3);
    expect(SPOR_AVVIK_M).toBe(300);
  });
  it('avstigning før deg på sporet (motstridende data): ingen deling i stedet for en snudd strek', () => {
    expect(delSpor(SPOR, PÅ_VEI, { lat: 59.925, lon: 10.8 })).toBeNull();
  });
});

describe('ombordKart: spor og steg', () => {
  const ofteTil = (navn) => [navn];
  it('med spor: bak/foran er delt ved deg og linja foran ender på avstigningen', () => {
    const r = ombordKart({ k: T, nå: NÅ, pos: PÅ_VEI, ofte: ofteTil('Mortensrud'), spor: SPOR });
    expect(r.spor.bak.length).toBeGreaterThan(1); expect(r.spor.foran[r.spor.foran.length - 1][0]).toBeCloseTo(59.885, 3);
  });
  it('uten spor: spor er null, og stopp-for-stopp-linja som før', () => {
    const r = ombordKart({ k: T, nå: NÅ, pos: PÅ_VEI, ofte: ofteTil('Mortensrud') });
    expect(r.spor).toBeNull(); expect(r.stopp.map(s => s.name)).toEqual(['', 'Bøler', 'Bogerud', 'Skullerud', 'Mortensrud']);
  });
  it('steg «ombord» (langt igjen): rammen er deg + neste stopp på zoom 15, ikke hele turen', () => {
    const r = ombordKart({ k: T, nå: NÅ, pos: PÅ_VEI, ofte: ofteTil('Mortensrud'), spor: SPOR });
    expect(r.steg).toBe('ombord'); expect(r.ramme.maks).toBe(15);
    expect(r.ramme.pts).toEqual([[PÅ_VEI.lat, PÅ_VEI.lon], [59.915, 10.8]]);
  });
  it('steg «nær-av» (≤ 2 stopp eller ≤ 90 s): rammen er deg + avstigningen på zoom 16', () => {
    const r = ombordKart({ k: T, nå: NÅ + 5.5 * 60000, pos: { lat: 59.9, lon: 10.8 }, ofte: ofteTil('Mortensrud'), spor: SPOR });   // Skullerud 0,5 min unna, Mortensrud igjen
    expect(r.steg).toBe('nær-av'); expect(r.ramme.maks).toBe(16);
    expect(r.ramme.pts[1]).toEqual([59.885, 10.8]);
    const to = ombordKart({ k: T, nå: NÅ + 4.5 * 60000, pos: { lat: 59.91, lon: 10.8 }, ofte: ofteTil('Mortensrud') });   // 2 stopp igjen (Skullerud, Mortensrud), men 3,5 min til avstigning
    expect(to.steg).toBe('nær-av');
  });
  it('nøkkelen endres når sporet kommer og når steget skifter, men ikke med posisjonen', () => {
    const a = ombordKart({ k: T, nå: NÅ, pos: PÅ_VEI, ofte: ofteTil('Mortensrud') }).nøkkel;
    expect(ombordKart({ k: T, nå: NÅ, pos: { lat: 59.9, lon: 10.8 }, ofte: ofteTil('Mortensrud') }).nøkkel).toBe(a);
    expect(ombordKart({ k: T, nå: NÅ, pos: PÅ_VEI, ofte: ofteTil('Mortensrud'), spor: SPOR }).nøkkel).not.toBe(a);
  });
});

describe('nær avstigning på tid alene (mange stopp tett, ≤ 90 s)', () => {
  const FLERE = kand([c('A', 'A', 59.92, 10.8, 1.9), c('B', 'B', 59.91, 10.8, 2), c('C', 'C', 59.9, 10.8, 2.1), c('D', 'D', 59.89, 10.8, 3)]);
  it('over 90 s: «ombord»; under 90 s med samme neste stopp: «nær-av» (tid teller, ikke bare antall stopp)', () => {
    const tidlig = ombordKart({ k: FLERE, nå: NÅ, pos: PÅ_VEI, ofte: ['D'] }), sent = ombordKart({ k: FLERE, nå: NÅ + 1.8 * 60000, pos: PÅ_VEI, ofte: ['D'] });
    expect(tidlig.steg).toBe('ombord'); expect(sent.steg).toBe('nær-av'); expect(sent.neste.id).toBe(tidlig.neste.id);
    expect(sent.nøkkel).not.toBe(tidlig.nøkkel);   // steget er med i nøkkelen: rammen settes på nytt når steget skifter
  });
});

describe('koblingen i auto.js', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  const g = s.slice(s.indexOf('if (_ombKart) {'), s.indexOf('// ── FRAME FIRST, THEN DRAW'));
  it('rammen kommer fra steget, ikke fra alle resterende stopp', () => {
    expect(g).toMatch(/const rr = _ombKart\.ramme/); expect(g).toMatch(/const pts2 = rr \? rr\.pts :/); expect(g).toMatch(/maxZoom: rr \? rr\.maks :/);
  });
  it('sporet leses fra hurtigbufferen og hentes; bak dempes, foran har linjefarge og mellomstopp', () => {
    expect(s).toMatch(/journeyShapeCached\(\(turK\(hentOmbord\(\)\)/);
    expect(g).toMatch(/_ombKart\.spor/); expect(g).toMatch(/opacity:\s*0\.3/); expect(g).toMatch(/dots:\s*true/);
  });
});
