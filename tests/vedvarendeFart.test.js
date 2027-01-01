// v1.218.810 — gående fikk «i fart» (og «Kjører du bil?») i 90–100 % av turene: filterets fart er en støyete differanse. Simulering med faste frø + enhetstester.
import { describe, it, expect } from 'vitest';
import { vedvarendeFart, FART_MIN_VINDU_MS, FART_MIN_FIKSER, FART_STØY_SIGMA, FART_MAKS_ACC_M } from '../src/vedvarendeFart.js';
import { nyttFilter, oppdater, fartVed } from '../src/kalman.js';
import { pushFix } from '../src/trail.js';
import { iFart, OMBORD_MIN_FART_MS } from '../src/api/ombord.js';
import { fartFakta } from '../src/geo.js';
import { bilTilstand } from '../src/bilModus.js';

const rng = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M = 111320, KOS = Math.cos(59.9 * Math.PI / 180);
/** Simulert tur: jevn fart nordover, normalfordelt støy `sigma` (m) per akse, nøyaktighet `acc`, 1 fiks/s, `n` sekunder. Returnerer, per sekund: filterets fart og den vedvarende. */
function tur({ fart, acc, sigma, n = 60, seed = 1, hopp = 0 }) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  let f = null, spor = []; const ut = [];
  for (let i = 0; i < n; i++) {
    if (hopp && i % hopp === 1) continue;   // tapte fikser
    const at = i * 1000, fiks = { lat: 59.9 + (fart * i + g() * sigma) / M, lon: 10.7 + (g() * sigma) / (M * KOS), at, acc };
    f = f ? oppdater(f, fiks) : nyttFilter(fiks); spor = pushFix(spor, fiks);
    ut.push({ filter: fartVed(f, at, 60_000), vedv: vedvarendeFart(spor, at) });
  }
  return ut;
}
const andelTurer = (opts, f, k = 60) => Array.from({ length: k }, (_, i) => tur({ ...opts, seed: 100 + i })).filter(t => t.some(f)).length / k;

