// v1.218.849: stoppet du står ved vinner. Rapportert 13:27: «appen foreslår at bruker skal gå til et stopp unna, når denne står rett ved et annet og bedre stopp» — «Fra Brunas vei, 4 min å gå» ved Blakkens vei, der samme buss 71 går.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stoppDuStårVed, velgHodeStopp, CLOSE_M } from '../src/besteStopp.js';
import { velgAnbefalt, stabiliserAnbefalt } from '../src/anbefaling.js';
import { listeHolder, slåSammenKall } from '../src/views/auto.js';

const BLAKKENS = 'NSR:StopPlace:5699', BRUNAS = 'NSR:StopPlace:5697';
const s = (id, distM) => ({ id, distM });

describe('stoppet du står ved', () => {
  it('det nærmeste innen CLOSE_M; ellers ingen', () => {
    expect(stoppDuStårVed([s(BRUNAS, 279), s(BLAKKENS, 12)]).id).toBe(BLAKKENS);
    expect(stoppDuStårVed([s('a', 60), s('b', 20)]).id).toBe('b');
    expect(stoppDuStårVed([s('a', CLOSE_M)]).id).toBe('a'); expect(stoppDuStårVed([s('a', CLOSE_M + 1)])).toBeNull();
    expect(stoppDuStårVed([])).toBeNull(); expect(stoppDuStårVed(null)).toBeNull(); expect(stoppDuStårVed([null, s('a', undefined)])).toBeNull();
  });
});

describe('valget appen har gjort slipper når du står ved et annet stopp', () => {
  it('skjermbildet: Brunas vei 279 m unna, Blakkens vei 12 m', () => { expect(listeHolder(BRUNAS, [s(BLAKKENS, 12), s(BRUNAS, 279)])).toBe(false); });
  it('på vei mellom dem (ikke ved noe stopp): valget står', () => { expect(listeHolder(BRUNAS, [s(BLAKKENS, CLOSE_M + 20), s(BRUNAS, 180)])).toBe(true); });
  it('to stopp like ved deg: overskriften vipper ikke når GPS-en svinger', () => {
    for (const d of [20, 60, 30, 75, 10, 90]) expect(listeHolder('a', [s('a', d), s('b', 100 - d)])).toBe(true);
  });
  it('bygd med ett stopp: valget står', () => { expect(listeHolder('a', [s('a', 400)])).toBe(true); });
});

describe('roen holder deg ikke på et annet stopp enn det du står ved', () => {
  const MIN = 60_000, rad = (st, ankMin, gang) => ({ st, ms: 1e9, rekker: true, gang, ank: { ms: 1e9 + ankMin * MIN } }), av = x => x.st;
  const her = rad(BLAKKENS, 10, 0), der = rad(BRUNAS, 11, 4), rader = [der, her];
  it('anbefalingen', () => {
    expect(stabiliserAnbefalt(velgAnbefalt(rader), rader, BRUNAS, av).rad).toBe(der);   // uten å stå der: ro som før
    expect(stabiliserAnbefalt(velgAnbefalt(rader), rader, BRUNAS, av, undefined, BLAKKENS).rad).toBe(her);
    expect(stabiliserAnbefalt(velgAnbefalt(rader), rader, BRUNAS, av, undefined, 'et-tredje').rad).toBe(der);
  });
  it('overskriften', () => {
    const f = { ankerId: 'X', anbefalt: { stoppId: BLAKKENS, ankMs: 10 * MIN }, forrige: { stoppId: BRUNAS, ankMs: 11 * MIN } };
    expect(velgHodeStopp(f)).toBe(BRUNAS); expect(velgHodeStopp({ ...f, vedId: BLAKKENS })).toBe(BLAKKENS); expect(velgHodeStopp({ ...f, vedId: 'et-tredje' })).toBe(BRUNAS);
  });
  it('et stopp lenger unna foreslås fortsatt når det gir noe stoppet ditt ikke har', () => {
    const t = rad('T', 2, 6); expect(stabiliserAnbefalt(velgAnbefalt([her, t]), [her, t], BLAKKENS, av, undefined, BLAKKENS).rad).toBe(t);
  });
});

it('samme buss fra to stopp: raden fra det som er nærmest deg, i begge rekkefølger', () => {
  const k = t => ({ serviceJourney: { id: 'SJ71' }, expectedDepartureTime: '2027-01-04T' + t + ':00+01:00' }), du = { lat: 59.84149, lon: 10.83162 };
  const a = { stopp: { id: BRUNAS, name: 'Brunas vei', lat: 59.843888, lon: 10.83012 }, kall: [k('13:40')] }, b = { stopp: { id: BLAKKENS, name: 'Blakkens vei', lat: 59.841518, lon: 10.831777 }, kall: [k('13:39')] };
  for (const svar of [[a, b], [b, a]]) { const r = slåSammenKall(svar, du); expect(r).toHaveLength(1); expect(r[0]._fra.name).toBe('Blakkens vei'); }
});

it('koblet inn i Auto-tavle: samme svar til anbefaling og overskrift, og det gamle navnet slippes straks', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  expect(a).toContain('const _vedId = (stoppDuStårVed(_stops()) || {}).id || null;'); expect(a).toContain('_stoppAvRad, undefined, _vedId)'); expect(a).toMatch(/ankFra\(_hodeStoppId\) \} : null, vedId: _vedId \}\)/);
  expect(a).toContain('{ if (_hodeStoppId === _listeValgt) _hodeStoppId = null; _listeValgt = null; }');
});
