// v1.218.843 — bilde av stoppet: reglene og datafila.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { påstigningsId, bildeFor, visBilde, BILDE_FRA_M } from '../src/stoppbilde.js';

const S = n => 'NSR:StopPlace:' + n;
describe('hvilket stopp', () => {
  it('plattformens eget stoppested, ikke det overordnede', () => {
    expect(påstigningsId({ quay: { stopPlace: { id: S(2), parent: { id: S(1) } } } }, { stopId: S(1) })).toBe(S(2));
    expect(påstigningsId({ quay: { id: 'q' }, serviceJourney: { estimatedCalls: [{ quay: { id: 'x', stopPlace: { id: S(8) } } }, { quay: { id: 'q', stopPlace: { id: S(3) } } }] } }, { stopId: S(1) })).toBe(S(3));
  });
  it('rekker du den lenger ned, er det stoppet du går til', () => expect(påstigningsId({ _rekkLengerNed: { stopp: { id: S(9) } }, quay: { stopPlace: { id: S(2) } } })).toBe(S(9)));
  it('ellers stoppet raden går fra; ellers ikke noe', () => { expect(påstigningsId({ _fra: { id: S(4) } }, { stopId: S(1) })).toBe(S(4)); expect(påstigningsId({}, { stopId: S(1) })).toBe(S(1)); expect(påstigningsId(null)).toBeNull(); });
  it('oppslaget', () => { expect(bildeFor({ 2: 'a.jpg' }, S(2))).toBe('a.jpg'); for (const id of [S(3), 'NSR:Quay:2', null, 'constructor']) expect(bildeFor({ 2: 'a.jpg' }, id)).toBeNull(); expect(bildeFor(null, S(2))).toBeNull(); });
});
it('fra 200 m, blir stående, aldri uten fersk posisjon', () => {
  const v = (restM, fersk, sto) => visBilde({ restM, fersk, sto });
  expect(BILDE_FRA_M).toBe(200);
  expect([v(201, true), v(200, true), v(230, true, true), v(null, true), v(50, false), v(50, false, true)]).toEqual([false, true, true, false, false, false]);
});
it('datafila: gyldige stopp, og bare bilder som er sett og godkjent', () => {
  const data = JSON.parse(readFileSync('public/data/stoppbilder.json', 'utf8')), sett = JSON.parse(readFileSync('scripts/stoppbilder-vurdert.json', 'utf8'));
  expect(Object.keys(data).length).toBeGreaterThan(0);
  for (const [nr, fil] of Object.entries(data)) { expect(nr).toMatch(/^\d+$/); expect(sett[fil], fil).toBe('ja'); }
});
it('byggeskriptet slipper bare inn godkjente bilder', async () => {
  const { velg, filnavn } = await import('../scripts/bygg-stoppbilder.mjs');
  expect(velg([{ nr: '1', fil: 'a' }, { nr: '2', fil: 'b' }, { nr: '3', fil: 'ny' }, { nr: 'x', fil: 'a' }, { nr: '1', fil: 'c' }], { a: 'ja', b: 'nei', c: 'ja' })).toEqual({ 1: 'a' });
  expect(filnavn('http://commons.wikimedia.org/wiki/Special:FilePath/%C3%85ndalsnes%20stasjon.jpg')).toBe('Åndalsnes_stasjon.jpg');
});
