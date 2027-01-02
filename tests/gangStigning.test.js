// @vitest-environment jsdom
// v1.218.846 — gangtiden tar med bakkene. Før: lengde delt på fart, som om alt var flatt.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { punkterLangs, lagProfil, bakkeFaktor, PUNKT_MAKS } from '../src/gangStigning.js';
import { hentStigning, hoydeUrl } from '../src/api/hoyde.js';
import { saveWalkDist, getStigning, saveStigning } from '../src/api/walkDist.js';
import { walkMinsTo, gangMinutter, haver } from '../src/geo.js';
import { gangStripe } from '../src/ui/gangvisning.js';

const LAT = 60.3965, LON = 5.329, M = 1 / 111195;   // rett nordover: 1 m = M grader
const ved = m => ({ lat: LAT + m * M, lon: LON }), rute = L => [[LAT, LON], [LAT + L * M, LON]];
const profil = (L, h) => { const p = punkterLangs(rute(L)); return lagProfil(p, p.map(x => h(x[2]))); };
const svar = h => vi.fn(async url => { const q = JSON.parse(new URL(url).searchParams.get('punkter')); return { ok: true, status: 200, json: async () => ({ punkter: q.map(([lon, lat]) => ({ x: lon, y: lat, z: h((lat - LAT) / M) })) }) }; });
const mål = L => saveWalkDist(ved(0), ved(L), rute(L), haver(LAT, LON, ved(L).lat, LON));
beforeEach(() => localStorage.clear());

