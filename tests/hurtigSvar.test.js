// Trykk på en reise i «Dine reiser» = første mulige reise (v1.218.510); hold → meny med «Åpne og endre».
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { førsteMulige, gåOmMin } from '../src/reiseSjekk.js';
import { monterHurtig } from '../src/views/reiseSjekkPanel.js';
import { monterHjem } from '../src/views/hjem/index.js';
import { savePlan, clearPlan, loadPlan, loadPlanNå } from '../src/api/plan.js';
import { clk } from '../src/ui/fmt.js';

const NOW = Date.parse('2026-12-14T22:40:00+01:00'), M = 60000, iso = ms => new Date(ms).toISOString();
const sted = (n, id) => ({ id, name: n, lat: 59.9, lon: 10.8 });
const legs = (extra = {}) => [
  { id: 'a', reise: 'r1', line: '3', lineId: 'L3', mode: 'metro', from: sted('Mortensrud', 'S1'), to: sted('Hellerud', 'S2'), depIso: iso(NOW - 86400000), arrIso: iso(NOW - 86400000 + 13 * M), ...extra },
  { id: 'b', reise: 'r1', line: '2', lineId: 'L2', mode: 'metro', from: sted('Hellerud', 'S2'), to: sted('Tveita', 'S3'), depIso: iso(NOW - 86400000 + 15 * M), arrIso: iso(NOW - 86400000 + 17 * M), ...extra },
];
const ben = (kode, fra, til, s, e, modus = 'metro') => ({ mode: modus, expectedStartTime: iso(s), expectedEndTime: iso(e), fromPlace: { name: fra, latitude: 59.9, longitude: 10.8 }, toPlace: { name: til }, serviceJourney: { id: 'SJ' + kode + s, line: { publicCode: kode, id: 'L' + kode } } });
const tabell = (...per) => vi.fn(async (i, atMs) => per[i].filter(l => Date.parse(l.expectedStartTime) >= atMs));
const tick = () => new Promise(r => setTimeout(r, 0));
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); localStorage.clear(); clearPlan(); document.body.innerHTML = ''; });
afterEach(() => vi.useRealTimers());

describe('førsteMulige / gåOmMin (rene)', () => {
  it('starttid = nå + gangtid; grå/ukjent posisjon eller manglende gangtid = nå, merket usikker', () => {
    expect(førsteMulige({ nå: NOW, gangMin: 6, gråPos: false })).toEqual({ startMs: NOW + 6 * M, gangMin: 6, usikker: false });
    expect(førsteMulige({ nå: NOW, gangMin: 6, gråPos: true })).toEqual({ startMs: NOW, gangMin: null, usikker: true });
    expect(førsteMulige({ nå: NOW, gangMin: null, gråPos: false })).toEqual({ startMs: NOW, gangMin: null, usikker: true });
    expect(førsteMulige({ nå: NOW, gangMin: 0, gråPos: false }).startMs).toBe(NOW);
  });
  it('gå om = minutter til avgang minus gangtid (aldri negativt); null uten kjent gangtid', () => {
    expect(gåOmMin({ avgMs: NOW + 10 * M, nå: NOW, gangMin: 6 })).toBe(4); expect(gåOmMin({ avgMs: NOW + 3 * M, nå: NOW, gangMin: 6 })).toBe(0); expect(gåOmMin({ avgMs: NOW + 10 * M, nå: NOW, gangMin: null })).toBe(null);
  });
});

