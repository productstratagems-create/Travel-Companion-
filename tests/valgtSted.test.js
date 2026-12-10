// Valgt sted: når spør appen «gå tilbake til posisjonen din?» (v1.218.430). Grenseverdien måles som forflytning av GPS siden stedet ble valgt (ikke avstanden til stedet:
// å planlegge fra et sted langt unna er legitimt), skalert mot nøyaktigheten, og krever et vedvarende avvik fra en fersk posisjon. Svaret «nei, behold» setter terskelen på nytt.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { FLYTT_MIN_M, FLYTT_NØYAKTIGHET_FAKTOR, FLYTT_VARIGHET_MS, flyttTerskelM, vurderValgtSted } from '../src/valgtSted.js';
import { state } from '../src/state.js';
import { hvorErDu, settValgtSted, slettValgtSted, beholdValgtSted } from '../src/geo.js';

const NÅ = Date.UTC(2026, 11, 10, 9, 0);
const A = { lat: 59.9000, lon: 10.7500 };
const nord = m => ({ lat: A.lat + m / 111320, lon: A.lon });   // m meter nord for A

describe('terskelen', () => {
  it('300 m ved god nøyaktighet; tre ganger nøyaktigheten når den er dårlig', () => {
    expect(FLYTT_MIN_M).toBe(300);
    expect(flyttTerskelM(20)).toBe(300); expect(flyttTerskelM(40)).toBe(300);
    expect(flyttTerskelM(150)).toBe(150 * FLYTT_NØYAKTIGHET_FAKTOR); expect(flyttTerskelM(null)).toBe(300);
  });
  it('begrunnelse: 300 m ≈ 3,6 min gange (5 km/t), mer enn ekstra tiden på 2 min som gangtiden er regnet med', () => {
    expect(300 / (5000 / 60)).toBeGreaterThan(2);
  });
});

describe('vurderValgtSted', () => {
  const t0 = { overSiden: null };
  const inn = (m, o = {}) => ({ anker: A, gps: nord(m), acc: 20, grå: false, nå: NÅ, ...o });
  it('ingen anker (eldre valgt sted) eller ingen GPS: ingen spørsmål', () => {
    expect(vurderValgtSted(t0, inn(500, { anker: null })).spør).toBe(false);
    expect(vurderValgtSted(t0, inn(500, { gps: null })).spør).toBe(false);
  });
  it('under terskelen (250 m): ingen spørsmål', () => {
    expect(vurderValgtSted(t0, inn(250)).spør).toBe(false);
  });
  it('over terskelen men ikke vedvarende ennå: ingen spørsmål; etter varigheten: spør', () => {
    const a = vurderValgtSted(t0, inn(400));
    expect(a.spør).toBe(false); expect(a.tilstand.overSiden).toBe(NÅ);
    const b = vurderValgtSted(a.tilstand, inn(420, { nå: NÅ + FLYTT_VARIGHET_MS }));
    expect(b.spør).toBe(true); expect(b.flyttetM).toBeGreaterThan(400);
  });
  it('et stikk over terskelen som går tilbake nullstiller varigheten', () => {
    const a = vurderValgtSted(t0, inn(400)); const b = vurderValgtSted(a.tilstand, inn(100, { nå: NÅ + 10_000 }));
    expect(b.tilstand.overSiden).toBeNull();
    expect(vurderValgtSted(b.tilstand, inn(400, { nå: NÅ + 60_000 })).spør).toBe(false);
  });
  it('dårlig nøyaktighet løfter terskelen (350 m med ±150 m er støy)', () => {
    const a = vurderValgtSted(t0, inn(350, { acc: 150 })); const b = vurderValgtSted(a.tilstand, inn(350, { acc: 150, nå: NÅ + FLYTT_VARIGHET_MS * 3 }));
    expect(b.spør).toBe(false);
  });
  it('grå (gammel) posisjon avgjør ingenting, og setter ikke i gang spørsmålet', () => {
    const a = vurderValgtSted(t0, inn(900, { grå: true })); expect(a.spør).toBe(false); expect(a.tilstand.overSiden).toBeNull();
  });
  it('REPRODUKSJON (skjermen): et spørsmål som er stilt blir stående når posisjonen blir gammel — det forsvinner ikke mens du leser', () => {
    const a = vurderValgtSted(t0, inn(500)); const b = vurderValgtSted(a.tilstand, inn(500, { nå: NÅ + FLYTT_VARIGHET_MS }));
    expect(b.spør).toBe(true);
    const c = vurderValgtSted(b.tilstand, inn(500, { nå: NÅ + 120_000, grå: true })); expect(c.spør).toBe(true);
    const d = vurderValgtSted(c.tilstand, inn(500, { nå: NÅ + 130_000 })); expect(d.spør).toBe(true);
  });
  it('og slås av først når du er tydelig tilbake (innen halve terskelen), ikke ved terskelen', () => {
    const a = vurderValgtSted(t0, inn(500)); const b = vurderValgtSted(a.tilstand, inn(500, { nå: NÅ + FLYTT_VARIGHET_MS }));
    expect(vurderValgtSted(b.tilstand, inn(290, { nå: NÅ + 40_000 })).spør).toBe(true);     // like under terskelen: blafrer ikke
    expect(vurderValgtSted(b.tilstand, inn(100, { nå: NÅ + 40_000 })).spør).toBe(false);   // tilbake
  });
});

