// v1.218.789: prikken glir mellom GPS-fiksene i kjøremodus (dead reckoning med tak + glatting), aldri lenger enn appen kan stå inne for.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { glidMål, glidSteg, startGlid, GLID_VINDU_MS, GLID_MIN_FART_MS, GLID_BLEND_MS, GLID_FPS, GLID_SNAP_M } from '../src/ui/prikkGlid.js';
import { metresBetween } from '../src/haversine.js';

const A = { lat: 59.9, lon: 10.75, at: 1_000_000 };
const M = 111_320;

describe('glidMål', () => {
  it('3 s gammel fiks, 20 m/s rett nord → ca. 60 m nord, samme lengdegrad', () => {
    const p = glidMål({ fiks: A, fartMS: 20, kursGrader: 0, nå: A.at + 3000 });
    expect(metresBetween(A, p)).toBeGreaterThan(58); expect(metresBetween(A, p)).toBeLessThan(62);
    expect(p.lat).toBeGreaterThan(A.lat); expect(p.lon).toBeCloseTo(A.lon, 6);
  });
  it('kurs 90° flytter østover (lengdegrad), ikke breddegrad', () => {
    const p = glidMål({ fiks: A, fartMS: 20, kursGrader: 90, nå: A.at + 2000 });
    expect(p.lon).toBeGreaterThan(A.lon); expect(p.lat).toBeCloseTo(A.lat, 5);
    expect(metresBetween(A, p)).toBeGreaterThan(38); expect(metresBetween(A, p)).toBeLessThan(42);
  });
  it('taket: 10 s gammel gir bare vinduets avstand', () => {
    const p = glidMål({ fiks: A, fartMS: 20, kursGrader: 0, nå: A.at + 10_000 });
    expect(metresBetween(A, p)).toBeLessThan(20 * GLID_VINDU_MS / 1000 + 1); expect(metresBetween(A, p)).toBeGreaterThan(20 * GLID_VINDU_MS / 1000 - 1);
  });
  it('null uten fiks, uten kurs, under minimumsfart eller med ukjent fart', () => {
    expect(glidMål({ fiks: null, fartMS: 20, kursGrader: 0, nå: A.at })).toBeNull();
    expect(glidMål({ fiks: A, fartMS: 20, kursGrader: null, nå: A.at + 1000 })).toBeNull();
    expect(glidMål({ fiks: A, fartMS: GLID_MIN_FART_MS - 0.1, kursGrader: 0, nå: A.at + 1000 })).toBeNull();
    expect(glidMål({ fiks: A, fartMS: null, kursGrader: 0, nå: A.at + 1000 })).toBeNull();
  });
  it('fiks fra framtiden (klokkeskjev) flytter ikke bakover', () => {
    const p = glidMål({ fiks: A, fartMS: 20, kursGrader: 0, nå: A.at - 5000 });
    expect(metresBetween(A, p)).toBeLessThan(0.01);
  });
});

describe('glidSteg', () => {
  const mål = { lat: A.lat + 30 / M, lon: A.lon };
  it('beveger seg mot målet uten å passere det', () => {
    const v = glidSteg({ vist: A, mål, dt: 33, blendMs: GLID_BLEND_MS });
    expect(v.lat).toBeGreaterThan(A.lat); expect(v.lat).toBeLessThan(mål.lat);
  });
  it('konvergerer innen ca. blend-tiden', () => {
    let v = A; for (let t = 0; t < GLID_BLEND_MS; t += 33) v = glidSteg({ vist: v, mål, dt: 33, blendMs: GLID_BLEND_MS });
    expect(metresBetween(v, mål)).toBeLessThan(2);
  });
  it('dt = 0 endrer ingenting; ukjent mål beholder prikken', () => {
    expect(glidSteg({ vist: A, mål, dt: 0, blendMs: GLID_BLEND_MS })).toEqual({ lat: A.lat, lon: A.lon });
    expect(glidSteg({ vist: A, mål: null, dt: 33, blendMs: GLID_BLEND_MS })).toEqual({ lat: A.lat, lon: A.lon });
  });
  it('mer enn snap-grensen unna: hopper (teleport er ikke glidning)', () => {
    const langt = { lat: A.lat + (GLID_SNAP_M + 20) / M, lon: A.lon };
    expect(glidSteg({ vist: A, mål: langt, dt: 33, blendMs: GLID_BLEND_MS })).toEqual({ lat: langt.lat, lon: langt.lon });
  });
});

