// Gangtrappen for Utflukt: Valhalla (samtidighetsgrense + ett gjentak) → snap-radius ved «ingen sti nær stedet» → Entur → mangler MED årsak. Aldri en oppfunnet avstand.
import { describe, it, expect, vi } from 'vitest';
import { lagGangtrapp } from '../src/api/gangtrapp.js';
import { encodePolyline6 } from './fixtures/polyline.js';

const A = { lat: 63.43, lon: 10.5 }, B = { lat: 63.44, lon: 10.51 };
const PTS = [[63.43, 10.5], [63.435, 10.505], [63.44, 10.51]];
const ok = () => ({ ok: true, status: 200, json: async () => ({ trip: { legs: [{ shape: encodePolyline6(PTS) }] } }) });
const feilmed = (status, body = {}) => ({ ok: false, status, json: async () => body });
const ingenSti = () => feilmed(400, { error_code: 171, error: 'No suitable edges near location', status_code: 400 });
const lag = (svar, o = {}) => { const kall = []; const f = vi.fn(async (url, init) => { kall.push(JSON.parse(init.body)); const s = svar.shift(); if (s instanceof Error) throw s; return s || feilmed(500); }); return { kall, f, trapp: lagGangtrapp({ fetch: f, sov: async () => {}, ...o }) }; };

describe('gangtrapp', () => {
  it('suksess første gang: kilde valhalla, polylinje og ingen ekstra kall', async () => {
    const { trapp, kall } = lag([ok()]); const r = await trapp(A, B); expect(r).toMatchObject({ status: 'ok', kilde: 'valhalla' }); expect(r.polylinje.length).toBe(3); expect(kall).toHaveLength(1); expect(kall[0].costing).toBe('pedestrian'); expect(kall[0].locations[0].radius).toBeUndefined();
  });
  it('429 → ett gjentak → ok (rate-begrensning gir ikke «mangler»)', async () => {
    const { trapp, kall } = lag([feilmed(429), ok()]); expect(await trapp(A, B)).toMatchObject({ status: 'ok', kilde: 'valhalla' }); expect(kall).toHaveLength(2);
  });
  it('tidsavbrudd og nettfeil gjentas også; maks ett gjentak', async () => {
    const t = new Error('t'); t.name = 'TimeoutError'; const { trapp, kall } = lag([t, new TypeError('fetch failed')]); const r = await trapp(A, B); expect(kall).toHaveLength(2); expect(r).toMatchObject({ status: 'mangler', årsak: 'NETT' });
  });
  it('«ingen sti nær stedet» (400/171) → nytt kall med snap-radius → ok (kilde valhalla-radius)', async () => {
    const { trapp, kall } = lag([ingenSti(), ok()]); const r = await trapp(A, B); expect(r).toMatchObject({ status: 'ok', kilde: 'valhalla-radius' }); expect(kall).toHaveLength(2); expect(kall[1].locations.every(l => l.radius === 300)).toBe(true);
  });
  it('Valhalla gir opp (429 to ganger) → Entur gir ruten → kilde entur', async () => {
    const entur = vi.fn(async () => PTS); const { trapp } = lag([feilmed(429), feilmed(429)], { entur }); expect(await trapp(A, B)).toMatchObject({ status: 'ok', kilde: 'entur' }); expect(entur).toHaveBeenCalledTimes(1);
  });
  it('alt feiler: mangler med årsak per scenario, og INGEN avstand/polylinje (ingen luftlinje)', async () => {
    for (const [svar, årsak] of [[[feilmed(429), feilmed(429)], 'RATE'], [[ingenSti(), ingenSti()], 'INGEN_STI'], [[feilmed(503), feilmed(503)], 'ANNET'], [[feilmed(400, { error_code: 999 })], 'ANNET']]) {
      const { trapp } = lag(svar.slice(), { entur: async () => null }); const r = await trapp(A, B); expect(r, årsak).toEqual({ status: 'mangler', årsak }); expect(r.m).toBeUndefined(); expect(r.polylinje).toBeUndefined();
    }
  });
  it('Entur uten rute → mangler; Entur kalles ikke når Valhalla lyktes', async () => {
    const entur = vi.fn(async () => null); await lag([ok()], { entur }).trapp(A, B); expect(entur).not.toHaveBeenCalled();
  });
  it('samtidighet: aldri flere enn 3 Valhalla-kall i gang samtidig', async () => {
    let nå = 0, maks = 0; const f = async () => { nå++; maks = Math.max(maks, nå); await new Promise(r => setTimeout(r, 5)); nå--; return ok(); };
    const trapp = lagGangtrapp({ fetch: f, sov: async () => {} }); await Promise.all(Array.from({ length: 12 }, () => trapp(A, B))); expect(maks).toBeLessThanOrEqual(3); expect(maks).toBeGreaterThan(1);
  });
  it('avbrutt signal: ingen nye kall, svar mangler/AVBRUTT', async () => {
    const ac = new AbortController(); ac.abort(); const { trapp, f } = lag([ok()], { signal: ac.signal }); expect(await trapp(A, B)).toEqual({ status: 'mangler', årsak: 'AVBRUTT' }); expect(f).not.toHaveBeenCalled();
  });
  it('«ingen sti» gjenkjennes både på feilkode 171 alene og på meldingen alene (ulike Valhalla-versjoner)', async () => {
    for (const body of [{ error_code: 171 }, { error: 'No suitable edges near location' }]) { const { trapp, kall } = lag([feilmed(400, body), ok()]); expect(await trapp(A, B), JSON.stringify(body)).toMatchObject({ kilde: 'valhalla-radius' }); expect(kall).toHaveLength(2); }
    const { trapp, kall } = lag([feilmed(400, { error_code: 154, error: 'Path distance exceeds the max distance limit' })]); expect(await trapp(A, B)).toEqual({ status: 'mangler', årsak: 'ANNET' }); expect(kall).toHaveLength(1);   // andre 400-feil: ingen radius-forsøk
  });
});
