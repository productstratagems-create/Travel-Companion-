// Gangruta på kartet: forenkling av den målte ruta (ren), kartapp-lenke for gange, og at ruta når fram til turmodellen. Ingen rett strek mellom to steder: uten målt rute tegnes ingenting.
import { describe, it, expect } from 'vitest';
import { forenkleRute } from '../src/pakker/rute.js';
import { gangLenke } from '../src/pakker/lenker.js';

const M = 1 / 111_320;
const linje = (n, stegM = 10, avvikM = 0) => Array.from({ length: n }, (_, i) => [59.9 + (avvikM && i === Math.floor(n / 2) ? avvikM : 0) * M, 10.7 + (i * stegM) / (111_320 * Math.cos(59.9 * Math.PI / 180))]);

describe('forenkleRute', () => {
  it('en rett linje reduseres til start og slutt; en sving (L-form) beholder svingpunktet; rekkefølgen er bevart', () => {
    expect(forenkleRute(linje(100)).length).toBe(2);
    const kx = 111_320 * Math.cos(59.9 * Math.PI / 180), L = [...Array.from({ length: 51 }, (_, i) => [59.9, 10.7 + (i * 10) / kx]), ...Array.from({ length: 50 }, (_, i) => [59.9 + ((i + 1) * 10) * M, 10.7 + 500 / kx])];
    const r = forenkleRute(L); expect(r).toHaveLength(3); expect(r[0]).toEqual([59.9, +(10.7).toFixed(5)]); expect(r[1][0]).toBeCloseTo(59.9, 4); expect(r[1][1]).toBeCloseTo(10.7 + 500 / kx, 4); expect(r[2][0]).toBeGreaterThan(r[1][0]);
  });
  it('avrundes til 5 desimaler (≈ 1 m) og er bare tallpar', () => {
    const r = forenkleRute([[59.912345678, 10.7123456789], [59.92, 10.72]]); expect(r).toEqual([[59.91235, 10.71235], [59.92, 10.72]]);
  });
  it('tåler tom, ugyldig og for kort inndata: null (ingen rute å tegne, aldri en oppdiktet strek)', () => {
    for (const x of [null, undefined, [], [[59.9, 10.7]], 'x', [[NaN, 1], [2, 3]], [[1, 2]]]) expect(forenkleRute(x), String(x)).toBeNull();
    expect(forenkleRute([[59.9, 10.7], [NaN, 3], [59.91, 10.71]])).toEqual([[59.9, 10.7], [59.91, 10.71]]);   // enkeltpunkt uten tall hoppes over
  });
  it('en lang kronglete rute begrenses til høyst 150 punkter, med start og slutt bevart', () => {
    const sikk = Array.from({ length: 2000 }, (_, i) => [59.9 + ((i % 2) * 30) * M + i * 0.00001, 10.7 + i * 0.0001]); const r = forenkleRute(sikk); expect(r.length).toBeLessThanOrEqual(150); expect(r[0][0]).toBeCloseTo(sikk[0][0], 4); expect(r.at(-1)[1]).toBeCloseTo(sikk.at(-1)[1], 4);
  });
});
describe('gangLenke (åpne gangruta i kartapp)', () => {
  const A = { lat: 59.9123, lon: 10.7456, navn: 'Grønlia' }, B = { lat: 59.9201, lon: 10.7512, navn: 'Presteskjær naturminne' };
  it('Google Maps med fra, til og gange; koordinater, ikke gjetting; kodet', () => {
    const l = gangLenke(A, B); expect(l).toMatchObject({ type: 'gangrute', tekst: 'Åpne i kartapp' }); const u = new URL(l.href);
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/dir/'); expect(u.searchParams.get('api')).toBe('1'); expect(u.searchParams.get('origin')).toBe('59.9123,10.7456'); expect(u.searchParams.get('destination')).toBe('59.9201,10.7512'); expect(u.searchParams.get('travelmode')).toBe('walking');
  });
  it('koordinater rundes til 5 desimaler; ugyldige punkter gir ingen lenke', () => {
    expect(new URL(gangLenke({ lat: 59.88100000000001, lon: 10.860999999999999 }, B).href).searchParams.get('origin')).toBe('59.881,10.861');
    for (const [a, b] of [[null, B], [A, null], [{ lat: NaN, lon: 1 }, B], [A, { lat: 1 }], [undefined, undefined]]) expect(gangLenke(a, b)).toBeNull();
  });
});
