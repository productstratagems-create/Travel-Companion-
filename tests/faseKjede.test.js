/* S2a (v1.218.614): HELE KJEDEN bevegelsesspor → stopprelasjon → retning → fase. Konstruerte, seedede spor (ikke ekte GPS). */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('../src/storage.js', () => { let store = {}; return { storage: { get: k => store[k] ?? null, set: (k, v) => { store[k] = v; }, remove: k => { delete store[k]; }, _reset: () => { store = {}; } } }; });
import * as K from '../src/kontekst.js';
import { posState } from '../src/position.js';
import { metresBetween } from '../src/haversine.js';
import { kontekstFase, faseInput, roligFase, ROFASE_MS } from '../src/kontekstFase.js';
import { STOPP_VED_M } from '../src/userContext.js';
import { støyspor, meterTilLon } from './fixtures/posisjon/bevegelse.js';
import { LAT } from './fixtures/posisjon/baseline.js';

const STOPP = { id: 'S', lat: LAT, lon: meterTilLon(0) };
let siste = null, fart = null;
beforeEach(() => {
  K._tilbakestill(); siste = null; fart = null;
  K.settLeser(nå => ({ posTilstand: siste ? posState({ asked: true, homeLL: { lat: siste.lat, lon: siste.lon }, posAt: siste.at, acc: siste.acc, now: nå }) : null, fartMS: fart }));
});
const mat = fikser => { for (const f of fikser) { siste = f; K.mat(f); } };
/** Kjeden som auto.js kjører (samme `faseInput`): ctx + retningTil → kontekstFase. */
function fase(ekstra = {}) {
  const nå = siste.at + 2000, ctx = K.hent(nå);
  const distM = Math.round(metresBetween(siste, STOPP));
  const i = faseInput(ctx, { retning: K.retningTil(STOPP, nå), distM, atStoppM: STOPP_VED_M, posGrå: false, minTilAvgang: 5, ...ekstra });
  return { ...kontekstFase(i), distM, ctx };
}
const spor = (x, n = 40, seed = 3) => støyspor({ x, sigma: 4, n, seed });
const still = (m, seed = 1) => støyspor({ x: () => m, sigma: 5, n: 60, seed });   // samme form som kontekst.test.js «1 står stille»

describe('kjeden spor → fase', () => {
  it('går mot stoppet (langt unna) → på vei', () => { mat(spor(t => 400 - 1.4 * t)); expect(fase().fase).toBe('på vei'); });
  it('går bort fra stoppet → orienterer', () => { mat(spor(t => 150 + 1.4 * t)); expect(fase().fase).toBe('orienterer'); });
  it('har gått forbi (passert, >120 m unna) → orienterer', () => { mat(spor(t => -400 + 1.4 * t, 400)); const r = fase(); expect(r.distM).toBeGreaterThan(STOPP_VED_M); expect(r.fase).toBe('orienterer'); });
  it('står stille ved stoppet → venter', () => { mat(still(60)); const r = fase(); expect(r.ctx.movement.state).toBe('stationary'); expect(r.fase).toBe('venter'); });
  it('står stille langt unna → orienterer', () => { mat(still(400)); expect(fase().fase).toBe('orienterer'); });
  it('beveger seg innenfor 120 m: retningen kan ikke avgjøres (stoppRelasjon sier «ved») → orienterer, ikke «venter»', () => {
    mat(spor(t => 100 - 1.4 * t)); const r = fase();
    expect(r.ctx.movement.state).toBe('moving'); expect(r.distM).toBeLessThanOrEqual(STOPP_VED_M); expect(r.fase).toBe('orienterer');
  });
  it('passerer stoppet i kjøretøy (innenfor 120 m) → aldri «venter», aldri «på vei»', () => {
    fart = 12; mat(spor(t => 500 - 12 * t, 33)); const r = fase();
    expect(r.ctx.movement.mode).toBe('vehicle'); expect(r.distM).toBeLessThanOrEqual(STOPP_VED_M); expect(r.fase).toBe('orienterer');
  });
  it('kjøretøy som nærmer seg stoppet langt unna → ikke «på vei» (du er ikke til fots)', () => {
    fart = 12; mat(spor(t => 900 - 12 * t, 30)); const r = fase(); expect(r.ctx.movement.mode).toBe('vehicle'); expect(r.fase).toBe('orienterer');
  });
  it('ombord (bekreftet tur) → ombord', () => { mat(still(60)); expect(fase({ ombord: true }).fase).toBe('ombord'); });
  it('ser ut som du er ombord (transit onboard) → orienterer', () => { mat(still(60)); K.meld({ ombord: { kind: 'ombord' } }); expect(fase().fase).toBe('orienterer'); });
  it('ombord-TVIL alene fjerner ikke «venter»: står ved stoppet mens bussen kommer', () => {
    mat(still(60)); K.meld({ ombord: { kind: 'ombord-tvil' } });
    const r = fase(); expect(r.ctx.transit.state).toBe('uncertain'); expect(r.fase).toBe('venter');
  });
  it('utilstrekkelig grunnlag: to fikser / ingen fikser / grå posisjon → ingen påstand', () => {
    mat(spor(() => 60, 2)); expect(fase().fase).toBe('orienterer');
    expect(fase({ posGrå: true })).toMatchObject({ fase: 'orienterer', tillit: 0 });
    K._tilbakestill(); siste = { lat: LAT, lon: meterTilLon(60), at: 1_700_000_000_000, acc: 5 };
    expect(kontekstFase(faseInput(K.hent(siste.at), { distM: 60, atStoppM: STOPP_VED_M, retning: null })).fase).toBe('orienterer');
  });
  it('KJENT BEGRENSNING (synlig, ikke skjult): å stå stille 100 m fra stoppet gir «venter» — nærhet + ro er ikke bevis på at du venter på avgangen', () => {
    mat(still(100)); const r = fase(); expect(r.distM).toBeGreaterThan(60); expect(r.fase).toBe('venter');
  });
});

