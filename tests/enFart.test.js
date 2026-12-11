// @vitest-environment jsdom
/**
 * ÉN «I FART» (del A, v1.218.450). Før: Auto limte `iKjøretøy` (sensor/om bord) på Kalman-farten i `fartKtx`, mens Rute, Detaljer og geo.js leste bare Kalman-farten
 * (`hvorErDu().iFart`, `gangGjelder`). Samme observasjon ga to svar. Nå eier `hvorErDu()` svaret, og alle leser det.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import * as K from '../src/kontekst.js';
import { fartFakta, hvorErDu } from '../src/geo.js';
import { state } from '../src/state.js';
import { posState } from '../src/position.js';
import { OMBORD_MIN_FART_MS } from '../src/api/ombord.js';
import { støyspor, meterTilLon } from './fixtures/posisjon/bevegelse.js';

describe('fartFakta: ren regel', () => {
  it('uten kjøretøy: som før (terskel 10 km/t)', () => {
    expect(fartFakta(null, false)).toMatchObject({ fartMS: null, iFart: false, gangGjelder: true });
    expect(fartFakta(2.0, false)).toMatchObject({ iFart: false, gangGjelder: true });
    expect(fartFakta(OMBORD_MIN_FART_MS, false)).toMatchObject({ iFart: true, gangGjelder: false });
    expect(fartFakta(OMBORD_MIN_FART_MS, true)).toMatchObject({ iFart: true, gangGjelder: true });   // fast «gå fra»-sted: gangtid gjelder uansett
  });
  it('med kjøretøy: i fart selv med lav eller ukjent Kalman-fart; observert fart røres ikke', () => {
    expect(fartFakta(null, false, true)).toMatchObject({ fartMS: null, iFart: true, gangGjelder: false, iKjøretøy: true });
    expect(fartFakta(1.0, false, true)).toMatchObject({ fartMS: 1, iFart: true, gangGjelder: false });
    expect(fartFakta(1.0, true, true).gangGjelder).toBe(true);                                        // valgt sted slår fortsatt
  });
});

describe('hvorErDu().iFart følger konteksten (reproduksjon av to svar på ett faktum)', () => {
  const NÅ = 1_800_000_000_000;
  let siste = null;
  beforeEach(() => {
    K._tilbakestill(); siste = null;
    K.settLeser(nå => ({ posTilstand: siste ? posState({ asked: true, homeLL: { lat: siste.lat, lon: siste.lon }, posAt: siste.at, acc: siste.acc, now: nå }) : null, fartMS: null }));
    state.homeLL = null; state.walkFromLL = null;
  });
  const mat = () => { const f = støyspor({ x: t => 3 * t, sigma: 3, n: 30, seed: 5 }); f.forEach(x => { siste = { ...x, at: NÅ - (f.length - 1 - f.indexOf(x)) * 1000 }; K.mat(siste); }); state.homeLL = { lat: siste.lat, lon: siste.lon }; state.posAt = siste.at; state.posAcc = 5; };
  it('om bord ifølge konteksten, lav Kalman-fart: hvorErDu sier i fart og at gangtid ikke gjelder', () => {
    mat(); K.meld({ ombord: { kind: 'ombord' } });
    const T = NÅ + 1500;                                            // etter kontekstens 1 s-buffer (BEREGN_MS), som i appen: meldingen sees ved neste beregning
    expect(K.iKjøretøy(T)).toBe(true);
    const h = hvorErDu(T);
    expect(h.iFart).toBe(true); expect(h.gangGjelder).toBe(false);
    expect(h.fartMS).toBeNull();                                  // observasjonen er uendret: dommen er utledet
  });
  it('uten kjøretøy i konteksten: som før', () => {
    mat();
    const T = NÅ + 1500;
    expect(K.iKjøretøy(T)).toBe(false);
    expect(hvorErDu(T).iFart).toBe(false); expect(hvorErDu(T).gangGjelder).toBe(true);
  });
});

describe('alle leser samme svar', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8'), geo = readFileSync('src/geo.js', 'utf8');
  it('auto.js har ikke lenger sin egen fartslim', () => {
    expect(auto).not.toMatch(/function fartKtx\b/); expect(auto).not.toMatch(/fartKtx\(/);
  });
  it('geo.js (gangTil, isWalkActive) spør hvorErDu, ikke Kalman-farten direkte', () => {
    expect(geo).not.toMatch(/gangGjelder\(fartNå\(\)/);
    expect(geo).toMatch(/hvorErDu\(\)\.gangGjelder/);
  });
});
