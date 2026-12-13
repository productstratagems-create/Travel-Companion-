// Ny reise som generisk fra første stund (v1.218.504): avgangsdetaljer og sjekk-panelet.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { addLegToPlan, planReiseFraTrip, loadPlan, loadPlanNå, loadMaler, clearPlan, savePlan, malNøkkel, erIMaler, isLegInPlan } from '../src/api/plan.js';
import { monterSjekkPanel } from '../src/views/reiseSjekkPanel.js';

const NOW = Date.parse('2026-12-14T12:00:00+01:00'), iso = ms => new Date(ms).toISOString();
const cand = (sj, kode, dep) => ({ expectedDepartureTime: iso(dep), serviceJourney: { id: sj, line: { publicCode: kode, id: 'L' + kode, presentation: { colour: 'EC700C' } } }, destinationDisplay: { frontText: 'Mot X' }, _finalArrival: iso(dep + 600000) });
const dir = { from: 'Mortensrud', to: 'Hellerud', stopId: 'NSR:StopPlace:1', toStopId: 'NSR:StopPlace:2' };
const tripBen = (kode, fra, til, s, sj) => ({ mode: 'metro', expectedStartTime: iso(s), expectedEndTime: iso(s + 600000), fromPlace: { name: fra, latitude: 59.9, longitude: 10.8 }, toPlace: { name: til }, serviceJourney: { id: sj, line: { publicCode: kode, id: 'L' + kode } } });
const tick = () => new Promise(r => setTimeout(r, 0));
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); localStorage.clear(); clearPlan(); document.body.innerHTML = ''; });
afterEach(() => vi.useRealTimers());

describe('API: lagre som generisk', () => {
  it('addLegToPlan {generisk} lager en generisk etappe (ikke i loadPlanNå); samme reise to ganger → false; en konkret reise er uavhengig', () => {
    const l = addLegToPlan(cand('SJ1', '3', NOW + 3600000), dir, undefined, { generisk: true }); expect(l.generisk).toBe(true); expect(loadPlanNå().length).toBe(0); expect(loadMaler().length).toBe(1);
    expect(addLegToPlan(cand('SJ2', '3', NOW + 7200000), dir, undefined, { generisk: true })).toBe(false); expect(loadMaler().length).toBe(1);   // samme linje og strekning, annen dag/avgang
    expect(addLegToPlan(cand('SJ1', '3', NOW + 3600000), dir)).toBeTruthy(); expect(loadPlanNå().length).toBe(1); expect(loadMaler().length).toBe(1);   // samme avgang som KONKRET reise: egen sak
    expect(addLegToPlan(cand('SJ9', '3', NOW + 3600000), { ...dir, to: 'Annet' }, undefined, { generisk: true })).toBeTruthy(); expect(loadMaler().length).toBe(2);   // annen strekning: en ny mal
  });
  it('planReiseFraTrip {generisk}: alle etapper generiske; samme kjede to ganger → null; erIMaler finner avgangen', () => {
    const tp = { legs: [tripBen('3', 'Mortensrud', 'Hellerud', NOW + 3600000, 'A1'), tripBen('2', 'Hellerud', 'Tveita', NOW + 4500000, 'A2')] };
    const id = planReiseFraTrip(tp, undefined, { generisk: true }); expect(id).toBeTruthy(); expect(loadPlan().every(l => l.generisk && l.reise === id)).toBe(true); expect(loadPlan().length).toBe(2); expect(loadPlanNå().length).toBe(0);
    const tp2 = { legs: [tripBen('3', 'Mortensrud', 'Hellerud', NOW + 99999999, 'B1'), tripBen('2', 'Hellerud', 'Tveita', NOW + 100999999, 'B2')] };
    expect(planReiseFraTrip(tp2, undefined, { generisk: true })).toBe(null); expect(loadPlan().length).toBe(2);
    expect(erIMaler(iso(NOW + 3600000), 'A1')).toBe(true); expect(erIMaler(iso(NOW), 'XX')).toBe(false); expect(isLegInPlan(iso(NOW + 3600000), 'A1')).toBe(false);   // en mal er ikke «i reiseplanen»
    expect(malNøkkel(loadPlan().slice(0, 2))).toBe('3>mortensrud>hellerud|2>hellerud>tveita');
  });
});

describe('sjekk-panelet: Lagre som generisk reise', () => {
  const legs = [{ id: 'a', reise: 'r1', line: '3', lineId: 'L3', mode: 'metro', from: { id: 'S1', name: 'Mortensrud', lat: 59.9, lon: 10.8 }, to: { id: 'S2', name: 'Hellerud', lat: 59.9, lon: 10.8 }, depIso: iso(NOW - 86400000), arrIso: iso(NOW - 86400000 + 780000) }];
  const mont = async (gen = false) => { const rot = document.createElement('div'); document.body.append(rot); const l = gen ? legs.map(x => ({ ...x, generisk: true })) : legs;
    monterSjekkPanel(document, rot, l, { nå: () => NOW, hentEtappe: async (i, atMs) => [tripBen('3', 'Mortensrud', 'Hellerud', NOW + 3600000, 'PX')].filter(x => Date.parse(x.expectedStartTime) >= atMs) });
    rot.querySelector('[data-valg=nå]').click(); rot.querySelector('.sjekk-søk').click(); for (let i = 0; i < 8; i++) await tick(); return rot; };
  const knapp = (rot, re) => [...rot.querySelectorAll('.sjekk-knapp')].find(b => re.test(b.textContent));
  it('knappen lagrer reisen generisk, andre trykk-forsøk sier «ligger allerede»; konkret lagring er uberørt', async () => {
    let rot = await mont(); const g = knapp(rot, /generisk/); expect(g).toBeTruthy(); g.click(); expect(g.textContent).toMatch(/Lagret i Dine reiser/); expect(loadMaler().length).toBe(1); expect(loadPlanNå().length).toBe(0);
    document.body.innerHTML = ''; rot = await mont(); const g2 = knapp(rot, /generisk/); g2.click(); expect(g2.textContent).toMatch(/Ligger allerede/); expect(loadMaler().length).toBe(1);
  });
  it('ikke tilbudt når panelet selv er på en generisk reise (der heter det «Lagre som planlagt reise» = aktualiser)', async () => {
    const rot = await mont(true); expect(knapp(rot, /generisk/)).toBeFalsy(); expect(knapp(rot, /Lagre som planlagt/)).toBeTruthy();
  });
});

describe('avgangsdetaljer: knappen', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('«⭐ ta vare på som generisk reise» finnes, bruker {generisk:true}, og tilbys ikke som etappe i en reise (bedt/kandidat)', () => {
    expect(s).toMatch(/ta vare på som generisk reise/); expect(s).toMatch(/addLegToPlan\(c, dir, undefined, \{ generisk: true \}\)/); expect(s).toMatch(/if \(!bedt && !kandidat\) \{\s*\n\s*const malBtn/);
  });
  it('lager ingen kalender-ark og ingen plan-strip (ingen dato): knappens onclick kaller verken shareLegCalendar eller updatePlanCtx', () => {
    const i = s.indexOf('else malBtn.onclick'), blokk = s.slice(i, s.indexOf('ctaDiv.appendChild(malBtn)', i)); expect(blokk).not.toMatch(/shareLegCalendar|updatePlanCtx/);
  });
});
