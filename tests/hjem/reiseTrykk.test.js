// Trykk på en reise på Hjem åpner Auto-rute med reisen ferdig utfylt; «Første mulige reise» ligger i hold-menyen (v1.218.533).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { reiseDir } from '../../src/views/hjem/reiseDir.js';
import { HOLD_MS } from '../../src/views/hjem/holdMeny.js';
import { monterHjem } from '../../src/views/hjem/index.js';
import { savePlan, clearPlan } from '../../src/api/plan.js';

const ptr = (el, type) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX: 0, clientY: 0, button: 0, isPrimary: true }));
const sted = (n, id, lat = 59.9, lon = 10.8) => ({ id, name: n, lat, lon });
const D = ms => new Date(ms).toISOString(), t0 = Date.now() + 3_600_000;
const legs = [
  { id: 'a', reise: 'r1', line: '3', mode: 'metro', from: sted('Mortensrud', 'NSR:S1'), to: sted('Hellerud', 'NSR:S2'), depIso: D(t0), arrIso: D(t0 + 780_000) },
  { id: 'b', reise: 'r1', line: '69', mode: 'bus', from: sted('Hellerud', 'NSR:S2'), to: sted('Dr. Dedichens vei', null, 59.95, 10.74), depIso: D(t0 + 900_000), arrIso: D(t0 + 1_500_000) },
];
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] }); document.body.innerHTML = ''; localStorage.clear(); clearPlan(); delete window._useRouteDir; });
afterEach(() => { vi.useRealTimers(); delete window._useRouteDir; });

describe('reiseDir', () => {
  it('start fra første etappe, mål fra siste, med id der den finnes og koordinater ellers', () => {
    const d = reiseDir(legs);
    expect(d).toMatchObject({ key: 'custom-out', from: 'Mortensrud', to: 'Dr. Dedichens vei', stopId: 'NSR:S1', toStopId: null, _toLat: 59.95, _toLon: 10.74, geo: null, toGeo: null });
  });
  it('uten navn på start eller mål, eller uten etapper: null (ingenting å fylle ut)', () => {
    expect(reiseDir([])).toBe(null);
    expect(reiseDir([{ from: { name: '' }, to: { name: 'B' } }])).toBe(null);
  });
});

describe('Hjem: trykk og hold på en reise', () => {
  const mont = (h = {}) => { document.body.innerHTML = '<section id="v-hjem"></section>'; const m = monterHjem({ tving: true, handlinger: h.alle || undefined }); m.tegn(); return m; };
  const hold = el => { ptr(el, 'pointerdown'); vi.advanceTimersByTime(HOLD_MS); ptr(el, 'pointerup'); };
  it('ett trykk åpner Auto-rute med reisen utfylt (ikke hurtigboksen)', () => {
    savePlan(legs); window._useRouteDir = vi.fn(); mont();
    const k = document.querySelector('.hj-reiser .hj-kort'); ptr(k, 'pointerdown'); ptr(k, 'pointerup'); k.click();
    expect(window._useRouteDir).toHaveBeenCalledTimes(1);
    expect(window._useRouteDir.mock.calls[0][0]).toMatchObject({ from: 'Mortensrud', to: 'Dr. Dedichens vei', stopId: 'NSR:S1' });
    expect(document.querySelector('.hj-spill, .hj-boks')).toBe(null);
  });
  it('hold-menyen har «Første mulige reise» først, så «Åpne og endre»', () => {
    savePlan(legs); window._useRouteDir = vi.fn(); mont();
    hold(document.querySelector('.hj-reiser .hj-kort'));
    const valg = [...document.querySelectorAll('.hold-ark [data-valg]')].map(b => b.dataset.valg);
    expect(valg.slice(0, 2)).toEqual(['første', 'åpne']);
    expect(window._useRouteDir).not.toHaveBeenCalled();
  });
  it('«Første mulige reise» viser hurtigsvaret (viewet), og åpner ikke Auto-rute', () => {
    savePlan(legs); window._useRouteDir = vi.fn(); const reise = vi.fn();
    document.body.innerHTML = '<section id="v-hjem"></section>';
    const m = monterHjem({ tving: true, handlinger: { reise, reiseTrykk: undefined, bruk: vi.fn(), velgRute: vi.fn(), innstillinger: vi.fn(), visAlt: vi.fn() } }); m.tegn();
    hold(document.querySelector('.hj-reiser .hj-kort')); document.querySelector('.hold-ark [data-valg=første]').click();
    expect(reise).toHaveBeenCalledWith('r1'); expect(window._useRouteDir).not.toHaveBeenCalled();
  });
});