describe('ro knyttet til stoppet (roligFase)', () => {
  it('bytte av stopp arver ingen påstand: ny påstand må holde ROFASE_MS', () => {
    const t = {}; let nå = 1_000_000;
    expect(roligFase(t, 'A', 'på vei', nå)).toBe('på vei');                    // første verdi gjelder med en gang
    expect(roligFase(t, 'A', 'på vei', nå += 1000)).toBe('på vei');
    expect(roligFase(t, 'B', 'på vei', nå += 1000)).toBe('orienterer');        // nytt stopp: ingen arvet påstand
    expect(roligFase(t, 'B', 'på vei', nå += ROFASE_MS - 1)).toBe('orienterer');
    expect(roligFase(t, 'B', 'på vei', nå += 1)).toBe('på vei');               // holdt i 8 s
  });
  it('bytte tilbake A→B→A: samme regel, ingen hukommelse per stopp', () => {
    const t = {}; let nå = 1_000_000;
    roligFase(t, 'A', 'på vei', nå); roligFase(t, 'B', 'orienterer', nå += 1000);
    expect(roligFase(t, 'A', 'på vei', nå += 1000)).toBe('orienterer');
    expect(roligFase(t, 'A', 'på vei', nå += ROFASE_MS)).toBe('på vei');
  });
  it('ny avgang fra SAMME stopp nullstiller ikke (du går fortsatt dit)', () => {
    const t = {}; let nå = 1_000_000;
    roligFase(t, 'A', 'på vei', nå);
    expect(roligFase(t, 'A', 'på vei', nå += 5000)).toBe('på vei');
  });
  it('usikkerhet gir ikke en sikker påstand: bortfall holder forrige i 8 s, så nøytral; ingen flimmer ved enkeltsvingning', () => {
    const t = {}; let nå = 1_000_000;
    roligFase(t, 'A', 'venter', nå);
    expect(roligFase(t, 'A', 'orienterer', nå += 1000)).toBe('venter');
    expect(roligFase(t, 'A', 'venter', nå += 1000)).toBe('venter');            // svingningen døde ut
    roligFase(t, 'A', 'orienterer', nå += 1000);
    expect(roligFase(t, 'A', 'orienterer', nå += ROFASE_MS)).toBe('orienterer');
  });
  it('auto.js bruker hjelperne (én definisjon) og stopp-id som identitet', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toContain('kontekstFase(faseInput(brukerKontekst.hent(nå)');
    expect(s).toMatch(/roligFase\(_roFase, st \? st\.id : null, råFase\.fase, nå\)/);
  });
});
