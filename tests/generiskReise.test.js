// Generisk reise (v1.218.503): en reise i «Dine reiser» uten plan for når/hvor ofte. Aktualiseres som enkeltreise eller skiftes til gjentakende.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
vi.mock('../src/ui/map.js', async importOriginal => ({ ...(await importOriginal()), createMap: () => ({}), bindMapExpand: () => {}, drawRoute: () => {}, tømLag: () => {} }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { loadPlan, savePlan, clearPlan, loadPlanNå, loadPlanAlt, loadMaler, settReiseType, reiseType, reiser, planReiseFraTrip, isLegInPlan, planStatus } from '../src/api/plan.js';
import { ordnReiser } from '../src/planOversikt.js';
import { monterSjekkPanel } from '../src/views/reiseSjekkPanel.js';
import { hjemModell } from '../src/views/hjem/modell.js';
import { monterHjem } from '../src/views/hjem/index.js';

const NOW = Date.parse('2026-12-14T12:00:00+01:00'), H = 3_600_000, iso = ms => new Date(ms).toISOString();
const sted = (n, id) => ({ id, name: n, lat: 59.9, lon: 10.8 });
const leg = (id, reise, dep, extra = {}) => ({ id, reise, line: '3', lineId: 'L3', mode: 'metro', serviceJourneyId: 'SJ' + id, from: sted('A' + id, 'S' + id), to: sted('B' + id, 'T' + id), depIso: iso(dep), arrIso: iso(dep + 600000), ...extra });
const tick = () => new Promise(r => setTimeout(r, 0));
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); localStorage.clear(); clearPlan(); document.body.innerHTML = ''; });
afterEach(() => vi.useRealTimers());

describe('modell: enkelt / gjentak / generisk', () => {
  it('settReiseType: enkelt→generisk fjerner gjentak; generisk→gjentak fjerner generisk; rører ikke andre reiser; etapper slettes aldri', () => {
    savePlan([leg('a', 'r1', NOW + H, { gjentak: { dager: [1] } }), leg('b', 'r1', NOW + 2 * H, { gjentak: { dager: [1] } }), leg('c', 'r2', NOW + 3 * H)]);
    expect(reiseType(reiser(loadPlan())[0].legs)).toBe('gjentak');
    settReiseType('r1', 'generisk'); let p = loadPlan(); expect(p.filter(l => l.reise === 'r1').every(l => l.generisk && !l.gjentak)).toBe(true); expect(p.find(l => l.id === 'c').generisk).toBeUndefined(); expect(p.length).toBe(3);
    settReiseType('r1', 'gjentak', [1, 2, 3]); p = loadPlan(); expect(p.filter(l => l.reise === 'r1').every(l => !l.generisk && l.gjentak.dager.join() === '1,2,3')).toBe(true);
    settReiseType('r1', 'enkelt'); p = loadPlan(); expect(p.some(l => l.generisk || l.gjentak)).toBe(false); expect(settReiseType('finnesikke', 'generisk')).toBe(false);
  });
  it('REGRESJON: en generisk reise (gammel dato!) er ikke «done», står ikke i loadPlanNå, men i loadMaler og loadPlanAlt', () => {
    savePlan([leg('g', 'rg', NOW - 48 * H, { generisk: true }), leg('k', 'rk', NOW + H)]);
    expect(loadPlanNå().map(l => l.id)).toEqual(['k']); expect(loadMaler().map(l => l.id)).toEqual(['g']); expect(loadPlanAlt().map(l => l.id).sort()).toEqual(['g', 'k']);
    const o = ordnReiser(reiser(loadPlanAlt()), NOW, planStatus); expect(o.maler.map(x => x.id)).toEqual(['rg']); expect(o.ferdige).toEqual([]); expect(o.kommende.map(x => x.id)).toEqual(['rk']); expect(o.neste.id).toBe('rk');
  });
  it('en generisk etappe teller ikke som «allerede i planen» (aktualisering samme dag lager en egen enkeltreise)', () => {
    savePlan([leg('g', 'rg', NOW + H, { generisk: true, serviceJourneyId: 'SJX' })]); expect(isLegInPlan(iso(NOW + H), 'SJX')).toBe(false);
    const tp = { legs: [{ mode: 'metro', expectedStartTime: iso(NOW + H), expectedEndTime: iso(NOW + H + 600000), fromPlace: { name: 'A', latitude: 59.9, longitude: 10.8 }, toPlace: { name: 'B' }, serviceJourney: { id: 'SJX', line: { publicCode: '3', id: 'L3' } } }] };
    const id = planReiseFraTrip(tp); expect(id).toBeTruthy(); expect(loadPlan().filter(l => l.generisk).length).toBe(1); expect(loadPlanNå().length).toBe(1);
  });
});

