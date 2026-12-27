// v1.218.735 — Busslinjer leses på kartet: kontrastkant per strek (ikke et jevnt bånd under mellomrommene) og lengre streker.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const drawn = { polys: [] };
vi.mock('leaflet', () => ({ default: {
  map: vi.fn(), tileLayer: vi.fn(), control: {},
  polyline: (pts, opts) => { const o = { pts, opts, addTo() { drawn.polys.push(o); return o; } }; return o; },
  marker: () => ({ addTo() { return this; }, bindTooltip() { return this; } }), divIcon: o => o,
} }));
vi.mock('../src/ui/themeTokens.js', () => ({ onThemeChange: vi.fn(), tokens: () => ({ mapInk: '#05070d', mapYou: '#facc15', accent: '#f59e0b' }) }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
import { drawRoute, corridorStyle } from '../src/ui/map.js';

const dash = s => String(s.dashArray).split(/\s+/).map(Number);
beforeEach(() => { drawn.polys.length = 0; });

describe('busslinje: kant per strek og lengre streker (v1.218.735)', () => {
  it('bussen har lange streker med et tydelig gap; bane er hel strek', () => {
    const [på, av] = dash(corridorStyle('bus', '#e60000'));
    expect(på).toBeGreaterThanOrEqual(12);
    expect(av).toBeGreaterThanOrEqual(10);
    expect(corridorStyle('metro', '#f60').dashArray).toBeUndefined();
  });
  it('REPRODUKSJON: kanten under en stiplet linje var et jevnt bånd uten dash; nå samme dash og lineCap, bredere og tydeligere', () => {
    const st = corridorStyle('bus', '#e60000');
    drawRoute({}, [[0, 0], [1, 1]], st);
    const [kant, linje] = drawn.polys;
    expect(kant.opts.dashArray).toBe(linje.opts.dashArray);
    expect(kant.opts.lineCap).toBe('round');
    expect(kant.opts.weight).toBeGreaterThan(linje.opts.weight);
    expect(kant.opts.opacity).toBeGreaterThanOrEqual(0.5);
  });
  it('hel linje: kanten er som før (uten dash)', () => {
    drawRoute({}, [[0, 0], [1, 1]], corridorStyle('metro', '#f60'));
    const [kant] = drawn.polys;
    expect(kant.opts.dashArray == null).toBe(true);
  });
  it('kilde: drawLeg tegner via drawRoute (samme kant)', () => {
    expect(readFileSync('src/ui/map.js', 'utf8')).toMatch(/if \(linje\) drawRoute\(layer, pts, style\);/);
  });
});