describe('i appen: ankeret følger det valgte stedet', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); state.homeLL = null; state.walkFromLL = null; state.posAt = NÅ; state.posAcc = 20; state.gpsError = null; state.posAsked = true; });
  it('REPRODUKSJON: settValgtSted husker hvor GPS var da stedet ble valgt, og ankeret overlever en omstart', () => {
    state.homeLL = A;
    settValgtSted({ label: 'Jernbanetorget', lat: 59.9112, lon: 10.7503 });
    const lagret = JSON.parse(localStorage.getItem('default:t.walkFrom') || localStorage.getItem('t.walkFrom') || Object.entries(localStorage).find(([k]) => /walkFrom/.test(k))[1]);
    expect(lagret.anker).toMatchObject({ lat: A.lat, lon: A.lon });
  });
  it('hvorErDu().valgtAvvik spør når GPS har flyttet seg vedvarende, og «behold» setter ankeret på nytt', () => {
    state.homeLL = A; settValgtSted({ lat: 59.9112, lon: 10.7503 });
    state.homeLL = nord(500);
    expect(hvorErDu(NÅ).valgtAvvik.spør).toBe(false);                                  // første fiks over terskelen
    state.posAt = NÅ + FLYTT_VARIGHET_MS;
    const h = hvorErDu(NÅ + FLYTT_VARIGHET_MS); expect(h.valgtAvvik.spør).toBe(true);
    beholdValgtSted(NÅ + FLYTT_VARIGHET_MS);                                           // «nei, behold»
    expect(hvorErDu(NÅ + FLYTT_VARIGHET_MS + 1000).valgtAvvik.spør).toBe(false);
    expect(hvorErDu(NÅ + FLYTT_VARIGHET_MS + 1000).valgt).not.toBeNull();             // stedet står
    slettValgtSted(); expect(hvorErDu(NÅ).valgtAvvik.spør).toBe(false);
  });
  it('spørsmålet står i stedvelgeren, med to svar', () => {
    const s = readFileSync('src/ui/stedVelger.js', 'utf8');
    expect(s).toMatch(/data-her="behold"/); expect(s).toMatch(/data-her="gps"/);
  });
  it('Auto-linja kobler «nei, behold stedet» til beholdValgtSted og «ja» til å slette stedet', async () => {
    const kode = (await import('../src/views/auto.js?raw')).default;
    expect(kode).toMatch(/v === 'behold'\) \{ beholdValgtSted\(\)/);
    expect(kode).toMatch(/v === 'gps'/);
  });
});

