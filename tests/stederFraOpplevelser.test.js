import { describe, it, expect, vi } from 'vitest';
import { stederFraOpplevelser, hentStederVedStopp, _tømStederCache } from '../src/api/stederVedStopp.js';
const u = (navn, k, luft, extra = {}) => ({ navn, lat: 59.91, lon: 10.75, luft, hoved: [k], kilder: [{ sid: navn + '|1' }], ...extra });
const res = (liste, status = {}) => ({ liste, status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok', smilefjes: 'ok', ...status } });
describe('☕ henter stedene fra ✦-løpet: mat og kultur (v1.218.726)', () => {
  it('mat og kultur innen 250 m, nærmest først; natur og lengre unna er ikke med', () => {
    const v = stederFraOpplevelser(res([u('Kafé A', 'mat', 120), u('Museum', 'kultur', 90), u('Fjell', 'natur', 50), u('Langt', 'mat', 600)]), ['mat', 'kultur']);
    expect(v.status).toBe('ok'); expect(v.steder.map(s => s.name + ':' + s.gruppe)).toEqual(['Museum:kultur', 'Kafé A:mat']);
    expect(stederFraOpplevelser(res([u('Kafé A', 'mat', 120)]), ['kultur']).status).toBe('tom');
  });
  it('smilefjes mangler/feiler → mat er IKKE hentet (delvis eller feil), aldri «ingen mat»', () => {
    const d = stederFraOpplevelser(res([u('Museum', 'kultur', 90)], { smilefjes: 'mangler' }), ['mat', 'kultur']);
    expect(d).toMatchObject({ status: 'ok', delvis: true, grunn: 'mangler data her' });
    expect(stederFraOpplevelser(res([], { smilefjes: 'mangler' }), ['mat'])).toMatchObject({ status: 'feil' });
    expect(stederFraOpplevelser(res([], { wikidata: 'feil' }), ['kultur'])).toMatchObject({ status: 'feil' });
    expect(stederFraOpplevelser(null, ['mat']).status).toBe('feil');
    // et mat-treff mens smilefjes-kilden feiler vises ikke som «funnet» (kilden sto ikke inne for det)
    const m = stederFraOpplevelser(res([u('Kafé A', 'mat', 50), u('Museum', 'kultur', 60)], { smilefjes: 'feil' }), ['mat', 'kultur']);
    expect(m.steder.map(x => x.name)).toEqual(['Museum']); expect(m.delvis).toBe(true);
  });
  it('hentStederVedStopp: ett ✦-kall per stopp, cachet; kast gir feil med årsak', async () => {
    _tømStederCache();
    const hentOpp = vi.fn(async () => res([u('Kafé A', 'mat', 120)])), stopp = { id: 'NSR:Q9', lat: 59.91, lon: 10.75, name: 'X' };
    const a = await hentStederVedStopp(stopp, ['mat'], { hentOpp }), b = await hentStederVedStopp(stopp, ['mat'], { hentOpp });
    expect(hentOpp).toHaveBeenCalledTimes(1); expect(a.steder).toHaveLength(1); expect(b).toBe(a);
    _tømStederCache();
    const f = await hentStederVedStopp({ ...stopp, id: 'NSR:Q10' }, ['mat'], { hentOpp: async () => { throw Object.assign(new Error('x'), { status: 429 }); } });
    expect(f).toMatchObject({ status: 'feil', grunn: 'for mange forespørsler' });
  });
});
