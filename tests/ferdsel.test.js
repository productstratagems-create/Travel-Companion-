/* GÅR ELLER KJØRER? (#809 steg 4). KONSTRUERTE, seedede støyspor — IKKE ekte GPS. Tersklene er hypoteser kalibrert mot denne simuleringen (konfusjonsmatrise under).
 * Buss i kø med gangfart og stillestående buss kan IKKE skilles fra gange med fart alene: det er en kjent grense, bundet som test. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { inferFerdsel, FERDSEL_TILSTANDER, GANGE_NED, GANGE_OPP, KJØRETØY_NED, MIN_FIKSER_FERDSEL, HOLD_MS } from '../src/ferdsel.js';
import { inferBevegelse } from '../src/bevegelse.js';
import { støyspor } from './fixtures/posisjon/bevegelse.js';

const slutt = sp => sp[sp.length - 1].at;
const bussX = (vmax, hver = 70, stopp = 20) => t => { const syk = hver + stopp, hel = Math.floor(t / syk); return hel * hver * vmax + Math.min(t - hel * syk, hver) * vmax; };
const LYS = t => { const c = Math.floor(t / 40); return c * 40 * 1.4 + Math.min(t - c * 40, 30) * 1.4; };
const SC = { 'gange 1,0': t => 1.0 * t, 'gange 1,4': t => 1.4 * t, 'gange 1,8': t => 1.8 * t, 'gange m/lysstopp': LYS, 'løping 3,0': t => 3.0 * t, 'sykkel 5,5': t => 5.5 * t, 'buss 10 m/s m/stopp': bussX(10), 'buss 8 m/s': bussX(8, 50, 15), 'buss i kø 1,0': t => 1.0 * t, 'buss 4 m/s sakte': t => 4 * t };
function kjør(navn, sigma, n = 60) {
  const t = { walking: 0, vehicle: 0, unknown: 0, ikkeBev: 0 };
  for (let seed = 1; seed <= 30; seed++) { const sp = støyspor({ x: SC[navn], sigma, n, seed: seed * 7 + sigma }), nå = slutt(sp) + 500, b = inferBevegelse({ spor: sp, nå }); if (b.state !== 'moving') { t.ikkeBev++; continue; } t[inferFerdsel({ spor: sp, nå, bevegelse: b }).mode]++; }
  return t;
}
const fra = (navn, sigma) => { const t = kjør(navn, sigma); return { ...t, av: 30 - t.ikkeBev }; };

describe('konfusjonsmatrise (30 seeds, 60 fikser à 1 s)', () => {
  it('gange (jevn og med lysstopp) → walking ved σ ≤ 5, og ALDRI vehicle (σ 3, 5, 8)', () => {
    for (const navn of ['gange 1,0', 'gange 1,4', 'gange 1,8', 'gange m/lysstopp']) { for (const s of [3, 5]) expect(fra(navn, s), navn + ' σ' + s).toMatchObject({ walking: 30, vehicle: 0 }); expect(fra(navn, 8).vehicle, navn + ' σ8').toBe(0); }
  });
  it('høy støy (σ 8) gir unknown heller enn gjetning: mer enn halvparten av hurtig gange blir unknown, ingen blir vehicle', () => {
    const r = fra('gange 1,8', 8); expect(r.unknown).toBeGreaterThan(15); expect(r.vehicle).toBe(0);
  });
  it('sykkel og buss i fart → vehicle (σ 3–8), ALDRI walking', () => {
    for (const navn of ['sykkel 5,5', 'buss 10 m/s m/stopp', 'buss 8 m/s']) for (const s of [3, 5, 8]) expect(fra(navn, s), navn + ' σ' + s).toMatchObject({ vehicle: 30, walking: 0 });
  });
  it('løping (3 m/s) og sakte buss (4 m/s) er bevisst unknown — aldri walking, aldri vehicle', () => {
    for (const navn of ['løping 3,0', 'buss 4 m/s sakte']) for (const s of [3, 5, 8]) expect(fra(navn, s), navn + ' σ' + s).toMatchObject({ unknown: 30, walking: 0, vehicle: 0 });
  });
  it('KJENT GRENSE: buss i kø med gangfart (1 m/s, rett strek) ser ut som gange og klassifiseres walking — det kan ikke skilles med fart alene', () => {
    expect(fra('buss i kø 1,0', 5).walking).toBe(30);
  });
});
describe('inngangsvilkår og unknown', () => {
  const gange = (o = {}) => støyspor({ x: t => 1.4 * t, sigma: 5, n: 60, seed: 4, ...o });
  const stille = (o = {}) => støyspor({ x: () => 0, sigma: 5, n: 60, seed: 3, ...o });
  it('stillstand → unknown/ro (ferdsel gjelder bare ved bekreftet bevegelse); bevegelse ukjent → unknown/ikke-bevegelse', () => {
    const sp = stille(); expect(inferFerdsel({ spor: sp, nå: slutt(sp) + 500 })).toMatchObject({ mode: 'unknown', reason: 'ro', confidence: 0 });
    const f = støyspor({ x: t => 50 * t, n: 2, seed: 7 }); expect(inferFerdsel({ spor: f, nå: slutt(f) + 500 })).toMatchObject({ mode: 'unknown', reason: 'ikke-bevegelse' });
    expect(inferFerdsel({ spor: [], nå: 1 }).mode).toBe('unknown'); expect(inferFerdsel().mode).toBe('unknown');
  });
  it('for kort/få fikser for ferdsel (men nok for bevegelse) → unknown/for-lite-grunnlag', () => {
    const sp = støyspor({ x: t => 1.4 * t, sigma: 3, n: MIN_FIKSER_FERDSEL - 1, seed: 5, takt: 6 }), nå = slutt(sp) + 500; expect(inferBevegelse({ spor: sp, nå }).state).toBe('moving'); expect(inferFerdsel({ spor: sp, nå })).toMatchObject({ mode: 'unknown', reason: 'for-lite-grunnlag' });
  });
  it('gammelt spor → unknown (bevegelsen utløper)', () => { const sp = gange(); expect(inferFerdsel({ spor: sp, nå: slutt(sp) + 60_000 }).mode).toBe('unknown'); });
  it('konfidensen er styrken på grunnlaget, 0 for unknown, og i [0, 1]; fartsbåndet er oppgitt', () => {
    const sp = gange(), r = inferFerdsel({ spor: sp, nå: slutt(sp) + 500 }); expect(r.mode).toBe('walking'); expect(r.confidence).toBeGreaterThan(0); expect(r.confidence).toBeLessThanOrEqual(1); expect(r.speedLowMps).toBeLessThanOrEqual(r.speedHighMps);
    expect(r.speedLowMps).toBeGreaterThanOrEqual(GANGE_NED); expect(r.speedHighMps).toBeLessThanOrEqual(GANGE_OPP);
    const u = fra('løping 3,0', 5); expect(u.unknown).toBe(30); const sp2 = støyspor({ x: t => 3 * t, sigma: 5, n: 60, seed: 9 }); expect(inferFerdsel({ spor: sp2, nå: slutt(sp2) + 500 }).confidence).toBe(0);
  });
  it('svært sakte bevegelse (0,55 m/s) er bevegelse, men ikke «gange» vi kan stå inne for: unknown/mellom', () => {
    const sp = støyspor({ x: t => 0.55 * t, sigma: 1, accRap: 5, n: 60, seed: 21 }), nå = slutt(sp) + 500; expect(inferBevegelse({ spor: sp, nå }).state).toBe('moving'); expect(inferFerdsel({ spor: sp, nå })).toMatchObject({ mode: 'unknown', reason: 'mellom' });
  });
  it('fartsbåndet teller: hurtig gange rett på øvre grense (2,58 m/s) er unknown fordi øvre kant av båndet passerer GANGE_OPP; litt lavere (2,3 m/s) er walking', () => {
    for (const [v, forventet] of [[2.58, 'unknown'], [2.3, 'walking']]) { const sp = støyspor({ x: t => v * t, sigma: 1, accRap: 5, n: 60, seed: 22 }); expect(inferFerdsel({ spor: sp, nå: slutt(sp) + 500 }).mode, String(v)).toBe(forventet); }
  });
  it('tilstandene er faste', () => { expect([...FERDSEL_TILSTANDER]).toEqual(['walking', 'vehicle', 'unknown']); expect(KJØRETØY_NED).toBeGreaterThan(GANGE_OPP); });
});
describe('hysterese: dødsonen holder en bekreftet tilstand i høyst HOLD_MS, uten å fornye den', () => {
  it('overgang gange → sykkel: ingen direkte flapping walking ↔ vehicle (alltid via unknown)', () => {
    const alt = støyspor({ x: t => (t < 90 ? 1.4 * t : 126 + 5.5 * (t - 90)), sigma: 5, n: 200, seed: 12 }), s = []; let forrige = null;
    for (let i = 60; i < alt.length; i++) { const r = inferFerdsel({ spor: alt.slice(i - 59, i + 1), nå: alt[i].at + 100, forrige }); s.push(r.mode); forrige = r; }
    expect(s.filter((x, i) => i > 0 && x !== s[i - 1] && x !== 'unknown' && s[i - 1] !== 'unknown').length).toBe(0); expect(s[0]).toBe('walking'); expect(s[s.length - 1]).toBe('vehicle');
  });
  it('en gammel bekreftelse (> HOLD_MS) videreføres ikke i dødsonen', () => {
    const sp = støyspor({ x: t => 3 * t, sigma: 5, n: 60, seed: 9 }), nå = slutt(sp) + 500;
    expect(inferFerdsel({ spor: sp, nå, forrige: { mode: 'walking', bekreftetVed: nå - 5000 } })).toMatchObject({ mode: 'walking', reason: 'dødsone' });
    expect(inferFerdsel({ spor: sp, nå, forrige: { mode: 'walking', bekreftetVed: nå - HOLD_MS - 1 } }).mode).toBe('unknown');
  });
});
describe('isolasjon', () => {
  it('ferdsel.js importerer bare bevegelse og haversine; ingen state/DOM/nett/lagring; ingen konsument i src (bare userContext)', () => {
    const k = fs.readFileSync('src/ferdsel.js', 'utf8'); expect([...k.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]).sort()).toEqual(['./bevegelse.js', './haversine.js']);
    expect(k).not.toMatch(/localStorage|document\.|fetch\(|window\./);
    const ALLE = fs.readdirSync('src', { recursive: true }).filter(f => String(f).endsWith('.js')).map(f => 'src/' + f);
    expect(ALLE.filter(f => f !== 'src/ferdsel.js' && /^import .* from '[^']*ferdsel\.js'/m.test(fs.readFileSync(f, 'utf8'))).sort()).toEqual(['src/userContext.js']);
  });
});
