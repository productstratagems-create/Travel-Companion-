// v1.218.813 — lengre måleperiode (150 s fra sporVindu): sakte kjøring (5 m/s ≈ 18 km/t, bybuss) oppdages stabilt også med middels GPS. Simulering med faste frø (1 Hz, normalfordelt støy).
import { describe, it, expect } from 'vitest';
import { vedvarendeFart, langFart, FART_LANG_MIN_SPENN_MS, FART_LANG_MAKS_ACC_M } from '../src/vedvarendeFart.js';
import { pushFix, pushLang, sporVindu } from '../src/trail.js';
import { iFart } from '../src/api/ombord.js';
import { readFileSync } from 'node:fs';

const rng = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = 111320, KOS = Math.cos(59.9 * Math.PI / 180);
/** faser: [[m/s, sekunder], …]. Per sekund: kort-alene (gammel oppførsel) og med lang vindu (ny). */
function kjør(faser, acc, sigma, seed, medLang = true) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  let trail = [], lg = [], nord = 0, t = 0; const ut = [];
  for (const [fart, sek] of faser) for (let i = 0; i < sek; i++, t++) {
    nord += fart; const f = { lat: 59.9 + (nord + g() * sigma) / M, lon: 10.7 + g() * sigma / (M * KOS), at: t * 1000, acc };
    trail = pushFix(trail, f); lg = pushLang(lg, f);
    ut.push({ t, v: vedvarendeFart(trail, f.at, medLang ? sporVindu(trail, lg, f.at) : undefined) });
  }
  return ut;
}
const NIVÅ = { 5: 3, 10: 6, 20: 12 };   // acc → simulert støy (sigma)
const andelTurer = (faser, acc, f, k = 40, seed = 500) => Array.from({ length: k }, (_, i) => kjør(faser, acc, NIVÅ[acc] ?? acc * 0.7, seed + i)).filter(u => u.some(f)).length / k;

