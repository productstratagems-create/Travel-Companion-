/** Overpass svarer 200 med HTML eller «runtime error»: ikke «ukjent», og den andre serveren prøves (v1.218.665). */
import { describe, it, expect, vi } from 'vitest';
import { hentOverpassGruppe, feilGrunn, erForbigående, OVERPASS_SERVERE } from '../src/api/stederVedStopp.js';

const ok = elements => ({ ok: true, status: 200, json: async () => ({ elements }) });
const html = () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } });
const avbrutt = () => ({ ok: true, status: 200, json: async () => ({ elements: [], remark: 'runtime error: Query timed out in "query" at line 1 after 26 seconds.' }) });
const el = { type: 'node', id: 1, lat: 63.43, lon: 10.4, tags: { name: 'Butikk', shop: 'clothes' } };

describe('feilGrunn og erForbigående', () => {
  it('ugyldig svar og numeriske meldinger får lesbar grunn, aldri «ukjent»', () => {
    expect(feilGrunn(new SyntaxError('x'))).toBe('ugyldig svar fra serveren');
    expect(feilGrunn(new Error('429'))).toBe('for mange forespørsler');
    expect(feilGrunn(new Error('503'))).toBe('serverfeil (HTTP 503)');
    expect(feilGrunn(new Error('annet'))).toBe('ukjent');
  });
  it('ugyldig svar kan gå over (reserveserver prøves)', () => {
    expect(erForbigående(new SyntaxError('x'))).toBe(true);
  });
});
describe('hentOverpassGruppe', () => {
  it('HTML fra hovedserveren → andre server gir steder', async () => {
    const f = vi.fn().mockResolvedValueOnce(html()).mockResolvedValueOnce(ok([el]));
    const r = await hentOverpassGruppe(63.43, 10.4, 'commercial.clothing', 3000, { fetchFn: f });
    expect(f).toHaveBeenCalledTimes(2); expect(f.mock.calls[1][0]).toBe(OVERPASS_SERVERE[1]); expect(r.length).toBe(1);
  });
  it('HTML fra begge → feil med grunn «ugyldig svar fra serveren»', async () => {
    const f = vi.fn().mockResolvedValue(html());
    const e = await hentOverpassGruppe(63.43, 10.4, 'commercial.clothing', 3000, { fetchFn: f }).catch(x => x);
    expect(f).toHaveBeenCalledTimes(2); expect(feilGrunn(e)).toBe('ugyldig svar fra serveren');
  });
  it('«runtime error» med tom liste er en feil (tidsavbrudd), og reserveserveren prøves', async () => {
    const f = vi.fn().mockResolvedValueOnce(avbrutt()).mockResolvedValueOnce(ok([el]));
    const r = await hentOverpassGruppe(63.43, 10.4, 'commercial.clothing', 3000, { fetchFn: f });
    expect(f).toHaveBeenCalledTimes(2); expect(r.length).toBe(1);
    const g = vi.fn().mockResolvedValue(avbrutt());
    const e = await hentOverpassGruppe(63.43, 10.4, 'commercial.clothing', 3000, { fetchFn: g }).catch(x => x);
    expect(feilGrunn(e)).toBe('tidsavbrudd');
  });
  it('ekte tomt svar uten remark er fortsatt «ingen steder», ikke feil', async () => {
    const f = vi.fn().mockResolvedValue(ok([]));
    expect(await hentOverpassGruppe(63.43, 10.4, 'commercial.clothing', 3000, { fetchFn: f })).toEqual([]); expect(f).toHaveBeenCalledTimes(1);
  });
  it('delvis svar (remark men med elementer) brukes', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ elements: [el], remark: 'runtime error: out of memory' }) });
    expect((await hentOverpassGruppe(63.43, 10.4, 'commercial.clothing', 3000, { fetchFn: f })).length).toBe(1);
  });
});
