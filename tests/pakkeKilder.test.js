/** Kildene til opplevelsespakker i appen (src/pakkeKilder.js): samme fem kilder som B1–B4, avbrytbare, aldri kast. Ingen nettverk. */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { lagPakkeKilder } from '../src/pakkeKilder.js';

afterEach(() => vi.restoreAllMocks());
const KILDENAVN = ['retninger', 'opplevelser', 'steder', 'gå', 'kollektiv'];
const P = { lat: 63.43, lon: 10.4, id: 'NSR:StopPlace:1', navn: 'Stopp' };

describe('lagPakkeKilder', () => {
  it('har de fem kildene søkPakker bruker, og en klokke', () => {
    const k = lagPakkeKilder(); for (const n of KILDENAVN) expect(typeof k[n], n).toBe('function'); expect(typeof k.nå()).toBe('number');
  });
  it('avbrutt søk: hver kilde svarer med feil/mangler UTEN å røre nettverket', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('nettverk'); }), ac = new AbortController(), k = lagPakkeKilder({ signal: ac.signal }); ac.abort();
    expect((await k.retninger(P, { tidligst: Date.now() })).status).toBe('feil');
    expect(await k.opplevelser(P)).toMatchObject({ status: 'feil', liste: [] });
    expect(await k.steder(P, 500)).toMatchObject({ status: 'feil', steder: [] });
    expect((await k.gå(P, P)).status).toBe('mangler'); expect((await k.kollektiv(P, P, Date.now(), 3)).status).toBe('feil');
    expect(f).not.toHaveBeenCalled();
  });
  it('uten avbrudd: nettverksfeil blir {status:"feil"} — aldri et kast', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline')); const k = lagPakkeKilder();
    expect((await k.kollektiv(P, P, Date.now(), 3)).status).toBe('feil'); expect((await k.retninger(P, { tidligst: Date.now() })).status).toBe('feil');
  });
});

import { encodePolyline6 } from './fixtures/polyline.js';
describe('gå() bruker gangtrappen (Valhalla → gjentak → radius → Entur) og gir årsak når alt feiler', () => {
  const PTS = [[63.43, 10.4], [63.435, 10.405], [63.44, 10.41]], Q = { lat: 63.44, lon: 10.41, id: 'NSR:StopPlace:2', navn: 'Mål' };
  const valhallaOk = () => new Response(JSON.stringify({ trip: { legs: [{ shape: encodePolyline6(PTS) }] } }), { status: 200 });
  it('REPRODUSERT: ett 429 fra Valhalla skal ikke gi «mangler» (før: ingen gjentak, én feil stoppet turen)', async () => {
    let n = 0; vi.spyOn(globalThis, 'fetch').mockImplementation(async url => { if (String(url).includes('valhalla')) { n++; return n === 1 ? new Response('{}', { status: 429 }) : valhallaOk(); } throw new Error('uventet ' + url); });
    const r = await lagPakkeKilder().gå(P, Q); expect(r).toMatchObject({ status: 'ok', kilde: 'valhalla' }); expect(r.m).toBeGreaterThan(500); expect(r.polylinje.length).toBe(3); expect(n).toBe(2);
  });
  it('alt feiler: «mangler» med årsak (RATE), uten avstand', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}', { status: 429 })); const r = await lagPakkeKilder().gå(P, Q); expect(r).toEqual({ status: 'mangler', årsak: 'RATE' });
  });
});
