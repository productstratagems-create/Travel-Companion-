// v1.218.847 — gangvei framfor sti og bilvei, og kartet rundt deg og neste sving. Rapportert med tre skjermbilder fra Mortensrud.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { dinPlass, gangZoom, GANG_ZOOM } from '../src/kartDreining.js';
import { punktFramover } from '../src/gangNavigasjon.js';
import { ZOOM } from '../src/ui/kartRamme.js';
import { fetchWalkRoute, velgGangrute, MAKS_OMVEI, GANGVEI_COSTING } from '../src/api/route.js';
import { saveWalkDist } from '../src/api/walkDist.js';
import { aktiverReisekort, settKnapperad, reisekortBunn } from '../src/ui/reisekort.js';

const LAT = 59.84, LON = 10.83, rett = m => [[LAT, LON], [LAT + m / 111195, LON]];
describe('valget mellom gangveiruta og den vanlige', () => {
  it('gangveien vinner, også når den er litt lengre', () => { const g = rett(655); expect(velgGangrute(g, rett(568))).toBe(g); });
  it('men ikke når den er en stor omvei (Lillehammer: 964 m mot 756)', () => { const v = rett(756); expect(velgGangrute(rett(964), v)).toBe(v); });
  it('grensen er MAKS_OMVEI', () => { const v = rett(1000), u = rett(1000 * MAKS_OMVEI - 2), o = rett(1000 * MAKS_OMVEI + 2); expect(velgGangrute(u, v)).toBe(u); expect(velgGangrute(o, v)).toBe(v); });
  it('mangler den ene, brukes den andre', () => { const r = rett(5); expect(velgGangrute(r, null)).toBe(r); expect(velgGangrute(null, r)).toBe(r); expect(velgGangrute(null, null)).toBeNull(); });

  const enc = pts => { let o = '', a = 0, b = 0; const f = v => { v = v < 0 ? ~(v << 1) : v << 1; let s = ''; while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); }; for (const [x, y] of pts) { const X = Math.round(x * 1e6), Y = Math.round(y * 1e6); o += f(X - a) + f(Y - b); a = X; b = Y; } return o; };
  const svar = m => ({ ok: true, json: async () => ({ trip: { legs: [{ shape: enc(rett(m)), maneuvers: [{ type: m }] }] } }) }), erGangvei = o => JSON.parse(o.body).costing_options.pedestrian.walkway_factor === GANGVEI_COSTING.walkway_factor;
  const hent = () => fetchWalkRoute({ lat: LAT, lon: LON }, { lat: LAT + .01, lon: LON });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it('svingene følger ruta som ble valgt', async () => {
    vi.stubGlobal('fetch', async (u, o) => svar(erGangvei(o) ? 655 : 568)); expect((await hent()).manøvrer[0].type).toBe(655);
    vi.stubGlobal('fetch', async (u, o) => svar(erGangvei(o) ? 964 : 756)); expect((await hent()).manøvrer[0].type).toBe(756);
  });
  it('svarer bare den ene, brukes den; svarer ingen, er det null', async () => {
    vi.stubGlobal('fetch', async (u, o) => { if (erGangvei(o)) throw new Error('nede'); return svar(568); }); expect((await hent()).manøvrer[0].type).toBe(568);
    vi.stubGlobal('fetch', async (u, o) => erGangvei(o) ? svar(655) : { ok: false }); expect((await hent()).manøvrer[0].type).toBe(655);
    vi.stubGlobal('fetch', async () => { throw new Error('nede'); }); expect(await hent()).toBeNull();
  });
  it('henger den vanlige, ventes det ikke på den', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', (u, o) => erGangvei(o) ? Promise.resolve(svar(655)) : new Promise(() => {}));
    let r; hent().then(x => { r = x; }); await vi.advanceTimersByTimeAsync(2000); expect(r).toBeUndefined(); await vi.advanceTimersByTimeAsync(1500); expect(r.manøvrer[0].type).toBe(655);
  });
  it('lengder målt langs den gamle ruta brukes ikke', () => { localStorage.clear(); saveWalkDist({ lat: LAT, lon: LON }, { lat: rett(700)[1][0], lon: LON }, rett(700), 700); const n = Object.keys(localStorage).join(); expect(n).toContain('walkDist3'); expect(n).not.toContain('walkDist2'); });
});

it('gang- og sykkelvei er billigst, så fortau, så resten', () => { expect(GANGVEI_COSTING.walkway_factor).toBeLessThan(GANGVEI_COSTING.sidewalk_factor); expect(GANGVEI_COSTING.sidewalk_factor).toBeLessThan(1); });

describe('plassen din', () => {
  it('ligger i den frie delen, over det som dekker kartet nedenfra', () => {
    expect(dinPlass({ bredde: 390, høyde: 800, topp: 100, bunn: 400 })).toEqual({ x: 195, y: 316 });
    expect(dinPlass({ bredde: 390, høyde: 700 })).toEqual({ x: 195, y: 504 });
    expect(dinPlass({ bredde: 390, høyde: 300, topp: 100, bunn: 260 }).y).toBe(100);
  });
});