describe('profilen', () => {
  it('jevn bakke på 12 %: ca. 1,5 ganger så lang tid, og alle høydemetrene telles', () => { const [, , t, opp] = profil(800, m => m * 0.12)[0]; expect(t / 800 + 1).toBeCloseTo(Math.exp(3.5 * 0.12), 1); expect(opp).toBe(96); });
  it('flatt med litt støy: ingenting', () => { for (const h of [m => 20 + Math.sin(m) * 0.2, m => m * 0.012]) expect(profil(900, h)[0].slice(2)).toEqual([0, 0]); });
  it('nedover gir aldri kortere tid', () => { expect(profil(800, m => 100 - m * 0.05)[0][2]).toBe(0); expect(profil(800, m => 200 - m * 0.2)[0][2]).toBeGreaterThan(200); for (let s = -0.6; s <= 0.6; s += 0.01) expect(bakkeFaktor(s)).toBeGreaterThanOrEqual(1); });
  it('bru over en smal dal, og undergang under en topp, er ikke bakke', () => {
    expect(profil(800, m => m > 380 && m < 460 ? 5 : 20)[0].slice(2)).toEqual([0, 0]); expect(profil(800, m => m > 380 && m < 460 ? 35 : 20)[0].slice(2)).toEqual([0, 0]);
  });
  it('en ekte dal regnes med', () => expect(profil(800, m => Math.abs(m - 400) * 0.1)[0][3]).toBeGreaterThan(30));
  it('det som gjenstår synker mot stoppet, og er 0 framme', () => { const p = profil(800, m => m * 0.1); for (let i = 1; i < p.length; i++) { expect(p[i][2]).toBeLessThan(p[i - 1][2]); expect(p[i][3]).toBeLessThan(p[i - 1][3]); } expect(p.at(-1).slice(2)).toEqual([0, 0]); });
  it('enkelte hull fylles; mangler mange, vet vi ikke', () => { const p = punkterLangs(rute(800)), h = k => p.map((x, i) => i % k === 0 ? null : x[2] * 0.1); expect(lagProfil(p, h(8))[0][3]).toBeGreaterThan(75); expect(lagProfil(p, h(3))).toBeNull(); expect(lagProfil(p, [1])).toBeNull(); expect(lagProfil(p, h(8).slice(2)), "to for få").toBeNull(); });
  it('en feil i høydene kan ikke gjøre turen uendelig lang', () => expect(profil(800, m => m < 400 ? 0 : 5000)[0][2]).toBeLessThan(400));
  it('lange turer: lengre mellom punktene, ikke flere kall', () => { const p = punkterLangs(rute(9000)); expect(p).toHaveLength(PUNKT_MAKS); expect(p.at(-1)[2]).toBeCloseTo(9000, -1); expect(punkterLangs([[1, 1]])).toEqual([]); expect(punkterLangs([[1, 1], [1, 1]])).toEqual([]); });
});
describe('minuttene', () => {
  it('REPRODUKSJON: 830 m med 100 m opp er mer enn den flate tiden, og lengden er den samme', async () => {
    mål(830); const før = walkMinsTo(ved(830), ved(0)); expect(før.opp).toBeNull(); await hentStigning(ved(830), rute(830), { fetchFn: svar(m => m * 0.12) });
    const nå = walkMinsTo(ved(830), ved(0)); expect(nå.mins - før.mins).toBeGreaterThanOrEqual(4); expect(nå.dist).toBe(før.dist); expect(nå.opp).toBeGreaterThan(95);
  });
  it('synker mens du går, og gjelder stoppets plattform like ved', async () => {
    await hentStigning(ved(830), rute(830), { fetchFn: svar(m => m * 0.12) }); expect(walkMinsTo(ved(830), ved(400)).opp).toBeLessThan(60); expect(getStigning(ved(0), ved(870)).opp).toBeGreaterThan(90);
    expect(getStigning(ved(0), ved(1000)), 'et annet stopp').toBeNull(); expect(getStigning({ lat: LAT, lon: LON + 0.01 }, ved(830)), 'et annet sted').toBeNull();
  });
  it('«ved stoppet» avgjøres av den ekte avstanden, ikke av bakken', () => { expect(gangMinutter(100, 80, 3, 60)).toBe(2); expect(gangMinutter(200, 80, 3, 60)).toBe(4 + 3); expect(gangMinutter(200, 80, 3)).toBe(3 + 3); });
  it('ødelagt lager gir dagens tall', () => { localStorage.setItem('default::t.gangStigning2', '{x'); expect(getStigning(ved(0), ved(830))).toBeNull(); localStorage.setItem('default::t.gangStigning2', '[{"p":[]},null]'); expect(getStigning(ved(0), ved(830))).toBeNull(); });
});
describe('Kartverket spørres sjelden', () => {
  it('høyst 50 punkter i et kall, lengdegrad først', async () => { const f = svar(() => 1); await hentStigning(ved(830), rute(830), { fetchFn: f }); expect(f).toHaveBeenCalledTimes(2); expect(hoydeUrl([[60, 5, 0]])).toContain(encodeURIComponent('[[5,60]]')); });
  it('går du videre på samme vei, spørres det ikke igjen; en annen vei spørres det om', async () => {
    const f = svar(m => m * 0.1); await hentStigning(ved(830), rute(830), { fetchFn: f }); f.mockClear();
    await hentStigning(ved(830), [[ved(300).lat, LON], [ved(830).lat, LON]], { fetchFn: f }); expect(f).not.toHaveBeenCalled();
    await hentStigning(ved(830), [[ved(300).lat, LON + 0.003], [ved(830).lat, LON]], { fetchFn: f }); expect(f).toHaveBeenCalled();
  });
  it('ett oppslag om gangen til samme stopp', async () => { const f = svar(() => 1); await Promise.all([hentStigning(ved(300), rute(300), { fetchFn: f }), hentStigning(ved(300), rute(300), { fetchFn: f })]); expect(f).toHaveBeenCalledTimes(1); });
  it('svikter det, lagres ingenting, og det kan prøves igjen', async () => {
    for (const f of [async () => { throw new Error('nett'); }, async url => ({ ...(await svar(m => m * 0.1)(url)), ok: false, status: 500 }), async () => ({ ok: true, json: async () => ({ punkter: [{ z: 1 }] }) })]) expect(await hentStigning(ved(830), rute(830), { fetchFn: f })).toBeNull();
    expect(getStigning(ved(0), ved(830))).toBeNull(); expect(await hentStigning(ved(830), rute(830), { fetchFn: svar(m => m * 0.1) })).not.toBeNull();
  });
  it('lageret vokser ikke', () => { for (let i = 0; i < 12; i++) saveStigning(ved(i * 1000), [[LAT, LON, 1, 1]]); expect(JSON.parse(localStorage.getItem('default::t.gangStigning2'))).toHaveLength(8); });
});
it('stripa sier hvorfor det tar tid: fra 20 m, aldri ellers', () => {
  const s = o => gangStripe({ navn: 'X', distM: 830, mins: 16, senestTekst: '18:32', fmtVarighet: m => m + ' min', oppM: o });
  expect(s(103)).toBe('X · 830 m · 16 min · 103 m opp · gå senest 18:32'); for (const o of [19, null, undefined, NaN]) expect(s(o)).not.toContain('opp');
});
