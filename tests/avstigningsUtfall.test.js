/**
 * avstigningsUtfall (v1.218.636): gikk du sannsynligvis av ved anbefalt stopp? Konstruerte forløp (IKKE ekte opptak):
 * en rett rute langs nord-sør, fix hvert 5. sekund i by (8 m/s) og hvert 10. sekund på tog (25 m/s).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { KJØRETØY_NED, GANGE_OPP } from '../src/ferdsel.js';
import { BEVEGELSE_MAKS_ACC_M } from '../src/bevegelse.js';
import { avstigningsUtfall, ACC_MAKS_M, FART_GANG_MAKS, FART_KJØRETØY_MIN, MIN_FIKSER_UTFALL, GÅR_VIDERE_S, TID_VINDU_MIN } from '../src/avstigningsUtfall.js';

const O = { lat: 59.85, lon: 10.83 };
const llOf = (x, y) => ({ lat: O.lat + y / 110540, lon: O.lon + x / (111320 * Math.cos(O.lat * Math.PI / 180)) });
const T0 = Date.parse('2026-12-01T07:00:00Z');
const stopp = (liste, tider = {}) => liste.map(([id, y], i) => ({ id, name: id, ...llOf(0, y), ...(tider[id] != null ? { tid: tider[id] } : {}) }));
/** Spor: kjører nordover fra y0 til y1 med fart v, så står/går normalt i retning (dx, 0) i gåSek med gangfart g. */
function spor({ y0 = 0, y1, v = 8, dt = 5, gåSek = 150, g = 1.3, acc = 10, dvelVed = null, dvelSek = 0 }) {
  const ut = []; let t = T0, y = y0;
  const push = (x, yy) => ut.push({ ...llOf(x, yy), at: t, acc });
  push(0, y);
  while (y < y1) {
    y = Math.min(y1, y + v * dt); t += dt * 1000; push(0, y);
    if (dvelVed != null && y >= dvelVed && dvelSek > 0) { for (let s = 0; s < dvelSek; s += dt) { t += dt * 1000; push(0, y); } dvelVed = null; }
  }
  for (let s = dt; s <= gåSek; s += dt) { t += dt * 1000; push(g * s, y1); }
  return ut;
}
const S = stopp([['S0', 0], ['S1', 600], ['S2', 1200]]);
const anb = id => ({ id, name: id });

describe('fulgt', () => {
  it('bybuss, avstigning ved anbefalt stopp: fart + stopp + forlot ruta + går videre', () => {
    const r = avstigningsUtfall({ stopp: S, spor: spor({ y1: 1200 }), anbefalt: anb('S2') });
    expect(r.kategori).toBe('fulgt-sannsynlig');
    expect(r.stopp.id).toBe('S2');
    expect(r.signaler).toEqual(expect.arrayContaining(['fartsovergang', 'stopp-nær', 'forlot-ruta', 'går-videre']));
    expect(r.konfidens).toBe('høy');
  });
  it('tid mot anløp teller når stoppet har tid', () => {
    const s = stopp([['S0', 0], ['S1', 600], ['S2', 1200]], { S2: T0 + 150_000 + 5000 });
    const r = avstigningsUtfall({ stopp: s, spor: spor({ y1: 1200 }), anbefalt: anb('S2') });
    expect(r.signaler).toContain('tid');
  });
  it('tid utenfor vinduet teller ikke', () => {
    const s = stopp([['S0', 0], ['S2', 1200]], { S2: T0 + 150_000 + TID_VINDU_MIN * 60_000 * 3 });
    expect(avstigningsUtfall({ stopp: s, spor: spor({ y1: 1200 }), anbefalt: anb('S2') }).signaler).not.toContain('tid');
  });
  it('tog, langt mellom stoppene: samme regel (25 m/s, fiks hvert 10. s)', () => {
    const tog = stopp([['A', 0], ['B', 6000], ['C', 12000]]);
    const r = avstigningsUtfall({ stopp: tog, spor: spor({ y1: 12000, v: 25, dt: 10 }), anbefalt: anb('C') });
    expect(r.kategori).toBe('fulgt-sannsynlig');
  });
  it('bytte: ny tur kort tid etter overgangen er et signal', () => {
    const sp = spor({ y1: 1200, gåSek: 20 });
    const slutt = sp[sp.length - 1].at;
    const r = avstigningsUtfall({ stopp: S, spor: sp, anbefalt: anb('S2'), nyTurTid: slutt + 3 * 60_000 });
    expect(r.signaler).toContain('går-videre');
    expect(r.kategori).toBe('fulgt-sannsynlig');
  });
});

describe('annet', () => {
  it('gikk av ett stopp før anbefalt', () => {
    const r = avstigningsUtfall({ stopp: S, spor: spor({ y1: 600 }), anbefalt: anb('S2') });
    expect(r.kategori).toBe('annet-sannsynlig');
    expect(r.stopp.id).toBe('S1');
  });
  it('venting ved et mellomstopp og kjøring videre er ikke avstigning: siste overgang teller', () => {
    const r = avstigningsUtfall({ stopp: S, spor: spor({ y1: 1200, dvelVed: 600, dvelSek: 40 }), anbefalt: anb('S1') });
    expect(r.kategori).toBe('annet-sannsynlig');
    expect(r.stopp.id).toBe('S2');
  });
});