describe('simulering: sakte kjøring', () => {
  it('FØR (bare kort vindu): 5 m/s er «i fart» i under 10 % av sekundene ved ±20 m og under 50 % ved ±10 m (flakker; dette er mangelen)', () => {
    const andel = acc => Array.from({ length: 30 }, (_, i) => kjør([[5, 240]], acc, NIVÅ[acc], 900 + i, false)).map(u => u.slice(40).filter(x => iFart(x.v)).length / u.slice(40).length).reduce((s, v) => s + v, 0) / 30;
    expect(andel(20)).toBeLessThan(0.1); expect(andel(10)).toBeLessThan(0.5);
  });
  it('ETTER: 5 m/s oppdages ved ±10 m innen 45 s og ±20 m innen 70 s, og blir stående (≥ 95 % av sekundene etter 80 s)', () => {
    for (const [acc, innen] of [[10, 45], [20, 70]]) {
      const turer = Array.from({ length: 40 }, (_, i) => kjør([[5, 240]], acc, NIVÅ[acc], 900 + i));
      expect(turer.filter(u => u.slice(0, innen).some(x => iFart(x.v))).length / 40, 'innen ' + acc).toBeGreaterThanOrEqual(0.9);
      const andel = turer.map(u => u.slice(80).filter(x => iFart(x.v)).length / u.slice(80).length).reduce((s, v) => s + v, 0) / 40;
      expect(andel, 'andel ' + acc).toBeGreaterThan(0.95);
    }
  });
  it('ETTER: 5 m/s ved ±5 m blir stående (tidligere 38 % av sekundene)', () => {
    const turer = Array.from({ length: 40 }, (_, i) => kjør([[5, 240]], 5, 3, 900 + i));
    expect(turer.map(u => u.slice(40).filter(x => iFart(x.v)).length / u.slice(40).length).reduce((s, v) => s + v, 0) / 40).toBeGreaterThan(0.95);
  });
  it('ETTER: gående, stillestående og 2 m/s gir 0 falske ved ±5–20 m, også over 5 minutter', () => {
    for (const acc of [5, 10, 20]) for (const fart of [1.3, 0, 2.0]) expect(andelTurer([[fart, 300]], acc, x => iFart(x.v)), acc + '/' + fart).toBe(0);
  });
  it('ETTER: går av bussen (5 m/s → stopp → gange): «i fart» slipper innen 45 s etter stoppen ved ±5–20 m', () => {
    for (const acc of [5, 10, 20]) {
      const sist = Array.from({ length: 30 }, (_, i) => { const u = kjør([[5, 150], [0, 40], [1.3, 200]], acc, NIVÅ[acc], 1300 + i); const etter = u.filter(x => x.t >= 150 && iFart(x.v)).pop(); return etter ? etter.t - 150 : 0; });
      expect(Math.max(...sist), 'acc ' + acc).toBeLessThanOrEqual(45);
    }
  });
  it('GRENSETILFELLE, målt: 3 m/s (11 km/t, like over terskelen) oppdages nå i en del av turene ved ±10 m (var under 10 %), men er ikke lovet; 2 m/s aldri', () => {
    const d = andelTurer([[3, 240]], 10, x => iFart(x.v), 30, 700);
    expect(d).toBeGreaterThan(0.4); expect(d).toBeLessThan(1);
  });
});
describe('langFart enkeltvis', () => {
  const rett = (fart, sek = 60, acc = 10, steg = 10) => Array.from({ length: Math.floor(sek / steg) + 1 }, (_, i) => ({ lat: 59.9 + fart * i * steg / M, lon: 10.7, at: i * steg * 1000, acc }));
  it('rett linje: fart minus støy; vet ikke for kort spenn, for få fikser, dårlig nøyaktighet', () => {
    expect(langFart(rett(8))).toBeGreaterThan(5); expect(langFart(rett(1.3))).toBeLessThan(10 / 3.6);   // gange: lovlig nedre grense ≈ 0,6 m/s, under terskelen
    expect(langFart(rett(8, 25, 10, 5))).toBeNull();   // 6 fikser, men bare 25 s
    expect(langFart(rett(8, 30, 10, 5))).not.toBeNull();   // 30 s er nok
    expect(langFart(rett(8, 60, 10, 30))).toBeNull();   // 3 fikser
    expect(langFart(rett(8, 60, FART_LANG_MAKS_ACC_M + 1))).toBeNull();
    expect(langFart(rett(8, 60, 30))).toBeNull();   // bokstavelig: ±30 m er for dårlig for det lange vinduet (målt: falske ved ±35 m)
    expect(langFart(rett(8, 60, 24))).not.toBeNull();
    expect(langFart(null)).toBeNull(); expect(langFart([])).toBeNull();
  });
  it('midtpunktet velges etter TID, ikke indeks (tett hale + glissent hode)', () => {
    const hode = Array.from({ length: 4 }, (_, i) => ({ lat: 59.9 + 8 * i * 20 / M, lon: 10.7, at: i * 20000, acc: 10 }));
    const hale = Array.from({ length: 12 }, (_, i) => ({ lat: 59.9 + 8 * (120 + i) / M, lon: 10.7, at: (120 + i) * 1000, acc: 10 }));
    expect(langFart([...hode, ...hale])).toBeGreaterThan(5);
  });
  it('vedvarendeFart tar det største av kort og lang, og lang ikke-oppgitt gir som før', () => {
    const kort = Array.from({ length: 10 }, (_, i) => ({ lat: 59.9, lon: 10.7, at: 200000 + i * 1000, acc: 20 }));   // ±20 m: kort vindu kan ikke si at du står (ingen vern)
    const l = rett(8, 150).map(f => ({ ...f, at: f.at + 60000 }));   // slutter ved 210 s
    expect(vedvarendeFart(kort, 209000, l)).toBeGreaterThan(5);
    expect(vedvarendeFart(kort, 209000)).toBe(0);
  });
  it('trygt sakte i det korte vinduet (god GPS) slår det lange ikke til', () => {
    const lang = rett(8, 150, 5), kort = Array.from({ length: 10 }, (_, i) => ({ lat: 59.9, lon: 10.7, at: 200000 + i * 1000, acc: 3 }));
    expect(vedvarendeFart(kort, 209000, lang)).toBe(0);
  });
});
describe('koblingen (kildebinding)', () => {
  it('hvorErDu sender det lange sporet fra sporVindu', () => { expect(readFileSync('src/geo.js', 'utf8')).toContain('vedvarendeFart(state.posTrail, t, sporVindu(state.posTrail, state.posTrailLang, t))'); });
});
