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