describe('hurtigsvar', () => {
  const mont = async (l, o) => { const rot = document.createElement('div'); document.body.append(rot); await monterHurtig(document, rot, l, { nå: () => NOW, ...o }); return rot; };
  const T3 = [ben('3', 'Mortensrud', 'Hellerud', NOW + 3 * M, NOW + 16 * M), ben('3', 'Mortensrud', 'Hellerud', NOW + 8 * M, NOW + 21 * M), ben('3', 'Mortensrud', 'Hellerud', NOW + 20 * M, NOW + 33 * M)];
  const T2 = [ben('2', 'Hellerud', 'Tveita', NOW + 18 * M, NOW + 20 * M), ben('2', 'Hellerud', 'Tveita', NOW + 23 * M, NOW + 25 * M), ben('2', 'Hellerud', 'Tveita', NOW + 35 * M, NOW + 37 * M)];
  it('første mulige regnes fra nå + gangtid: med 6 min gangtid hoppes 3-min-avgangen over; «gå om» står på kortet; ÉN søkerunde (ikke panel)', async () => {
    const f = tabell(T3, T2); const rot = await mont(legs(), { hentEtappe: f, gangMin: () => 6, posGrå: () => false });
    const m = rot.querySelector('.sjekk-melding').textContent; expect(m).toContain('Første mulige: ' + clk(NOW + 8 * M)); expect(m).toContain('framme ' + clk(NOW + 25 * M)); expect(m).toMatch(/gå om 2 min/);
    expect(f.mock.calls[0][1]).toBe(NOW + 6 * M); expect(rot.querySelector('.sjekk-egen')).toBe(null); expect(rot.querySelector('.sjekk-chip')).toBe(null);   // ikke hele panelet
    expect(rot.querySelectorAll('.sjekk-etapper li').length).toBe(2); expect(rot.querySelector('.sjekk-flere')).not.toBe(null);
  });
  it('grå posisjon: regnes fra nå, sier at tidene er usikre, og sier ALDRI «gå om»', async () => {
    const rot = await mont(legs(), { hentEtappe: tabell(T3, T2), gangMin: () => 6, posGrå: () => true });
    expect(rot.querySelector('.sjekk-melding').textContent).toContain('Første mulige: ' + clk(NOW + 3 * M)); expect(rot.textContent).not.toMatch(/gå om/); expect(rot.textContent).toMatch(/Posisjonen eller gangtiden er usikker/);
  });
  it('ingen rimelig reise: nærmeste forslag med årsak (ikke «går»), og «Flere / endre tid» finnes', async () => {
    const lang = [ben('2', 'Hellerud', 'Tveita', NOW + 40 * M, NOW + 42 * M)];
    const rot = await mont(legs(), { hentEtappe: tabell([T3[0]], lang), gangMin: () => 0, posGrå: () => false });
    expect(rot.querySelector('.sjekk-ja')).toBe(null); expect(rot.querySelector('.sjekk-nei').textContent).toMatch(/Nærmeste forslag/); expect(rot.querySelector('.sjekk-feil').textContent).toMatch(/ventetid/); expect(rot.querySelector('.sjekk-flere')).not.toBe(null);
  });
  it('ingen avgang → melding og «Flere / endre tid»; feil → «kunne ikke sjekke» (ukjent ≠ nei)', async () => {
    let rot = await mont(legs(), { hentEtappe: tabell([], T2) }); expect(rot.querySelector('.sjekk-melding').textContent).toMatch(/Ingen reise funnet/);
    document.body.innerHTML = ''; rot = await mont(legs(), { hentEtappe: async () => { throw new Error('nett'); } }); expect(rot.querySelector('.sjekk-melding').textContent).toMatch(/Kunne ikke sjekke/); expect(rot.querySelector('.sjekk-flere')).not.toBe(null);
  });
  it('generisk reise: «Lagre som planlagt reise» lager en ny enkeltreise, malen urørt; vanlig reise tilbyr det ikke', async () => {
    savePlan(legs({ generisk: true })); const rot = await mont(legs({ generisk: true }), { hentEtappe: tabell(T3, T2), gangMin: () => 0, posGrå: () => false });
    const b = [...rot.querySelectorAll('.sjekk-knapp')].find(x => /Lagre som planlagt/.test(x.textContent)); expect(b).toBeTruthy(); b.click();
    expect(loadPlan().filter(l => l.generisk).length).toBe(2); expect(loadPlanNå().length).toBe(2); expect(loadPlanNå()[0].reise).not.toBe('r1');
    document.body.innerHTML = ''; const rot2 = await mont(legs(), { hentEtappe: tabell(T3, T2), gangMin: () => 0, posGrå: () => false }); expect([...rot2.querySelectorAll('.sjekk-knapp')].some(x => /Lagre som planlagt/.test(x.textContent))).toBe(false);
  });
  it('gjentakende reise viser neste planlagte; Lukk ✕ og Esc lukker', async () => {
    const lukk = vi.fn(); const rot = await mont(legs({ gjentak: { dager: [1, 2, 3, 4, 5] } }), { hentEtappe: tabell(T3, T2), gangMin: () => 0, posGrå: () => false, lukk });
    expect(rot.textContent).toMatch(/Planlagt: hverdager · neste/); rot.querySelector('.sjekk-lukk').click(); rot.querySelector('.sjekk-hurtig').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(lukk).toHaveBeenCalledTimes(2);
  });
});