describe('Type-valg og aktualisering i panelet', () => {
  const legsG = () => loadPlan().filter(l => l.reise === 'rg');
  const med = async (o = {}) => { const rot = document.createElement('div'); document.body.append(rot); monterSjekkPanel(document, rot, legsG(), { nå: () => NOW, hentEtappe: async () => [], ...o }); await tick(); return rot; };
  it('generisk: Type-chip «Generisk» er valgt, ingen ukedager vises, og panelet kjører IKKE søk av seg selv', async () => {
    savePlan([leg('g1', 'rg', NOW - 24 * H, { generisk: true }), leg('g2', 'rg', NOW - 24 * H + 900000, { generisk: true })]);
    const f = vi.fn(async () => []); const rot = await med({ hentEtappe: f, autoSøk: true });
    expect(rot.querySelector('[data-type=generisk]').getAttribute('aria-pressed')).toBe('true'); expect(rot.querySelector('[data-forh]')).toBe(null); expect(f).not.toHaveBeenCalled();
    expect(rot.querySelector('.sjekk-ingress').textContent).toMatch(/Generisk reise — ingen fast plan/);
  });
  it('skift til gjentakende: «Gjentas» gir hverdager, generisk fjernes, ukedager vises; tilbake til Generisk fjerner gjentakelsen', async () => {
    savePlan([leg('g1', 'rg', NOW + H, { generisk: true })]); const rot = await med();
    rot.querySelector('[data-type=gjentak]').click(); expect(loadPlan().every(l => !l.generisk && l.gjentak.dager.join() === '1,2,3,4,5')).toBe(true); expect(rot.querySelector('[data-forh=hverdager]')).not.toBe(null);
    rot.querySelector('[data-type=generisk]').click(); expect(loadPlan().every(l => l.generisk && !l.gjentak)).toBe(true); expect(rot.querySelector('[data-forh]')).toBe(null);
  });
  it('aktualiser: «Lagre som planlagt reise» lager en NY enkeltreise; malen blir stående generisk', async () => {
    savePlan([leg('g1', 'rg', NOW - 24 * H, { generisk: true })]);
    const tp = { legs: [{ mode: 'metro', expectedStartTime: iso(NOW + 5 * H), expectedEndTime: iso(NOW + 5 * H + 600000), fromPlace: { name: 'Ag1', latitude: 59.9, longitude: 10.8 }, toPlace: { name: 'Bg1' }, serviceJourney: { id: 'SJny', line: { publicCode: '3', id: 'L3' } } }] };
    const rot = await med({ hentEtappe: async () => [tp.legs[0]] }); rot.querySelector('[data-valg=nå]').click(); rot.querySelector('.sjekk-søk').click(); for (let i = 0; i < 8; i++) await tick();
    const lagre = [...rot.querySelectorAll('.sjekk-knapp')].find(b => /Lagre/.test(b.textContent)); expect(lagre).toBeTruthy(); lagre.click();
    expect(lagre.textContent).toMatch(/enkeltreise/); expect(loadMaler().length).toBe(1); expect(loadPlanNå().length).toBe(1); expect(loadPlanNå()[0].reise).not.toBe('rg'); expect(rot.querySelector('[data-type=generisk]').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Hjem og Reiseplan', () => {
  it('Hjem: generisk kort sier «generisk» (ikke klokkeslett); gjentakende viser ↻; modellen gir type', () => {
    savePlan([leg('g1', 'rg', NOW - 24 * H, { generisk: true }), leg('k1', 'rk', NOW + H, { gjentak: { dager: [1, 2] } })]);
    const m = hjemModell({ favs: [], hist: [], tripCount: () => 0, plan: loadPlanAlt(), modus: 'alle', skjult: new Set(), nå: NOW }); expect(m.reiser.map(r => r.type).sort()).toEqual(['generisk', 'gjentak']);
    document.body.innerHTML = '<section id="v-hjem"></section>'; monterHjem({ tving: true, handlinger: { reise: () => {}, bruk: () => {}, velgRute: () => {}, innstillinger: () => {}, visAlt: () => {} } }).tegn();
    const tekst = [...document.querySelectorAll('.hj-reiser .hj-kort-under')].map(x => x.textContent); expect(tekst.some(t => /generisk/.test(t) && !/\d\d:\d\d/.test(t))).toBe(true); expect(tekst.some(t => /↻/.test(t))).toBe(true);
  });
  it('Reiseplan: «Generiske reiser (N)» er en lukket gruppe uten nedtelling; en plan med BARE generiske reiser er ikke «tom»', async () => {
    savePlan([leg('g1', 'rg', NOW - 24 * H, { generisk: true })]); document.body.innerHTML = '<div id="plan-content"></div>'; const m = await import('../src/views/plan.js'); m.renderPlan();
    const el = document.getElementById('plan-content'); expect(el.querySelector('.plan-empty')).toBe(null); const g = el.querySelector('.plan-maler'); expect(g.open).toBe(false); expect(g.querySelector('summary').textContent).toMatch(/Generiske reiser \(1\)/);
    expect(g.querySelector('.plan-reise-status').textContent).toBe('generisk'); expect(g.querySelector('.plan-leg-countdown, .plan-leg-check, .plan-leg-times')).toBe(null); expect(g.querySelector('.plan-leg-cal, .plan-leg-gjenta')).toBe(null);
    expect(el.querySelector('.plan-ferdige:not(.plan-maler)')).toBe(null);
  });
});

describe('Hjem-kortet følger valget med en gang (v1.218.505)', () => {
  it('Generisk/Gjentas i panelet endrer kortets tekst uten å lukke panelet; «Slå av» gir tid uten ↻', async () => {
    savePlan([leg('k1', 'rk', NOW + H)]); document.body.innerHTML = '<section id="v-hjem"></section>';
    const h = monterHjem({ tving: true, handlinger: { reise: () => {}, bruk: () => {}, velgRute: () => {}, innstillinger: () => {}, visAlt: () => {} } }); h.tegn();
    const under = () => document.querySelector('.hj-reiser .hj-kort .hj-kort-under').textContent;
    expect(under()).toMatch(/\d\d:\d\d/); expect(under()).not.toMatch(/generisk|↻/);
    document.querySelector('.hj-reiser .hj-kort').click(); await tick(); await tick();   // åpner panelet (handlingen er ekte i denne testen via import)
    // handlinger.reise er stubbet: monter panelet selv på samme boks som Hjem ville gjort
    const boks = document.createElement('div'); boks.className = 'hj-spill'; document.querySelector('.hj-reiser').append(boks);
    const { monterSjekkPanel: mp } = await import('../src/views/reiseSjekkPanel.js'); const { reiser: rs } = await import('../src/api/plan.js');
    mp(document, boks, rs(loadPlanAlt()).find(r => r.id === 'rk').legs, { nå: () => NOW, hentEtappe: async () => [], endret: () => h.oppdaterKort && h.oppdaterKort('rk') });
    boks.querySelector('[data-type=generisk]').click(); expect(under()).toMatch(/generisk/); expect(boks.querySelector('.sjekk-panel')).not.toBe(null);
    boks.querySelector('[data-type=gjentak]').click(); expect(under()).toMatch(/↻ hverdager/); expect(boks.querySelector('.sjekk-panel')).not.toBe(null);
    boks.querySelector('[data-av]').click(); expect(under()).not.toMatch(/↻|generisk/); expect(under()).toMatch(/\d\d:\d\d/);
  });
  it('Hjems egen panel-kobling kaller oppdaterKort ved endring (ikke en full tegning som lukker panelet)', async () => {
    const { readFileSync } = await import('node:fs'); const src = readFileSync('src/views/hjem/index.js', 'utf8');
    expect(src).toMatch(/endret: \(\) => oppdaterKort\(id\)/); expect(src).not.toMatch(/endret: \(\) => tegn\(\)/);
  });
});