import { vurderAnkomst, ANKOMST_M, ANKOMST_VARIGHET_MS } from '../src/valgtSted.js';
describe('ankomst: tilbake til GPS (v1.218.441)', () => {
  const VALGT = { lat: 59.9112, lon: 10.7503 }, HJEMME = { lat: 59.8498, lon: 10.8190 };
  const inn = (o = {}) => ({ valgt: VALGT, anker: HJEMME, gps: { lat: 59.9115, lon: 10.7503 }, acc: 15, grå: false, nå: 1_000_000, ...o });
  const t0 = { innenSiden: null };
  it('nær stedet, men ikke før det har vart', () => {
    const a = vurderAnkomst(t0, inn()); expect(a.ankommet).toBe(false); expect(a.avstandM).toBeLessThan(ANKOMST_M);
    const b = vurderAnkomst(a.tilstand, inn({ nå: 1_000_000 + ANKOMST_VARIGHET_MS })); expect(b.ankommet).toBe(true);
  });
  it('lenger unna enn 100 m, dårlig nøyaktighet eller gammel posisjon: ikke ankommet', () => {
    expect(vurderAnkomst(t0, inn({ gps: { lat: 59.9135, lon: 10.7503 } })).ankommet).toBe(false);
    const a = vurderAnkomst(t0, inn({ acc: 80 })); expect(a.tilstand.innenSiden).toBeNull();
    const b = vurderAnkomst({ innenSiden: 1_000_000 }, inn({ grå: true, nå: 1_100_000 })); expect(b.ankommet).toBe(false); expect(b.tilstand.innenSiden).toBe(1_000_000);
  });
  it('sto du der da du valgte det, er valget bevisst og blir stående', () => {
    const a = vurderAnkomst(t0, inn({ anker: { lat: 59.9113, lon: 10.7503 } }));
    const b = vurderAnkomst(a.tilstand, inn({ anker: { lat: 59.9113, lon: 10.7503 }, nå: 1_000_000 + 120_000 })); expect(b.ankommet).toBe(false);
  });
  it('uten anker eller sted spør den aldri', () => { expect(vurderAnkomst(t0, inn({ anker: null })).ankommet).toBe(false); expect(vurderAnkomst(t0, inn({ valgt: null })).ankommet).toBe(false); });
  it('scheduler kaller sjekken hvert tikk', () => { expect(readFileSync('src/scheduler.js', 'utf8')).toMatch(/sjekkAnkomstValgtSted\(Date\.now\(\)\)/); });
});

import { sjekkAnkomstValgtSted } from '../src/geo.js';
describe('ankomst i geo.js (v1.218.441)', () => {
  const NÅ = 1_800_000_000_000;
  beforeEach(() => { state.homeLL = null; state.walkFromLL = null; state.walkFromAnker = null; state.posAcc = 15; });
  it('valgt sted fjernes når du har stått der i 30 s; ikke før', () => {
    state.homeLL = { lat: 59.8498, lon: 10.8190 }; settValgtSted({ lat: 59.9112, lon: 10.7503 });
    state.homeLL = { lat: 59.9113, lon: 10.7503 };
    state.posAt = NÅ; expect(sjekkAnkomstValgtSted(NÅ)).toBe(false); expect(hvorErDu(NÅ).valgt).not.toBeNull();
    state.posAt = NÅ + 30_000; expect(sjekkAnkomstValgtSted(NÅ + 31_000)).toBe(true); expect(hvorErDu(NÅ + 31_000).valgt).toBeNull();
  });
  it('valgt sted du valgte mens du sto der blir stående', () => {
    state.homeLL = { lat: 59.9112, lon: 10.7503 }; settValgtSted({ lat: 59.9113, lon: 10.7503 });
    state.posAt = NÅ; sjekkAnkomstValgtSted(NÅ); state.posAt = NÅ + 59_000; expect(sjekkAnkomstValgtSted(NÅ + 60_000)).toBe(false); expect(hvorErDu(NÅ).valgt).not.toBeNull();
  });
});
