// v1.218.731 — Linjer tegnes bare fra Enturs geometri: ingen rette streker mellom stopp, ingen oppdiktet startpunkt, riktig passering på sløyfer.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { formMellom, førstePassering } from '../src/ui/path.js';

const P = (lat, lon) => ({ lat, lon });
// En ringlinje (~1 km sider): start A, via B og C, tilbake til A.
const A = [59.9000, 10.7000], B = [59.9000, 10.7180], C = [59.9090, 10.7180], D = [59.9090, 10.7000];
const RING = [A, [59.9000, 10.7090], B, [59.9045, 10.7180], C, [59.9090, 10.7090], D, [59.9045, 10.7000], A];

describe('formMellom: riktig passering langs formen (v1.218.731)', () => {
  it('A (start) → C: første passering av A, så C; strekningen følger formen A-B-C', () => {
    const f = formMellom(RING, P(...A), P(...C));
    expect(f[0][0]).toBeCloseTo(A[0], 4);
    expect(f[f.length - 1][0]).toBeCloseTo(C[0], 3);
    expect(f.length).toBeLessThan(RING.length);   // ikke hele ringen
  });
  it('C → A velger A-passeringen i ENDEN av ringen (virket også før)', () => {
    const f = formMellom(RING, P(...C), P(...A));
    expect(f).not.toBeNull();
    expect(f[0][0]).toBeCloseTo(C[0], 3);
    expect(f[f.length - 1][0]).toBeCloseTo(A[0], 4);
    expect(f[f.length - 1][1]).toBeCloseTo(A[1], 4);
    expect(f.length).toBeGreaterThan(2);
  });
  it('REPRODUKSJON: samme stopp som start og slutt (ring): `til` er den SENERE passeringen (før ga formen 2 punkt — en degenerert strek)', () => {
    const f = formMellom(RING, P(...A), P(...A));
    expect(f).not.toBeNull();
    expect(f.length).toBeGreaterThan(5);   // hele ringen rundt
  });
  it('stopp langt fra formen → null (ingen gjetting)', () => {
    expect(formMellom(RING, P(60.5, 11), P(...C))).toBeNull();
    expect(førstePassering(P(60.5, 11), RING)).toBeNull();
  });
  it('rekkefølge: `til` før `fra` langs formen → null', () => {
    const rett = [[59.9, 10.70], [59.9, 10.71], [59.9, 10.72]];
    expect(formMellom(rett, P(59.9, 10.72), P(59.9, 10.70))).toBeNull();
    expect(formMellom(rett, P(59.9, 10.70), P(59.9, 10.72)).length).toBeGreaterThanOrEqual(2);
  });
});

describe('kilde: kartene tegner bare Enturs form (v1.218.731)', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8');
  it('auto.js: hvert drawStopLine-kall for en linje har `shape:` fra Entur (turForm), bortsett fra ombord-grenen', () => {
    const kall = [...auto.matchAll(/drawStopLine\(/g)].map(m => auto.slice(m.index, m.index + 520));
    const utenShape = kall.filter(k => !/shape:/.test(k));
    expect(utenShape.length).toBe(1);   // ombord uten spor: bare prikker (stoppene fra ombordKart)
    expect(utenShape[0]).toMatch(/stoppMedId/);
  });
  it('auto.js: ingen oppdiktet startpunkt foran Enturs form', () => {
    expect(auto).not.toMatch(/\[\[start\.lat, start\.lon\], \.\.\.vei\]/);
    expect(auto).toMatch(/shape: vei \|\| null/);
  });
  it('track.js / selected.js / board.js tegner bare formen', () => {
    expect(readFileSync('src/views/track.js', 'utf8')).toMatch(/pts: form \|\| \[\]/);
    expect(readFileSync('src/views/track.js', 'utf8')).not.toMatch(/drawLeg\(_tLayer, \{ mode: leg\.mode, colour: lineColor, pts, /);
    expect(readFileSync('src/views/selected.js', 'utf8')).toMatch(/pts: entForm \|\| \[\]/);
    const b = readFileSync('src/views/board.js', 'utf8');
    expect(b).toMatch(/if \(legShapePts\) drawRoute\(/);
    expect(b).toMatch(/if \(ocShape\) drawRoute\(/);
    expect(b).not.toMatch(/if \(_bRoutePts\.length >= 2\) drawRoute\(_bRouteLayer, _bRoutePts, style\)/);
  });
});
