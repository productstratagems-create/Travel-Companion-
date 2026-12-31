// v1.218.809 — «laster ikke kort med avganger»: stopptypen (v1.218.802) leste `x.call._fra.id` også for anbefalt-kortet fra EGET stopp, der `_fra` ikke finnes → TypeError → ingen kort.
// Vern: ingen av de vanlige radformene kaster, og typen vises bare for rader fra et ANNET stopp.
import { describe, it, expect, beforeEach } from 'vitest';
import { tavleRadHtml } from '../src/ui/tavleRad.js';
import { hentKaiKoder, _nullstillKaiKoder } from '../src/api/kaiKode.js';

const NÅ = new Date(2026, 10, 23, 11, 14).getTime();
const base = o => ({ d: { frontText: 'Kolsås', lines: [{ code: '3', mode: 'metro' }] }, call: { realtime: true, quay: { publicCode: '1' } }, ms: NÅ + 19 * 60_000, rekker: true, gåOm: 6, gang: 12, herNavn: 'Mortensrud', ...o });
const nabo = (navn = 'Oslo S', id = 'NSR:StopPlace:59872') => ({ call: { realtime: true, quay: { publicCode: '1' }, _fra: { id, name: navn } } });
const formene = {
  'egen rad': base({}),
  'anbefalt-kort fra eget stopp (gangVises, ingen _fra)': base({ gangVises: true }),
  'anbefalt-kort ved stoppet': base({ gangVises: true, gangVed: true }),
  'anbefalt-kort med ca.-gang': base({ gangVises: true, gangCa: true }),
  'nabo-rad': base(nabo()),
  'nabo-rad i anbefalt-kort': base({ ...nabo(), gangVises: true }),
  'uten call': base({ call: undefined, gangVises: true }),
  'uten herNavn': base({ herNavn: undefined, gangVises: true }),
  'innstilt': base({ innstilt: true, rekker: false }),
  'rekker ikke': base({ rekker: false, gangVises: true }),
};
describe('tavleRadHtml kaster aldri for de vanlige radformene', () => {
  for (const [navn, x] of Object.entries(formene)) it(navn, () => { expect(() => tavleRadHtml(x, NÅ, 0)).not.toThrow(); expect(tavleRadHtml(x, NÅ, 0)).toContain('at-rad'); });
});
describe('stopptypen på rader', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  it('anbefalt-kort fra eget stopp: ingen type (ordet står i overskriften)', () => { expect(tavleRadHtml(formene['anbefalt-kort fra eget stopp (gangVises, ingen _fra)'], NÅ, 0)).not.toContain('auto-stop-type'); });
  it('rad fra et annet stopp får typen, også som anbefalt-kort', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ stopPlaceType: 'RAIL_STATION', quays: [] }) });
    await hentKaiKoder('NSR:StopPlace:59872');
    expect(tavleRadHtml(formene['nabo-rad'], NÅ, 0)).toContain('jernbanestasjon');
    expect(tavleRadHtml(formene['nabo-rad i anbefalt-kort'], NÅ, 0)).toContain('jernbanestasjon');
  });
});
