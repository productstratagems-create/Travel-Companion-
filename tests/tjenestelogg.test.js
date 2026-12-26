import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { tjenesteFor, renset, registrer, sammendrag, somTekst, tøm, installerTjenestelogg, RING_MAKS } from '../src/api/tjenestelogg.js';
import { tjenesteloggHtml } from '../src/views/settings.js';
beforeEach(() => tøm());
const resp = (status, tekst = '', h = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: k => h[k] ?? null }, clone() { return { text: async () => tekst }; } });
describe('tjenestelogg (v1.218.710)', () => {
  it('vert → tjeneste, én tabell', () => {
    const t = u => tjenesteFor(u);
    expect(t('https://api.entur.io/journey-planner/v3/graphql')).toBe('Entur reiseplanlegger');
    expect(t('https://api.entur.io/geocoder/v1/reverse?x=1')).toBe('Entur geokoder');
    expect(t('https://api.entur.io/stop-places/v1/graphql')).toBe('Entur stoppesteder');
    expect(t('https://api.entur.io/realtime/v2/vehicles/graphql')).toBe('Entur sanntid');
    expect(t('https://api.geoapify.com/v2/places?a=1')).toBe('Geoapify');
    expect(t('https://overpass-api.de/api/interpreter')).toBe('Overpass'); expect(t('https://overpass.kumi.systems/api/interpreter')).toBe('Overpass');
    expect(t('https://valhalla1.openstreetmap.de/route')).toBe('Valhalla');
    expect(t('https://api.open-meteo.com/v1/forecast')).toBe('Open-Meteo');
    expect(t('https://ws.geonorge.no/stedsnavn/v1/punkt')).toBe('Geonorge');
    expect(t('https://query.wikidata.org/sparql')).toBe('Wikidata');
    expect(t('https://example.org/x')).toBeNull();
  });
  it('renset: ingen søkestreng, aldri nøkkel eller posisjon', () => {
    const r = renset('https://api.geoapify.com/v2/places?filter=circle:10.1,59.9,250&apiKey=HEMMELIG');
    expect(r).toBe('/v2/places'); expect(r).not.toContain('HEMMELIG'); expect(r).not.toContain('59.9');
  });
  it('registrer: tellere, siste, ringbuffer-tak', () => {
    for (let i = 0; i < RING_MAKS + 5; i++) registrer({ tjeneste: 'Geoapify', metode: 'GET', sti: '/v2/places', status: 200, ms: 100 + i, bytes: 10, tid: 1000 + i });
    registrer({ tjeneste: 'Geoapify', metode: 'GET', sti: '/v2/places', status: 429, ms: 5, feil: 'for mange forespørsler', tid: 2000 });
    const s = sammendrag().find(x => x.navn === 'Geoapify');
    expect(s.ok).toBe(RING_MAKS + 5); expect(s.feil).toBe(1); expect(s.kall).toHaveLength(RING_MAKS); expect(s.sist.status).toBe(429);
  });
  it('fetch-innpakning: svaret går uendret videre, ok leses ikke, feil gir utdrag', async () => {
    const ok = resp(200, 'KROPP', { 'Content-Length': '5' }); const text = vi.spyOn(ok, 'clone');
    const w = { fetch: vi.fn(async u => (u.includes('429') ? resp(429, 'for mange!') : ok)) }; installerTjenestelogg(w);
    expect(await w.fetch('https://api.geoapify.com/v2/places?apiKey=K')).toBe(ok); expect(text).not.toHaveBeenCalled();
    const r = await w.fetch('https://overpass-api.de/api/interpreter?429'); expect(r.status).toBe(429);
    await new Promise(r => setTimeout(r, 0));
    const o = sammendrag().find(x => x.navn === 'Overpass'); expect(o.sist.status).toBe(429); expect(o.sist.utdrag).toContain('for mange');
    expect(JSON.stringify(sammendrag())).not.toContain('apiKey=K');
  });
  it('nettfeil og avbrudd registreres og kastes videre uendret; ukjent vert logges ikke', async () => {
    const e = Object.assign(new Error('x'), { name: 'TimeoutError' });
    const w = { fetch: vi.fn(async () => { throw e; }) }; installerTjenestelogg(w);
    await expect(w.fetch('https://api.open-meteo.com/v1/forecast?lat=1')).rejects.toBe(e);
    expect(sammendrag().find(x => x.navn === 'Open-Meteo').sist.feil).toContain('tidsavbrudd');
    await expect(w.fetch('https://example.org/')).rejects.toBe(e); expect(sammendrag().find(x => x.navn === 'annen')).toBeUndefined();
  });
  it('installeres bare én gang', () => { const w = { fetch: async () => resp(200) }; installerTjenestelogg(w); const f = w.fetch; installerTjenestelogg(w); expect(w.fetch).toBe(f); });
  it('HTML escapes og tom tilstand', () => {
    expect(tjenesteloggHtml([])).toContain('Ingen kall ennå');
    registrer({ tjeneste: '<b>X</b>', metode: 'GET', sti: '/<i>', status: 500, ms: 1, feil: '<script>', tid: 1 });
    const h = tjenesteloggHtml(sammendrag()); expect(h).not.toContain('<script>'); expect(h).not.toContain('<b>X</b>');
    expect(somTekst()).toContain('500');
  });
  it('kilde: installert i main.js, seksjon i «testing og måling»', () => {
    expect(readFileSync('src/main.js', 'utf8')).toContain('installerTjenestelogg(window)');
    const h = readFileSync('index.html', 'utf8'); expect(h).toContain('id="tjenestelogg"'); expect(h.indexOf('id="tjenestelogg"')).toBeGreaterThan(h.indexOf('id="v-prefs-test"'));
  });
});
