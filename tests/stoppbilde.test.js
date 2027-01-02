// v1.218.843 — bilde av stoppet: reglene og datafila.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { påstigningsId, bildeFor, bildeTekst, visBilde, BILDE_FRA_M } from '../src/stoppbilde.js';

const S = n => 'NSR:StopPlace:' + n;
describe('hvilket stopp', () => {
  it('plattformens eget stoppested, ikke det overordnede', () => {
    expect(påstigningsId({ quay: { stopPlace: { id: S(2), parent: { id: S(1) } } } }, { stopId: S(1) })).toBe(S(2));
    expect(påstigningsId({ quay: { id: 'q' }, serviceJourney: { estimatedCalls: [{ quay: { id: 'x', stopPlace: { id: S(8) } } }, { quay: { id: 'q', stopPlace: { id: S(3) } } }] } }, { stopId: S(1) })).toBe(S(3));
  });
  it('rekker du den lenger ned, er det stoppet du går til', () => expect(påstigningsId({ _rekkLengerNed: { stopp: { id: S(9) } }, quay: { stopPlace: { id: S(2) } } })).toBe(S(9)));
  it('ellers stoppet raden går fra; ellers ikke noe', () => { expect(påstigningsId({ _fra: { id: S(4) } }, { stopId: S(1) })).toBe(S(4)); expect(påstigningsId({}, { stopId: S(1) })).toBe(S(1)); expect(påstigningsId(null)).toBeNull(); });
it('oppslaget', () => { const l = { sett: { 2: 'a.jpg' }, usett: { 5: 'b.jpg' } }; expect(bildeFor(l, S(2))).toEqual({ fil: 'a.jpg', sett: true }); expect(bildeFor(l, S(5))).toEqual({ fil: 'b.jpg', sett: false }); for (const id of [S(3), 'NSR:Quay:2', null, 'constructor']) expect(bildeFor(l, id)).toBeNull(); expect(bildeFor(null, S(2))).toBeNull(); expect([bildeTekst(true), bildeTekst(false)]).toEqual(['slik ser det ut', 'bilde av stedet']); });
});
it('fra 200 m, blir stående, aldri uten fersk posisjon', () => {
  const v = (restM, fersk, sto) => visBilde({ restM, fersk, sto });
  expect(BILDE_FRA_M).toBe(200);
  expect([v(201, true), v(200, true), v(230, true, true), v(null, true), v(50, false), v(50, false, true)]).toEqual([false, true, true, false, false, false]);
});
it('datafila: godkjente er godkjent, usette er ikke avvist', () => {
  const { sett, usett } = JSON.parse(readFileSync('public/data/stoppbilder.json', 'utf8')), v = JSON.parse(readFileSync('scripts/stoppbilder-vurdert.json', 'utf8'));
  expect(Object.keys(sett).length).toBe(Object.values(v).filter(x => x === 'ja').length); expect(Object.keys(usett).length).toBeGreaterThan(450);
  for (const [nr, fil] of Object.entries(sett)) { expect(nr).toMatch(/^\d+$/); expect(v[fil], fil).toBe('ja'); }
  for (const [nr, fil] of Object.entries(usett)) { expect(nr).toMatch(/^\d+$/); expect(v[fil], fil).toBeUndefined(); expect(sett[nr]).toBeUndefined(); }
});
it('byggeskriptet: godkjent vinner, avvist aldri, usett bare ute på bakken', async () => {
  const { velg, filnavn } = await import('../scripts/bygg-stoppbilder.mjs');
  const r = (nr, fil) => ({ nr, fil }), rail = ['rail'];
  expect(velg([r('1', 'a'), r('1', 'ny'), r('2', 'b'), r('3', 'ny'), r('4', 'ny2'), r('5', 'ny3'), r('6', 'ny4'), r('7', 'Lier_tunnel.jpg'), r('x', 'a')], { a: 'ja', b: 'nei' },
    { 1: rail, 2: rail, 3: ['tram', 'bus'], 4: ['metro', 'bus'], 5: ['air'], 7: rail })).toEqual({ sett: { 1: 'a' }, usett: { 3: 'ny' } });
  expect(filnavn('http://commons.wikimedia.org/wiki/Special:FilePath/%C3%85ndalsnes%20stasjon.jpg')).toBe('Åndalsnes_stasjon.jpg');
});
