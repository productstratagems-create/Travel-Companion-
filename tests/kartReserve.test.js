// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { sjekkKart, kartTilstand, påReserve, onKartLeverandør, _nullstill, startKartSjekk, SJEKK_MS, SJEKK_FLIS, RESERVE_URL } from '../src/ui/kartReserve.js';
import { currentTileUrl, retileMaps } from '../src/ui/map.js';
import { tjenesteFor } from '../src/api/tjenestelogg.js';
const svar = (status, type = 'image/png') => ({ ok: status >= 200 && status < 300, status, headers: { get: () => type } });
beforeEach(() => { localStorage.setItem('default::t.kart', 'stadia'); _nullstill(); vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] }); vi.setSystemTime(new Date('2026-12-26T23:33:00Z')); });
afterEach(() => vi.useRealTimers());
describe('kartet svikter aldri hvitt (v1.218.718)', () => {
  it('200 + bilde = Stadia; 429/403/500/feil type/nettfeil/tidsavbrudd = reserve, med grunn', async () => {
    expect((await sjekkKart({ fetchFn: async () => svar(200) })).ok).toBe(true); expect(påReserve()).toBe(false);
    for (const [f, g] of [[async () => svar(429), '429'], [async () => svar(403), '403'], [async () => svar(500), '500'], [async () => svar(200, 'text/html'), 'ikke et bilde'],
      [async () => { throw new Error('x'); }, 'nett'], [async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); }, 'tidsavbrudd']]) {
      _nullstill(); const r = await sjekkKart({ fetchFn: f }); expect(r.ok).toBe(false); expect(påReserve()).toBe(true); expect(kartTilstand().grunn).toContain(g);
    }
  });
  it('bytter tilbake når Stadia virker igjen; lyttere varsles bare ved endring', async () => {
    const fn = vi.fn(), av = onKartLeverandør(fn);
    await sjekkKart({ fetchFn: async () => svar(429) }); await sjekkKart({ fetchFn: async () => svar(429) }); expect(fn).toHaveBeenCalledTimes(1);
    await sjekkKart({ fetchFn: async () => svar(200) }); expect(påReserve()).toBe(false); expect(fn).toHaveBeenCalledTimes(2); av();
  });
  it('aldri to sjekker samtidig, og sjekkflisen bærer ?probe= (SW hopper over den)', async () => {
    let n = 0, urls = []; const treg = async u => { n++; urls.push(u); await new Promise(r => setTimeout(r, 0)); return svar(200); };
    vi.useRealTimers(); const a = sjekkKart({ fetchFn: treg }), b = sjekkKart({ fetchFn: treg }); expect(await b).toBeNull(); await a; expect(n).toBe(1);
    expect(urls[0]).toContain(SJEKK_FLIS + '?probe=');
  });
  it('kadens: nå, hvert 10. minutt, og når siden blir synlig', async () => {
    const fn = vi.fn(async () => svar(200)); const stopp = startKartSjekk(document, { fetchFn: fn });
    expect(fn).toHaveBeenCalledTimes(1); await vi.advanceTimersByTimeAsync(SJEKK_MS); expect(fn).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await Promise.resolve(); expect(fn).toHaveBeenCalledTimes(3); stopp();
  });
  it('map.js: flis-URL følger tilstanden, og levende kart får reserveklasse', async () => {
    expect(currentTileUrl()).toContain('stadiamaps.com'); await sjekkKart({ fetchFn: async () => svar(429) }); expect(currentTileUrl()).toBe(RESERVE_URL);
    const el = document.createElement('div'); document.body.append(el); const { createMap } = await import('../src/ui/map.js');
    const m = createMap(el); m.setView([63.4, 10.4], 10); await Promise.resolve(); retileMaps();
    expect(el.querySelector('.basemap-kartverket')).not.toBeNull();
    await sjekkKart({ fetchFn: async () => svar(200) }); expect(el.querySelector('.basemap-kartverket')).toBeNull(); m.remove();
  });
  it('tjenestelogg kjenner Stadia-flisene; SW hopper over probe og bruker tiles-v3', () => {
    expect(tjenesteFor(SJEKK_FLIS)).toBe('Kartfliser (Stadia)');
    const sw = readFileSync('public/sw.js', 'utf8'); expect(sw).toContain("'tiles-v3'"); expect(sw).toMatch(/searchParams\.has\('probe'\)\) return;/);
  });
  it('kilde: startes i main.js, og mørkt filter kun på reservekartet', () => {
    expect(readFileSync('src/main.js', 'utf8')).toContain('startKartSjekk()'); expect(readFileSync('src/style/settings.css', 'utf8')).toMatch(/\.basemap-kartverket\{filter:invert\(1\)/);
  });
});
