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
