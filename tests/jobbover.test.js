// v1.218.608: JOBBOVER — likeverdig reisekontekst ved siden av hjemover (src/reisekontekst.js, produktstrategien kap. 8.3).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { retningsvalg, filtrerRetning, tomForklaring } from '../src/retningsvalg.js';
import { retningDom, hjemoverDom, jobboverDom } from '../src/reiseoppgaver.js';
import { egneStopp, kontekstStopp, leggTilStopp, fjernStopp, fraProfil, gårMot, KONTEKSTER } from '../src/reisekontekst.js';
import { hjemStopp, leggTilHjem, HJEM_KEY } from '../src/hjemover.js';
import { storage } from '../src/storage.js';

const NÅ = Date.parse('2026-12-14T08:00:00+01:00');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); storage.set(KONTEKSTER.hjem.key, ''); storage.set(KONTEKSTER.jobb.key, ''); });
afterEach(() => vi.useRealTimers());

const st = (id, name, lat, lon) => ({ id, name, lat, lon });
const A = st('NSR:StopPlace:1', 'Mortensrud T', 59.8494, 10.8296), B = st('NSR:StopPlace:2', 'Hellerud', 59.91, 10.83), C = st('NSR:StopPlace:3', 'Jernbanetorget', 59.911, 10.75), D = st('NSR:StopPlace:4', 'Holmlia', 59.836, 10.796);
const kall = (stopp, min, kode, mode) => ({ quay: { id: 'Q' + stopp[0].id.slice(-2) }, serviceJourney: { line: { id: 'L:' + kode, publicCode: kode, transportMode: mode }, estimatedCalls: stopp.map((s, i) => ({ quay: { id: 'Q' + s.id.slice(-2), stopPlace: { id: s.id, name: s.name, latitude: s.lat, longitude: s.lon } }, expectedArrivalTime: new Date(NÅ + (min + i * 4) * 60000).toISOString() })) } });
const dir = (stopp, min, kode = '3', mode = 'metro') => { const c = kall(stopp, min, kode, mode); return { frontText: stopp[stopp.length - 1].name, lines: [{ id: 'L:' + kode, code: kode, mode }], call: c, calls: [{ ms: NÅ + min * 60000, call: c }] }; };
const T3 = () => dir([A, B, C], 6), BUSS = () => dir([A, D], 5, '73', 'bus');
const JOBB = [{ id: C.id, name: C.name }];
const per = (dirs, jobbListe = [], hjemListe = []) => { const ktx = { her: A, fraNavn: A.name, gang: 8, nå: NÅ, hjemListe, jobbListe }; return [{ synlige: dirs, gruppe: d => retningDom(d, ktx), hjem: d => !!hjemoverDom(d, ktx).hjem, jobb: d => jobboverDom(d, ktx) }]; };