describe('startGlid: løkka', () => {
  const lag = (o = {}) => {
    let t = 0, cb = null, sett = [], mål = { lat: A.lat + 0.0003, lon: A.lon };
    const raf = f => { cb = f; return 1; }, caf = vi.fn();
    const g = startGlid({ start: A, hent: () => mål, sett: p => sett.push(p), nå: () => t, raf, caf, redusert: false, skjult: () => false, ...o });
    const tikk = (ms) => { t += ms; const f = cb; cb = null; f && f(t); };
    return { g, tikk, sett, sett_mål: m => { mål = m; }, caf };
  };
  it('kaller sett flere ganger mellom to fikser, med økende vei mot målet', () => {
    const { tikk, sett } = lag(); for (let i = 0; i < 10; i++) tikk(34);
    expect(sett.length).toBeGreaterThan(5); expect(sett[sett.length - 1].lat).toBeGreaterThan(sett[0].lat);
  });
  it('begrenset til GLID_FPS (ikke hvert bilde)', () => {
    const { tikk, sett } = lag(); for (let i = 0; i < 60; i++) tikk(16);   // 60 bilder à 16 ms ≈ 1 s
    expect(sett.length).toBeLessThanOrEqual(GLID_FPS + 2); expect(sett.length).toBeGreaterThan(GLID_FPS - 8);
  });
  it('står stille uten mål', () => {
    const { tikk, sett, sett_mål } = lag(); sett_mål(null); for (let i = 0; i < 10; i++) tikk(34); expect(sett).toHaveLength(0);
  });
  it('etter stopp() flytter et allerede planlagt bilde ingenting', () => {
    const { g, tikk, sett } = lag(); tikk(34); const n = sett.length; g.stopp(); tikk(34); tikk(34); expect(sett).toHaveLength(n);
  });
  it('stopp() avbryter løkka; skjult fane og «reduser bevegelse» flytter ingenting', () => {
    const a = lag(); a.tikk(34); a.g.stopp(); expect(a.caf).toHaveBeenCalled();
    const b = lag({ skjult: () => true }); for (let i = 0; i < 5; i++) b.tikk(34); expect(b.sett).toHaveLength(0);
    const c = lag({ redusert: true }); for (let i = 0; i < 5; i++) c.tikk(34); expect(c.sett).toHaveLength(0);
  });
});

describe('kildebinding', () => {
  it('userDot tar imot glid og flytter uten ny tegning; bil-rolig sender glid og følger prikken', () => {
    const m = readFileSync('src/ui/map.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
    expect(m).toContain('startGlid('); expect(m).toMatch(/opts\.glid/);
    const i = a.indexOf("if (_bilVis === 'bil-rolig') {"), blokk = a.slice(i, a.indexOf('return;', i));
    expect(blokk).toContain('glid:'); expect(blokk).toContain('ferdMål('); expect(readFileSync('src/ui/ferdGlid.js', 'utf8')).toContain('glidMål(');   // v1.218.848: felles kobling
  });
});

describe('kontinuitet mellom tegninger (kildebinding; Leaflet-rotate kan ikke lastes i jsdom)', () => {
  const m = readFileSync('src/ui/map.js', 'utf8');
  it('den glidde posisjonen huskes, brukes som start når den er nær, og nullstilles uten glid', () => {
    expect(m).toContain('_glidVist = p; flytt(p)'); expect(m).toMatch(/if \(_glidVist && metresBetween\(_glidVist, ll\) < GLID_SNAP_M\) flytt\(_glidVist\)/);
    expect(m).toMatch(/\} else _glidVist = null;/); expect(m).toMatch(/grp\.on && grp\.on\('remove', \(\) => \{ if \(g\) \{ g\.stopp\(\)/);
  });
  it('auto.js sentrerer på den glidde prikken', () => { expect(readFileSync('src/views/auto.js', 'utf8')).toContain('glidVist()'); });
});
