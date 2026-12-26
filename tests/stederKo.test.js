import { describe, it, expect, beforeEach, vi } from 'vitest';
import { storage } from '../src/storage.js';
import { hentOverpassGruppe, ikøet, kø, hentStederVedStopp, stederCache, _tømStederCache, STEDER_LAGRE_NØKKEL } from '../src/api/stederVedStopp.js';
const svar = (status, els = [], h = {}) => ({ ok: status === 200, status, headers: { get: k => h[k] ?? null }, json: async () => ({ elements: els }) });
beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); _tømStederCache(); kø.avstandMs = 0; kø.vent = vi.fn(async () => {}); kø._hale = Promise.resolve(); kø._sist = 0; });
describe('felles Overpass-kø og 429 (v1.218.708)', () => {
  it('maks ÉN spørring i gang om gangen', async () => {
    let nå = 0, maks = 0;
    const f = () => ikøet(async () => { nå++; maks = Math.max(maks, nå); await new Promise(r => setTimeout(r, 5)); nå--; });
    await Promise.all([f(), f(), f(), f(), f()]); expect(maks).toBe(1);
  });
  it('hentOverpassGruppe selv går gjennom køen: 6 grupper parallelt gir aldri mer enn én spørring i gang', async () => {
    let nå = 0, maks = 0;
    const f = vi.fn(async () => { nå++; maks = Math.max(maks, nå); await new Promise(r => setTimeout(r, 3)); nå--; return svar(200, []); });
    await Promise.all(Array.from({ length: 6 }, () => hentOverpassGruppe(59.9, 10.8, 'catering.cafe', 250, { fetchFn: f, servere: ['https://a'] })));
    expect(f).toHaveBeenCalledTimes(6); expect(maks).toBe(1);
  });
  it('minst avstandMs mellom start (venter via kø.vent)', async () => {
    kø.avstandMs = 1000; await ikøet(async () => {}); await ikøet(async () => {});
    expect(kø.vent).toHaveBeenCalled();
  });
  it('429 → venter Retry-After og prøver samme server igjen → ok', async () => {
    const f = vi.fn().mockResolvedValueOnce(svar(429, [], { 'Retry-After': '3' })).mockResolvedValueOnce(svar(200, []));
    const r = await hentOverpassGruppe(59.9, 10.8, 'catering.cafe', 250, { fetchFn: f, servere: ['https://a'] });
    expect(r).toEqual([]); expect(f).toHaveBeenCalledTimes(2); expect(kø.vent).toHaveBeenCalledWith(3000);
  });
  it('429 to ganger på hver server → feil (kaster), ingen evig løkke', async () => {
    const f = vi.fn(async () => svar(429));
    await expect(hentOverpassGruppe(59.9, 10.8, 'catering.cafe', 250, { fetchFn: f, servere: ['https://a', 'https://b'] })).rejects.toMatchObject({ status: 429 });
    expect(f).toHaveBeenCalledTimes(4);
  });
  it('svaret huskes i storage og overlever «omstart»; feil huskes ikke', async () => {
    const stopp = { id: 'S1', lat: 59.9, lon: 10.8 };
    const hent = vi.fn(async () => [{ name: 'Kafé', amenity: 'catering.cafe', dist: 10, lat: 59.9, lon: 10.8, osmId: 'n/1' }]);
    await hentStederVedStopp(stopp, ['kaffe'], { hent });
    expect(storage.get('t.stederCache')).toContain('S1|kaffe');
    _tømStederCache();   // minnet tømt = ny app-start
    expect(stederCache(stopp, ['kaffe']).steder).toHaveLength(1);
    _tømStederCache(); localStorage.clear(); localStorage.setItem('__activeProfile', 'default');
    await hentStederVedStopp({ ...stopp, id: 'S2' }, ['kaffe'], { hent: async () => { throw Object.assign(new Error('x'), { status: 429 }); } });
    _tømStederCache(); expect(stederCache({ ...stopp, id: 'S2' }, ['kaffe'])).toBeNull();
  });
});
