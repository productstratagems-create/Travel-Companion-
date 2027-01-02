// v1.218.839 — gangkartet: det rene, og at kartstilen ikke blir liggende i service workerens cache.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ringFlate, polstring } from '../src/ui/gangKart.js';

describe('ringFlate', () => {
  it('lukket ring med riktig radius i meter', () => {
    const r = ringFlate({ lat: 59.9, lon: 10.7 }, 20).coordinates[0]; expect(r[0]).toEqual(r.at(-1).map((x, i) => expect.closeTo(x, 9)));
    expect((r[0][1] - 59.9) * 111320).toBeCloseTo(20, 3); expect((r[12][0] - 10.7) * 111320 * Math.cos(59.9 * Math.PI / 180)).toBeCloseTo(20, 3);
  });
  it('uten usikkerhet eller posisjon: ingen', () => { expect(ringFlate({ lat: 1, lon: 1 }, 0)).toBeNull(); expect(ringFlate(null, 9)).toBeNull(); });
});
it('polstring: midten av det som er igjen, er plassen din', () => { const t = polstring({ y: 504 }, 700).top; expect((t + 700) / 2).toBe(504); expect(polstring({ y: 100 }, 700).top).toBe(0); });
it('sw.js: kartstilen går til nettet, flisene mellomlagres', () => {
  const s = readFileSync('public/sw.js', 'utf8'), stil = s.indexOf("url.hostname === 'tiles.stadiamaps.com' && /\\.json$/"), fliser = s.indexOf('cacheFirst(req, TILE_CACHE');
  expect(stil).toBeGreaterThan(0); expect(stil).toBeLessThan(fliser);
});
it('arbeiderfilen kopieres urørt: med `?worker` ble kartet tomt i den bygde utgaven', () => { const s = readFileSync('src/ui/gangKart.js', 'utf8'); expect(s).toContain("maplibre-gl-worker.mjs?url'"); expect(s).not.toContain('mjs?worker'); });
