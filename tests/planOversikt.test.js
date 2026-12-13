// Reiseplan som skalerer (v1.218.502): ren ordning/søk + en ekte render med mange reiser og mange etapper.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
vi.mock('../src/ui/map.js', async importOriginal => ({ ...(await importOriginal()), createMap: () => ({}), bindMapExpand: () => {}, drawRoute: () => {}, tømLag: () => {} }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { ordnReiser, standardÅpen, søkeTekst, treffer, SØK_FRA_ANTALL } from '../src/planOversikt.js';
import { planStatus, savePlan, clearPlan, reiser } from '../src/api/plan.js';
const NOW = Date.parse('2026-12-14T12:00:00+01:00');
const H = 3_600_000, iso = ms => new Date(ms).toISOString();
const leg = (id, reise, dep, min = 10, linje = '3', fra = 'Fra', til = 'Til') => ({ id, reise, line: linje, mode: 'metro', from: { id: 'S' + id, name: fra, lat: 59.9, lon: 10.8 }, to: { id: 'T' + id, name: til, lat: 59.9, lon: 10.8 }, depIso: iso(dep), arrIso: iso(dep + min * 60000) });
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); localStorage.clear(); clearPlan(); });
afterEach(() => vi.useRealTimers());

describe('ordnReiser', () => {
  const g = (id, dep, min = 10) => ({ id, legs: [leg(id, id, dep, min)] });
  it('pågående først, så kommende etter avreise, fullførte sist og nyeste først; neste = første kommende', () => {
    const gr = [g('gammel', NOW - 5 * H), g('senere', NOW + 3 * H), g('pågår', NOW - 5 * 60000, 30), g('snart', NOW + H), g('ferdig2', NOW - 2 * H)];
    const o = ordnReiser(gr, NOW, planStatus);
    expect(o.kommende.map(x => x.id)).toEqual(['pågår', 'snart', 'senere']); expect(o.ferdige.map(x => x.id)).toEqual(['ferdig2', 'gammel']); expect(o.neste.id).toBe('pågår');
    expect(ordnReiser([], NOW, planStatus).neste).toBe(null); expect(standardÅpen(gr[0], o.neste)).toBe(false); expect(standardÅpen(gr[2], o.neste)).toBe(true);
  });
  it('søk: alle ord må treffe (sted, linje); tomt søk treffer alt', () => {
    const t = søkeTekst([leg('a', 'r', NOW, 10, '69', 'Mortensrud', 'Hellerud')], l => l.name); expect(treffer(t, 'morten 69')).toBe(true); expect(treffer(t, 'tveita')).toBe(false); expect(treffer(t, 'morten tveita')).toBe(false);   // alle ord må treffe expect(treffer(t, '  ')).toBe(true);
  });
});

describe('Reiseplan med mange reiser og mange etapper', () => {
  const mange = () => { const l = []; for (let r = 0; r < 8; r++) for (let e = 0; e < 5; e++) l.push(leg('r' + r + 'e' + e, 'R' + r, NOW + (r + 1) * H + e * 15 * 60000, 10, String(e + 1), 'Sted' + r + '_' + e, 'Sted' + r + '_' + (e + 1))); l.push(leg('g1', 'RG', NOW - 6 * H), leg('g2', 'RG2', NOW - 4 * H)); return l; };
  const mont = async () => { document.body.innerHTML = '<div id="plan-content"></div>'; const m = await import('../src/views/plan.js'); savePlan(mange()); m.renderPlan(); return document.getElementById('plan-content'); };
  it('én linje per reise (foldbar), bare den neste åpen, fullførte samlet og lukket, søkefelt vises', async () => {
    const el = await mont(); const reiserEl = [...el.querySelectorAll('details.plan-reise')];
    expect(reiserEl.length).toBe(10); expect(reiserEl.filter(d => !d.closest('.plan-ferdige')).length).toBe(8);
    expect(reiserEl.filter(d => d.open).map(d => d.dataset.fold)).toEqual(['plan-R0']);   // bare den som gjelder nå
    const f = el.querySelector('.plan-ferdige'); expect(f.open).toBe(false); expect(f.querySelector('summary').textContent).toMatch(/Fullførte reiser \(2\)/);
    expect(el.querySelector('#plan-sok')).not.toBe(null); expect(SØK_FRA_ANTALL).toBe(6);
    const s = el.querySelector('details.plan-reise:not([open]) .plan-reise-sammendrag'); expect(s.textContent).toMatch(/4 bytter · 5 etapper/);
    expect(el.querySelectorAll('details.plan-reise[open] .plan-leg-card').length).toBe(5);
  });
  it('rekkefølge: kommende i tidsrekkefølge (R0 først) — fullførte ligger ikke øverst', async () => {
    const el = await mont(); const ids = [...el.querySelectorAll('details.plan-reise')].map(d => d.dataset.fold); expect(ids.slice(0, 8)).toEqual(['plan-R0', 'plan-R1', 'plan-R2', 'plan-R3', 'plan-R4', 'plan-R5', 'plan-R6', 'plan-R7']); expect(ids.slice(8)).toEqual(['plan-RG2', 'plan-RG']);
  });
  it('brukerens åpne/lukk huskes over ny tegning; søk skjuler det som ikke passer og sier fra når ingenting treffer', async () => {
    let el = await mont(); const d3 = el.querySelector('[data-fold=plan-R3]'); d3.open = true; d3.dispatchEvent(new Event('toggle'));
    const m = await import('../src/views/plan.js'); m.renderPlan(); el = document.getElementById('plan-content'); expect(el.querySelector('[data-fold=plan-R3]').open).toBe(true);
    const s = el.querySelector('#plan-sok'); s.value = 'sted5_2'; s.dispatchEvent(new Event('input')); expect([...el.querySelectorAll('details.plan-reise:not([hidden])')].map(d => d.dataset.fold)).toEqual(['plan-R5']);
    s.value = 'finnesikke'; s.dispatchEvent(new Event('input')); expect(el.querySelector('#plan-sok-tom').hidden).toBe(false);
  });
  it('few reiser: ingen søkefelt; én reise er åpen', async () => {
    document.body.innerHTML = '<div id="plan-content"></div>'; const m = await import('../src/views/plan.js'); savePlan([leg('a', 'r1', NOW + H), leg('b', 'r1', NOW + H + 20 * 60000)]); m.renderPlan();
    const el = document.getElementById('plan-content'); expect(el.querySelector('#plan-sok')).toBe(null); expect(el.querySelector('details.plan-reise').open).toBe(true);
  });
});