describe('Hjem: trykk og hold', () => {
  beforeEach(() => { vi.useRealTimers(); vi.useFakeTimers(); vi.setSystemTime(NOW); });   // gesten bruker setTimeout
  const monterH = h => { savePlan(legs({ generisk: true })); document.body.innerHTML = '<section id="v-hjem"></section>'; const m = monterHjem({ tving: true, handlinger: { reise: vi.fn(), reiseÅpne: vi.fn(), bruk: vi.fn(), velgRute: vi.fn(), innstillinger: vi.fn(), visAlt: vi.fn(), ...h } }); m.tegn(); return m; };
  const ptr = (el, type) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX: 0, clientY: 0, button: 0, isPrimary: true }));
  it('kort trykk åpner Auto-rute (reiseTrykk); hold åpner menyen med «Første mulige reise» FØRST (hurtigsvaret), så «Åpne og endre» (panelet) (v1.218.533)', () => {
    const reise = vi.fn(), reiseÅpne = vi.fn(), reiseTrykk = vi.fn(); monterH({ reise, reiseÅpne, reiseTrykk }); const k = document.querySelector('.hj-reiser .hj-kort');
    ptr(k, 'pointerdown'); ptr(k, 'pointerup'); k.click(); expect(reiseTrykk).toHaveBeenCalledWith('r1'); expect(reise).not.toHaveBeenCalled(); expect(reiseÅpne).not.toHaveBeenCalled();
    ptr(k, 'pointerdown'); vi.advanceTimersByTime(600); ptr(k, 'pointerup'); const valg = [...document.querySelectorAll('.hold-valg')].map(b => b.dataset.valg); expect(valg).toEqual(['første', 'åpne', 'fjern', 'slett', 'avbryt']);
    document.querySelector('[data-valg=åpne]').click(); expect(reiseÅpne).toHaveBeenCalledWith('r1'); expect(document.querySelector('.hold-ark')).toBe(null);
  });
  it('Mest brukt/Nylige har ikke «Åpne og endre» (ingen panel der)', () => {
    const src = require('node:fs').readFileSync('src/views/hjem/index.js', 'utf8'); expect(src).toMatch(/slag === 'reise' \? \[\{ id: 'første', tekst: 'Første mulige reise' \}, \{ id: 'åpne'/);
  });
  it('standardhandlingene: trykk → monterHurtig, hold/åpne → monterSjekkPanel (kildekobling)', () => {
    const src = require('node:fs').readFileSync('src/views/hjem/index.js', 'utf8');
    expect(src).toMatch(/reise: id => visBoks\(id, 'hurtig'\)/); expect(src).toMatch(/reiseÅpne: id => visBoks\(id, 'panel'\)/); expect(src).toMatch(/p\.monterHurtig\(doc, boks/); expect(src).toMatch(/gangMin/); expect(src).toMatch(/posGråNå/);
  });
});