describe('simuleringen: før og etter', () => {
  const NIVÅ = [[5, 3], [10, 6], [20, 12], [35, 25], [65, 50], [100, 80]];
  it('FØR: filterets fart gir «i fart» for gående i nesten alle turer (dette er feilen)', () => {
    for (const [acc, sigma] of NIVÅ) expect(andelTurer({ fart: 1.3, acc, sigma }, x => iFart(x.filter)), 'acc ' + acc).toBeGreaterThan(0.85);
  });
  it('ETTER: gående, stillestående og rask gange (2 m/s) gir aldri «i fart» ved ±5–20 m, heller ikke med tapte fikser', () => {
    for (const [acc, sigma] of NIVÅ.slice(0, 3)) for (const fart of [1.3, 0, 2.0]) { expect(andelTurer({ fart, acc, sigma }, x => iFart(x.vedv)), acc + '/' + fart).toBe(0); expect(andelTurer({ fart, acc, sigma, hopp: 3 }, x => iFart(x.vedv)), 'tapt ' + acc + '/' + fart).toBe(0); }
  });
  it('ETTER: dårligere GPS (±35 m) gir få falske, ±65–100 m gir «vet ikke» (aldri fart)', () => {
    expect(andelTurer({ fart: 1.3, acc: 35, sigma: 25 }, x => iFart(x.vedv))).toBeLessThanOrEqual(0.05);
    for (const [acc, sigma] of NIVÅ.slice(4)) for (const fart of [1.3, 0, 5]) expect(andelTurer({ fart, acc, sigma }, x => iFart(x.vedv)), acc + '/' + fart).toBe(0);
  });
  it('ETTER: kjørende oppdages med god GPS: 8 m/s innen 15 s ved ±5–10 m, 5 m/s innen 20 s ved ±5 m, og er for det meste stående (8 m/s) / flakker (5 m/s)', () => {
    for (const [acc, sigma, fart, innen, minAndel] of [[5, 3, 8, 15, 0.9], [10, 6, 8, 15, 0.6], [5, 3, 5, 20, 0.3]]) {   // minAndel = målt andel av sekundene som er «i fart» (5 m/s flakker: 38 %)
      const turer = Array.from({ length: 40 }, (_, i) => tur({ fart, acc, sigma, seed: 300 + i }));
      expect(turer.filter(t => t.slice(0, innen).some(x => iFart(x.vedv))).length / 40, acc + '/' + fart).toBeGreaterThan(0.9);
      const andel = turer.map(t => t.slice(25).filter(x => iFart(x.vedv)).length / 35).reduce((s, v) => s + v, 0) / 40;   // andel av sekundene etter 25 s som er «i fart»
      expect(andel, 'stående ' + acc + '/' + fart).toBeGreaterThan(minAndel);
    }
  });
  it('KOSTNADEN, målt og sagt høyt: ved ±20 m oppdages 8 m/s sjelden og 5 m/s aldri (appen sier da ingenting om fart)', () => {
    const turer = fart => Array.from({ length: 40 }, (_, i) => tur({ fart, acc: 20, sigma: 12, seed: 700 + i }));
    expect(turer(5).filter(t => t.some(x => iFart(x.vedv))).length).toBeLessThanOrEqual(2);
    expect(turer(8).filter(t => t.slice(0, 15).some(x => iFart(x.vedv))).length / 40).toBeLessThan(0.3);
  });
});
const fx = (i, nord, acc = 10) => ({ lat: 59.9 + nord / M, lon: 10.7, at: i * 1000, acc });
describe('vedvarendeFart enkeltvis', () => {
  const rett = (fart, n = 10, acc = 5) => Array.from({ length: n }, (_, i) => fx(i, fart * i, acc));
  it('rett linje: fart minus støy; gange gir 0, bil gir fart', () => {
    expect(vedvarendeFart(rett(8), 9000)).toBeCloseTo((8 * 4 - FART_STØY_SIGMA * Math.hypot(5, 5)) / 4, 1);   // minste av hele sporet og de to halvdelene; den siste halvdelen (4 s) er kortest = strengest
    expect(vedvarendeFart(rett(1.3), 9000)).toBe(0);
  });
  it('vet ikke (null): for få fikser, for kort tid, ukjent nøyaktighet, gammel, ugyldig inndata', () => {
    expect(vedvarendeFart(rett(8, FART_MIN_FIKSER - 1), 3000)).toBeNull();
    expect(vedvarendeFart([fx(0, 0), fx(1, 8), fx(2, 16), fx(3, 24)], 3000)).toBeNull();            // 3 s < vinduet
    expect(vedvarendeFart(rett(8).map(f => ({ ...f, acc: null })), 9000)).toBeNull();
    expect(vedvarendeFart(rett(8), 9000 + 60_000)).toBeNull();
    for (const s of [null, undefined, [], 'x']) expect(vedvarendeFart(s, 1000)).toBeNull(); expect(vedvarendeFart(rett(8), NaN)).toBeNull();
    expect(vedvarendeFart(rett(8, 10, FART_MAKS_ACC_M + 1), 9000)).toBeNull();   // for dårlig nøyaktighet
    expect(vedvarendeFart(rett(8).map((f, i) => (i === 5 ? { ...f, acc: 99 } : f)), 9000)).toBeNull();   // midtfiksen
    expect(vedvarendeFart(rett(8).map((f, i) => (i === 0 || i === 9 ? { ...f, acc: FART_MAKS_ACC_M + 1 } : f)), 9000)).toBeNull();   // bare endefiksene for dårlige
    expect(vedvarendeFart([fx(0, 0, 5), fx(5, 40, 5), fx(10, 80, 5)], 10000)).toBeNull();   // 10 s men bare 3 fikser: for få til å skille fart fra støy
    expect(FART_MIN_VINDU_MS).toBe(8000);
  });
});
describe('dommen i hvorErDu: fartFakta og bil-tilbudet', () => {
  it('med vedvarende fart er den dommen: filterfart 8 m/s men vedvarende 0 → ikke i fart, gangtid gjelder', () => {
    expect(fartFakta(8, false, false, 0)).toMatchObject({ fartMS: 8, iFart: false, gangGjelder: true });
    expect(fartFakta(0.5, false, false, 5)).toMatchObject({ iFart: true, gangGjelder: false });
    expect(fartFakta(8, false, false, null)).toMatchObject({ iFart: false, gangGjelder: true });   // vet ikke ≠ i fart
  });
  it('«om bord» slår fortsatt gjennom; fast sted gjelder fortsatt; uten vedvarende (eldre kall) som før', () => {
    expect(fartFakta(0, false, true, 0)).toMatchObject({ iFart: true, gangGjelder: false }); expect(fartFakta(5, true, false, 5).gangGjelder).toBe(true);
    expect(fartFakta(OMBORD_MIN_FART_MS, false)).toMatchObject({ iFart: true });
  });
  it('bil-tilbudet kommer for kjørende, ikke for gående', () => {
    const gå = fartFakta(6, false, false, 0), kjør = fartFakta(0, false, false, 6);
    expect(bilTilstand({ iFart: gå.iFart, kollektiv: false, svar: null, sistFart: null, nå: 1e6 })).toBe('ingen');
    expect(bilTilstand({ iFart: kjør.iFart, kollektiv: false, svar: null, sistFart: null, nå: 1e6 })).toBe('tilbud');
  });
  it('geo.js sender den vedvarende farten fra observasjonssporet', async () => {
    const { readFileSync } = await import('node:fs'); const k = readFileSync('src/geo.js', 'utf8');
    expect(k).toContain('fartFakta(fartNå(t), !!valgt, kontekst.iKjøretøy(t), vedvarendeFart(state.posTrail, t, sporVindu(state.posTrail, state.posTrailLang, t)))')   // v1.218.813: lang vindu med;
  });
});