describe('reisekontekst: hjem og jobb er likeverdige', () => {
  it('hver har sin lagringsnøkkel, og hjemnøkkelen er den gamle (ingen migrering som kan miste data)', () => {
    expect(KONTEKSTER.hjem.key).toBe('t.hjemoverStopp'); expect(KONTEKSTER.jobb.key).toBe('t.jobboverStopp'); expect(HJEM_KEY).toBe('t.hjemoverStopp');
  });
  it('lagring, fjerning og uavhengighet: jobb rører ikke hjem', () => {
    leggTilHjem({ id: 'H1', name: 'Hjem' }); leggTilStopp('jobb', { id: 'J1', name: 'Jobb' });
    expect(hjemStopp().map(s => s.id)).toEqual(['H1']); expect(kontekstStopp('jobb').map(s => s.id)).toEqual(['J1']);
    fjernStopp('jobb', 'J1'); expect(egneStopp('jobb')).toEqual([]); expect(hjemStopp().map(s => s.id)).toEqual(['H1']);
  });
  it('profilreserven: «jobb» (der du reiser fra på vei hjem) er jobbstoppet, «hjem» hjemstoppet', () => {
    const sagt = { hjem: { navn: 'Hjemstopp', stopId: 'NSR:StopPlace:7' }, jobb: { navn: 'Jobbstopp', stopId: 'NSR:StopPlace:9', nær: [{ navn: 'Nabo', stopId: 'NSR:StopPlace:10|bus' }] } };
    expect(fraProfil(sagt, 'jobb').map(s => s.id)).toEqual(['NSR:StopPlace:9', 'NSR:StopPlace:10']); expect(fraProfil(sagt, 'hjem').map(s => s.id)).toEqual(['NSR:StopPlace:7']);
    expect(fraProfil(null, 'jobb')).toEqual([]);
  });
  it('én definisjon av «går mot»: id først, så navn; tom liste eller manglende stopp = nei', () => {
    expect(gårMot([{ id: 'x', name: 'A' }], [{ id: 'x', name: 'Z' }])).toBe(true); expect(gårMot([{ name: 'Jernbanetorget' }], [{ id: 'q', name: 'Jernbanetorget' }])).toBe(true);
    expect(gårMot([{ id: 'y', name: 'B' }], [{ id: 'x', name: 'A' }])).toBe(false); expect(gårMot([], JOBB)).toBe(false); expect(gårMot([{ id: 'x', name: 'A' }], [])).toBe(false);
  });
});

describe('jobbover-chipen', () => {
  it('uten jobbstopp: ingen chip, ingenting endres for dem som ikke har jobb', () => {
    const r = retningsvalg({ per: per([T3(), BUSS()]) });
    expect(r.chips.map(c => c.id)).not.toContain('jobb');
  });
  it('med jobbstopp: chipen står rett etter hjemover, filtrerer til linjene som kjører til jobb, og de andre faller bort', () => {
    const dirs = [T3(), BUSS()];
    const r = retningsvalg({ per: per(dirs, JOBB), jobbListe: JOBB });
    expect(r.chips.map(c => c.id)).toEqual(['alle', 'mot', 'hjem', 'jobb', 'andre'].filter(x => r.chips.some(c => c.id === x)));
    const j = r.chips.find(c => c.id === 'jobb'); expect(j.tom).toBe(false); expect(j.linjer).toEqual(['3']);
    const ktx = per(dirs, JOBB)[0];
    expect(filtrerRetning(dirs, 'jobb', ktx.gruppe, ktx.hjem, () => null, () => null, ktx.jobb).map(d => d.lines[0].code)).toEqual(['3']);
  });
  it('jobbstopp som ingen herfra når: chipen står dempet med forklaring (stillhet leses som alt-i-orden)', () => {
    const r = retningsvalg({ per: per([BUSS()], JOBB), jobbListe: JOBB });
    const j = r.chips.find(c => c.id === 'jobb'); expect(j.tom).toBe(true); expect(j.forklaring).toBe(tomForklaring('jobb')); expect(j.forklaring).toMatch(/jobb/);
  });
  it('retning uten kjent stoppliste regnes ikke som jobbover (vi påstår ikke mer enn vi vet)', () => {
    expect(jobboverDom({ lines: [{ id: 'L:3' }], call: { quay: { id: 'x' }, serviceJourney: { line: { id: 'L:3' } } }, calls: [] }, { her: A, fraNavn: A.name, gang: 8, nå: NÅ, jobbListe: JOBB })).toBe(false);
  });
});

describe('koblet inn', () => {
  it('Auto-tavle leser jobbstopp, rydder et lagret jobb-valg uten stopp, og Reise låner ikke valget', () => {
    const a = readFileSync('src/views/auto.js', 'utf8'), r = readFileSync('src/views/reise/inngang.js', 'utf8');
    expect(a).toMatch(/_atRetning === 'jobb' && !jobbListe\.length\) _atRetning = 'alle'/); expect(a).toMatch(/jobboverDom\(d, \{ gang, nå, jobbListe/);
    expect(r).toMatch(/v !== 'jobb'/);
  });
});