describe('zoomen: deg og neste sving', () => {
  const mpp = z => 156543.034 * Math.cos(LAT * Math.PI / 180) / 2 ** z;
  /** Fasit regnet den andre veien: hvor mange px over deg havner et punkt `m` meter fram? Kamera 1,5 kart høyt, du i siktpunktet. */
  const pxOver = (m, z, høyde, skrå) => { const f = 1.5 * høyde, d = m / mpp(z), v = skrå * Math.PI / 180; return f * d * Math.cos(v) / (f + d * Math.sin(v)); };
  const o = { fri: 480, lat: LAT, høyde: 800 };
  it('bundet til kartets egne trinn', () => { expect(GANG_ZOOM.min).toBe(ZOOM.GANG); });
  it.each([[30, 0], [80, 0], [150, 0], [60, 55], [150, 55], [300, 55]])('svingen om %i m er i bildet ved %i grader, og ikke lenger ut enn nødvendig', (m, skrå) => {
    const z = gangZoom({ ...o, m, skrå }); expect(pxOver(m, z, 800, skrå)).toBeLessThan(480); if (z < GANG_ZOOM.maks) expect(pxOver(m, z + 0.5, 800, skrå)).toBeGreaterThan(480 * 0.75 - 1);
  });
  it('nærmere sving, nærmere kart; langt unna vises nærområdet', () => { expect(gangZoom({ ...o, m: 20 })).toBe(GANG_ZOOM.maks); expect(gangZoom({ ...o, m: 100 })).toBeLessThan(GANG_ZOOM.maks); expect(gangZoom({ ...o, m: 900 })).toBe(GANG_ZOOM.min); });
  it('på skrå får mer plass: aldri lenger ut enn ovenfra', () => { for (const m of [40, 90, 150, 250]) expect(gangZoom({ ...o, m, skrå: 55 })).toBeGreaterThanOrEqual(gangZoom({ ...o, m })); expect(gangZoom({ ...o, m: 250, skrå: 55 })).toBeGreaterThan(gangZoom({ ...o, m: 250 })); });
  it('går du mot svingen, skifter zoomen få ganger og bare innover', () => {
    let z = null; const spor = []; for (let m = 250; m >= 0; m--) { z = gangZoom({ ...o, m: m + (m % 2 ? 4 : -4), forrige: z }); if (spor.at(-1) !== z) spor.push(z); }
    expect(spor).toEqual([...spor].sort((a, b) => a - b)); expect(spor.length).toBeLessThanOrEqual(3); expect(spor.at(-1)).toBe(GANG_ZOOM.maks);
  });
  it('ny sving langt unna: kartet går ut igjen', () => { expect(gangZoom({ ...o, m: 300, forrige: GANG_ZOOM.maks })).toBe(GANG_ZOOM.min); });
  it('kjenner vi ikke svingen, står zoomen', () => { expect(gangZoom({ ...o, m: null, forrige: 17.5 })).toBe(17.5); expect(gangZoom({ ...o, m: undefined })).toBe(18); expect(gangZoom({ ...o, fri: 0, m: 5, forrige: 17 })).toBe(17); });
  it('hele trinn for kartet som bare har dem', () => { for (const m of [20, 60, 110, 170]) expect(gangZoom({ ...o, m, trinn: 1 }) % 1 === 0 || gangZoom({ ...o, m, trinn: 1 }) === GANG_ZOOM.maks).toBe(true); });
});

describe('punktet der svingen er', () => {
  const r = [[LAT, LON], [LAT + 100 / 111195, LON], [LAT + 100 / 111195, LON + .01]];
  it('langs ruta, rundt hjørnet, og aldri forbi slutten', () => {
    const a = punktFramover(r, { lat: LAT, lon: LON }, 100); expect(a.lat).toBeCloseTo(r[1][0], 6); expect(a.lon).toBeCloseTo(LON, 6);
    const b = punktFramover(r, { lat: LAT + 50 / 111195, lon: LON }, 150); expect(b.lat).toBeCloseTo(r[1][0], 6); expect((b.lon - LON) * 111195 * Math.cos(LAT * Math.PI / 180)).toBeCloseTo(100, 0);
    expect(punktFramover(r, { lat: LAT, lon: LON }, 99999)).toEqual({ lat: r[2][0], lon: r[2][1] });
    expect(punktFramover(null, { lat: LAT, lon: LON }, 5)).toBeNull(); expect(punktFramover(r, { lat: LAT, lon: LON }, null)).toBeNull();
  });
});

describe('bare knapperaden mens Gangruta er åpen', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="v-selected"><div class="screen-header"></div><div id="sel-map-wrap"><div id="sel-map"></div></div><div id="s-content"></div></div>'; aktiverReisekort(true, document, 'valgt'); });
  afterEach(() => aktiverReisekort(false, document, 'valgt'));
  const v = () => document.getElementById('v-selected'), h = () => v().style.getPropertyValue('--rk-h');
  it('formen på, høyden måles, ingenting lagres, og alt er tilbake', () => {
    const før = h(), lager = JSON.stringify(localStorage), bunn = reisekortBunn(); expect(bunn).toBeGreaterThan(100);
    Object.defineProperty(document.getElementById('rk-ark'), 'offsetHeight', { value: 70, configurable: true });
    settKnapperad(true); settKnapperad(true); expect(v().classList.contains('rk-rad')).toBe(true); expect(reisekortBunn()).toBe(70); expect(h()).toBe('70px'); expect(JSON.stringify(localStorage)).toBe(lager);
    settKnapperad(false); expect(v().classList.contains('rk-rad')).toBe(false); expect(h()).toBe(før); expect(reisekortBunn()).toBe(bunn);
  });
  it('forlates skjermen, følger ikke formen med', () => { settKnapperad(true); aktiverReisekort(false, document, 'valgt'); expect(v().classList.contains('rk-rad')).toBe(false); expect(() => settKnapperad(true)).not.toThrow(); });
});
