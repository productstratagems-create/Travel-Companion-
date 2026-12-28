// v1.218.741 — «Bussen nærmer seg», fase 2: ren modell. FIKSTURENE ER KONSTRUERTE med feltformen fra probe-målingen (28.12.2026);
// ekte kjøretøy fra probe-artefaktet (utvalg.json) kunne ikke hentes herfra (artefaktlagringen er blokkert i sandkassen).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bussForhold } from '../src/bussForhold.js';
import { BUSS_VED_STOPP_M, BUSS_PÅ_FORM_M, BUSS_INGEN_INNEN_MIN } from '../src/terskler.js';

// En rett linje nordover ved 63.39–63.41°N, 10.80°Ø, punkter hver 0,001° (≈111 m). Stoppet ligger midt på, ved 63.400 (≈ 1,1 km fra start).
const FORM = Array.from({ length: 21 }, (_, i) => [63.39 + i * 0.001, 10.80]);
const STOPP = { lat: 63.40, lon: 10.80 };
const bil = lat => ({ lat, lon: 10.80 });
const M = 111_195 / 1;   // meter per grad bredde (≈)

describe('bussForhold: langs Enturs form', () => {
  it('foran stoppet: «nærmer», avstanden langs formen (≈ 890 m)', () => {
    const r = bussForhold({ live: bil(63.392), form: FORM, stopp: STOPP, minTilAvgang: 6, linjeHarPosisjon: true });
    expect(r.tilstand).toBe('nærmer'); expect(r.sikkerhet).toBe('kjent');
    expect(Math.abs(r.avstandM - 0.008 * M)).toBeLessThan(15);
  });
  it('ved stoppet (innenfor terskelen): «ved»', () => {
    expect(bussForhold({ live: bil(63.40002), form: FORM, stopp: STOPP }).tilstand).toBe('ved');
    expect(bussForhold({ live: bil(63.39970), form: FORM, stopp: STOPP }).tilstand).toBe('ved');   // 33 m foran
  });
  it('forbi stoppet: «passert» med avstand', () => {
    const r = bussForhold({ live: bil(63.404), form: FORM, stopp: STOPP });
    expect(r.tilstand).toBe('passert'); expect(Math.abs(r.avstandM - 0.004 * M)).toBeLessThan(15);
  });
  it('grensen: akkurat utenfor ved-terskelen er ikke «ved»', () => {
    const lat = 63.40 - (BUSS_VED_STOPP_M + 20) / M;
    expect(bussForhold({ live: bil(lat), form: FORM, stopp: STOPP }).tilstand).toBe('nærmer');
    expect(bussForhold({ live: bil(63.40 + (BUSS_VED_STOPP_M + 20) / M), form: FORM, stopp: STOPP }).tilstand).toBe('passert');
  });
  it('luftlinje er ikke avstand: en L-formet linje gir avstand langs formen, ikke rett strek', () => {
    // Opp 0,005° nord, så øst 0,01°: stoppet i enden. Bussen i starten er ~2,2 km langs formen (556 m + ≈ 0,01°·cos(lat)·M), men luftlinjen er kortere.
    const L = [[63.40, 10.80], [63.405, 10.80], [63.405, 10.81]];
    const stopp = { lat: 63.405, lon: 10.81 };
    const r = bussForhold({ live: { lat: 63.40, lon: 10.80 }, form: L, stopp });
    const luft = Math.hypot(0.005 * M, 0.01 * M * Math.cos(63.4 * Math.PI / 180));
    expect(r.avstandM).toBeGreaterThan(luft + 100);
  });
});

describe('bussForhold: sier ikke mer enn vi vet', () => {
  it('uten form eller stopp: skjult, aldri luftlinje', () => {
    expect(bussForhold({ live: bil(63.392), form: null, stopp: STOPP }).tilstand).toBe('skjult');
    expect(bussForhold({ live: bil(63.392), form: [[63.4, 10.8]], stopp: STOPP }).tilstand).toBe('skjult');
    expect(bussForhold({ live: bil(63.392), form: FORM, stopp: null }).tilstand).toBe('skjult');
  });
  it('posisjon som ikke ligger på formen (> terskel): skjult', () => {
    expect(bussForhold({ live: { lat: 63.392, lon: 10.80 + (BUSS_PÅ_FORM_M + 100) / (M * Math.cos(63.4 * Math.PI / 180)) }, form: FORM, stopp: STOPP }).tilstand).toBe('skjult');
  });
  it('uten fersk posisjon: «ingen» bare når linja ellers leverer og avgangen er innen terskelen', () => {
    expect(bussForhold({ live: null, form: FORM, stopp: STOPP, minTilAvgang: BUSS_INGEN_INNEN_MIN, linjeHarPosisjon: true }).tilstand).toBe('ingen');
    expect(bussForhold({ live: null, form: FORM, stopp: STOPP, minTilAvgang: BUSS_INGEN_INNEN_MIN + 1, linjeHarPosisjon: true }).tilstand).toBe('skjult');
  });
  it('Oslo/ingen-data-områder: linja har aldri posisjon → skjult, ingen støy', () => {
    expect(bussForhold({ live: null, form: FORM, stopp: STOPP, minTilAvgang: 3, linjeHarPosisjon: false }).tilstand).toBe('skjult');
    expect(bussForhold({}).tilstand).toBe('skjult');
  });
  it('ukjent avgangstid gir ikke «ingen»', () => {
    expect(bussForhold({ live: null, form: FORM, stopp: STOPP, minTilAvgang: null, linjeHarPosisjon: true }).tilstand).toBe('skjult');
  });
});

describe('arkitektur', () => {
  it('ren modul: ingen DOM/nett/state og bare path.js + terskler', () => {
    const s = readFileSync('src/bussForhold.js', 'utf8');
    const imp = [...s.matchAll(/^import .* from '(.+)';/gm)].map(m => m[1]);
    expect(imp.sort()).toEqual(['./terskler.js', './ui/path.js']);
    expect(s).not.toMatch(/document\.|window\.|fetch\(|state\.js|Date\.now/);
  });
});
