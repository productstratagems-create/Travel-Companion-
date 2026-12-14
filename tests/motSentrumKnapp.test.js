// «Mot sentrum» forsvant fra Reisekort (v1.218.515): knappen står alltid, og retninger vi ikke vet retningen på havner ikke i «andre».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { retningDom, gårMotSentrum } from '../src/reiseoppgaver.js';
import { filtrerRetning } from '../src/views/auto.js';

const NÅ = Date.parse('2026-12-14T00:28:00+01:00');
const st = (id, name, lat, lon) => ({ id, name, lat, lon });
const MRUD_T = st('NSR:StopPlace:58228', 'Mortensrud T', 59.8494, 10.8296), STEN = st('NSR:StopPlace:99', 'Stenbråten', 59.8560, 10.8200);
const HEL = st('NSR:StopPlace:2', 'Hellerud', 59.9100, 10.8300), JBT = st('NSR:StopPlace:3', 'Jernbanetorget', 59.9110, 10.7500), HOLM = st('NSR:StopPlace:4', 'Holmlia', 59.8360, 10.7960);
const kall = (stopp, min, kode = '3', mode = 'metro', extra = {}) => ({ quay: { id: 'NSR:Quay:' + stopp[0].id.slice(-2) }, ...extra, serviceJourney: { line: { id: 'RUT:Line:' + kode, publicCode: kode, transportMode: mode },
  estimatedCalls: stopp.map((s, i) => ({ quay: { id: 'NSR:Quay:' + s.id.slice(-2), stopPlace: { id: s.id, name: s.name, latitude: s.lat, longitude: s.lon } }, expectedArrivalTime: new Date(NÅ + (min + i * 3) * 60000).toISOString() })) } });
const dir = (c, min, kode = '3', mode = 'metro') => ({ lines: [{ id: 'RUT:Line:' + kode, code: kode, mode }], call: c, calls: [{ ms: NÅ + min * 60000, call: c }] });
const T3 = dir(kall([MRUD_T, HEL, JBT], 7), 7), B73 = dir(kall([STEN, HOLM], 5, '73', 'bus'), 5, '73', 'bus');
const T3_UTEN = dir({ quay: { id: 'x' }, serviceJourney: { line: { id: 'RUT:Line:3', publicCode: '3' } } }, 7);   // stoppliste mangler
const ktx = (her, fraNavn) => ({ her, fraNavn, gang: 10, nå: NÅ });

describe('retningsdom', () => {
  it('T3 fra Mortensrud T er «mot» — ankeret kan være bussstoppet, nabostopp-kall (_fra) eller samme stopp', () => {
    expect(retningDom(T3, ktx(MRUD_T, 'Mortensrud T'))).toBe('mot');
    const nabo = dir(kall([MRUD_T, HEL, JBT], 7, '3', 'metro', { _fra: { id: MRUD_T.id, name: 'Mortensrud T', lat: MRUD_T.lat, lon: MRUD_T.lon } }), 7);
    expect(retningDom(nabo, ktx(STEN, 'Stenbråten'))).toBe('mot'); expect(gårMotSentrum(nabo, ktx(STEN, 'Stenbråten'))).toBe(true);
  });
  it('buss 73 (bort fra sentrum) er null; manglende stoppliste er «ukjent» (vi vet ikke), ikke null', () => {
    expect(retningDom(B73, ktx(STEN, 'Stenbråten'))).toBe(null); expect(retningDom(T3_UTEN, ktx(MRUD_T, 'Mortensrud T'))).toBe('ukjent'); expect(gårMotSentrum(T3_UTEN, ktx(MRUD_T, 'Mortensrud T'))).toBe(false);
  });
});

describe('filtrerRetning: «mot sentrum» skjuler ikke retninger vi ikke vet', () => {
  const gruppe = d => retningDom(d, ktx(MRUD_T, 'Mortensrud T'));
  it('mot: T3 (kjent) + T3 uten stoppliste (ukjent); andre: bussen + den ukjente (ukjent ≠ borte); alle: alt', () => {
    const alle = [T3, B73, T3_UTEN];
    expect(filtrerRetning(alle, 'mot', gruppe).map(d => d.lines[0].code + (d === T3_UTEN ? '?' : ''))).toEqual(['3', '3?']);
    expect(filtrerRetning(alle, 'andre', gruppe)).toEqual([B73, T3_UTEN]); expect(filtrerRetning(alle, 'alle', gruppe)).toHaveLength(3);
  });
  it('REGRESJON: med T3 som ukjent (hos deg) ville «mot sentrum» før vært tom/skjult; nå står den under mot sentrum', () => {
    expect(filtrerRetning([B73, T3_UTEN], 'mot', gruppe)).toEqual([T3_UTEN]);
  });
});

describe('kilden', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('«mot sentrum»-knappen står alltid (dempet uten linjer) og ukjent retning gir valgene', () => {
    const m = readFileSync('src/retningsvalg.js', 'utf8');   // modellen (v1.218.516) eier reglene; auto.js og Reise leser den
    expect(m).toMatch(/k === 'alle' \|\| k === 'hjem' \|\| k === 'mot' \|\| linjerI\(k\)\.length > 0/); expect(m).toMatch(/some\(v => v === 'ukjent'\)/); expect(s).toMatch(/retningsvalg\(_per/); expect(s).toMatch(/at-tom/); expect(m).toMatch(/ingen herfra går mot sentrum nå/);
  });
});
