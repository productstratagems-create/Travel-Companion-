import { describe, it, expect, vi, beforeEach } from 'vitest';
import { hentGruppeMedKilder, geoapifySteder, kø } from '../src/api/stederVedStopp.js';
const feat = (name, cats, lat = 59.91, lon = 10.8) => ({ properties: { name, lat, lon, categories: cats }, geometry: { coordinates: [lon, lat] } });
const ok = features => ({ ok: true, status: 200, json: async () => ({ features }) });
beforeEach(() => { kø.avstandMs = 0; kø.vent = async () => {}; kø._hale = Promise.resolve(); kø._sist = 0; });
describe('steder: Geoapify først, Overpass som reserve (v1.218.709)', () => {
  it('Geoapify-treff mappes til gruppekategori (også underkategorier) og nærmest først', async () => {
    const r = geoapifySteder([feat('Pizzabar', ['catering', 'catering.restaurant', 'catering.restaurant.pizza']), feat('Kaffe', ['catering.cafe'])], 59.91, 10.8);
    expect(r.map(p => p.amenity)).toEqual(expect.arrayContaining(['catering.restaurant', 'catering.cafe']));
    expect(r.every(p => Number.isFinite(p.dist))).toBe(true);
  });
  it('med nøkkel: Geoapify svarer → Overpass kalles ikke', async () => {
    const geo = vi.fn(async () => ok([feat('Kaffe', ['catering.cafe'])])), ovp = vi.fn();
    const r = await hentGruppeMedKilder(59.91, 10.8, 'catering.cafe', 250, { nøkkel: 'k', fetchGeo: geo, overpass: ovp });
    expect(r).toHaveLength(1); expect(geo).toHaveBeenCalledTimes(1); expect(ovp).not.toHaveBeenCalled();
  });
  it('Geoapify feiler (401/5xx/nett) → Overpass tar over', async () => {
    const geo = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })), ovp = vi.fn(async () => [{ name: 'X' }]);
    expect(await hentGruppeMedKilder(59.91, 10.8, 'catering.cafe', 250, { nøkkel: 'k', fetchGeo: geo, overpass: ovp })).toEqual([{ name: 'X' }]);
    expect(ovp).toHaveBeenCalledTimes(1);
  });
  it('ingen nøkkel → rett til Overpass, Geoapify aldri kalt', async () => {
    const geo = vi.fn(), ovp = vi.fn(async () => []);
    await hentGruppeMedKilder(59.91, 10.8, 'catering.cafe', 250, { nøkkel: '', fetchGeo: geo, overpass: ovp });
    expect(geo).not.toHaveBeenCalled(); expect(ovp).toHaveBeenCalledTimes(1);
  });
  it('begge feiler → kaster Geoapify-årsaken (hovedkilden)', async () => {
    const geo = vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })), ovp = vi.fn(async () => { throw Object.assign(new Error('429'), { status: 429 }); });
    await expect(hentGruppeMedKilder(59.91, 10.8, 'catering.cafe', 250, { nøkkel: 'k', fetchGeo: geo, overpass: ovp })).rejects.toMatchObject({ status: 403 });
  });
  it('Geoapify tom (gyldig svar) er «tom», ikke en grunn til å spørre Overpass', async () => {
    const geo = vi.fn(async () => ok([])), ovp = vi.fn();
    expect(await hentGruppeMedKilder(59.91, 10.8, 'catering.cafe', 250, { nøkkel: 'k', fetchGeo: geo, overpass: ovp })).toEqual([]); expect(ovp).not.toHaveBeenCalled();
  });
});
import { readFileSync } from 'node:fs';
describe('standardhenteren', () => {
  it('hentStederVedStopp bruker ✦-løpet som standard; Geoapify-først-henteren er foldet sammen (v1.218.726), bare når den sendes inn', () => {
    expect(readFileSync('src/api/stederVedStopp.js', 'utf8')).toContain('hent = null, hentOpp = hentOpplevelser');
  });
});