describe('ukjent — appen sier ikke mer enn den vet', () => {
  it('ingen fikser (tunnel/T-bane)', () => {
    expect(avstigningsUtfall({ stopp: S, spor: [], anbefalt: anb('S2') })).toMatchObject({ kategori: 'ukjent', konfidens: 'ingen', stopp: null });
  });
  it('for få fikser (bygd, to avganger i døgnet)', () => {
    const f = spor({ y1: 1200, dt: 120, gåSek: 120 }).slice(0, MIN_FIKSER_UTFALL - 1);
    expect(avstigningsUtfall({ stopp: S, spor: f, anbefalt: anb('S2') }).kategori).toBe('ukjent');
  });
  it('dårlig nøyaktighet på alle fikser', () => {
    expect(avstigningsUtfall({ stopp: S, spor: spor({ y1: 1200, acc: 200 }), anbefalt: anb('S2') }).kategori).toBe('ukjent');
  });
  it('ingen stopp nær overgangen', () => {
    const langt = stopp([['S0', 0], ['S1', 600]]);
    const r = avstigningsUtfall({ stopp: langt, spor: spor({ y1: 1500 }), anbefalt: anb('S1') });
    expect(r.kategori).toBe('ukjent');
  });
  it('overgangen uten at du går videre (sporet stopper rett etter)', () => {
    const f = spor({ y1: 1200, gåSek: 10 });
    expect(avstigningsUtfall({ stopp: S, spor: f, anbefalt: anb('S2') }).kategori).toBe('ukjent');
  });
  it('få fikser, selv med tydelig overgang: ukjent (ikke nok grunnlag)', () => {
    const f = spor({ y1: 40, gåSek: 15 });
    expect(f.length).toBeLessThan(MIN_FIKSER_UTFALL);
    expect(avstigningsUtfall({ stopp: stopp([['S0', 40]]), spor: f, anbefalt: anb('S0') })).toMatchObject({ kategori: 'ukjent', grunn: 'for-få-fikser' });
  });
  it('signalene spriker: overgang ved ett stopp, forlot ruta ved et annet → ukjent', () => {
    const f = spor({ y1: 1200, gåSek: 0 });
    let t = f[f.length - 1].at; let y = 1200;
    for (let i = 0; i < 40; i++) { t += 10_000; y -= 24; f.push({ ...llOf(0, y), at: t, acc: 10 }); }     // går sørover langs ruta, 2,4 m/s
    for (let i = 1; i <= 12; i++) { t += 10_000; f.push({ ...llOf(20 * i, y), at: t, acc: 10 }); }          // så vekk fra ruta ved ca. S1
    const r = avstigningsUtfall({ stopp: stopp([['S0', 0], ['S1', 240], ['S2', 1200]]), spor: f, anbefalt: anb('S2') });
    expect(r).toMatchObject({ kategori: 'ukjent', grunn: 'signalene-spriker' });
  });
  it('ny tur lenge etter overgangen er ikke et bytte-signal', () => {
    const sp = spor({ y1: 1200, gåSek: 15 });
    const r = avstigningsUtfall({ stopp: S, spor: sp, anbefalt: anb('S2'), nyTurTid: sp[sp.length - 1].at + 30 * 60_000 });
    expect(r.signaler).not.toContain('går-videre');
  });
  it('en ny tur som startet FØR overgangen er ikke et bytte-signal', () => {
    const sp = spor({ y1: 1200, gåSek: 15 });
    expect(avstigningsUtfall({ stopp: S, spor: sp, anbefalt: anb('S2'), nyTurTid: T0 }).signaler).not.toContain('går-videre');
  });
  it('ingen anbefalt eller ingen stopp: ukjent', () => {
    expect(avstigningsUtfall({ stopp: S, spor: spor({ y1: 1200 }), anbefalt: null }).kategori).toBe('ukjent');
    expect(avstigningsUtfall({ stopp: [], spor: spor({ y1: 1200 }), anbefalt: anb('S2') }).kategori).toBe('ukjent');
  });
  it('kort gange etter overgangen: bare fart + stopp, derfor middels (ikke høy)', () => {
    const r = avstigningsUtfall({ stopp: S, spor: spor({ y1: 1200, gåSek: 15 }), anbefalt: anb('S2') });
    expect(r).toMatchObject({ kategori: 'fulgt-sannsynlig', konfidens: 'middels' });
    expect(r.signaler).toEqual(['fartsovergang', 'stopp-nær']);
  });
  it('stopp-nær alene (ingen overgang, ikke forlatt ruta) er aldri nok', () => {
    const stille = spor({ y1: 0, v: 0.1, gåSek: 120, g: 0.2 });   // står ved S0 hele tiden
    expect(avstigningsUtfall({ stopp: S, spor: stille, anbefalt: anb('S0') }).kategori).toBe('ukjent');
  });
});

describe('form og arkitektur', () => {
  it('terskler er hypoteser med navn', () => {
    expect(FART_KJØRETØY_MIN).toBe(4.5); expect(FART_GANG_MAKS).toBe(2.6); expect(GÅR_VIDERE_S).toBe(30);
  });
  it('tallene er bundet til ferdsel.js og bevegelse.js (som ikke kan importeres fra src)', () => {
    expect(FART_KJØRETØY_MIN).toBe(KJØRETØY_NED); expect(FART_GANG_MAKS).toBe(GANGE_OPP); expect(ACC_MAKS_M).toBe(BEVEGELSE_MAKS_ACC_M);
  });
  it('rent: ingen views, ingen lagring, ingen koordinater i resultatet', () => {
    const k = readFileSync('src/avstigningsUtfall.js', 'utf8');
    const imp = [...k.matchAll(/from\s+'([^']+)'/g)].map(m => m[1]);
    expect(imp.every(i => /^\.\/(api\/avstigning|api\/ombord|haversine)\.js$/.test(i))).toBe(true);
    const r = avstigningsUtfall({ stopp: S, spor: spor({ y1: 1200 }), anbefalt: anb('S2') });
    expect(JSON.stringify(r)).not.toMatch(/"lat"|"lon"|latitude|longitude/);
  });
});
