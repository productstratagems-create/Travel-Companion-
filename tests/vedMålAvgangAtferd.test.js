/** Ved målet i avgangsdetaljene: atferd (v1.218.716). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
const { hentSt, vær, grupper } = vi.hoisted(() => ({ hentSt: vi.fn(() => new Promise(() => {})), vær: vi.fn(() => new Promise(() => {})), grupper: { v: ['mat'] } }));
vi.mock('../src/api/stederVedStopp.js', async imp => ({ ...(await imp()), hentStederVedStopp: hentSt, stederCache: vi.fn(() => null) }));
vi.mock('../src/api/weather.js', async imp => ({ ...(await imp()), fetchWeather: vær }));
vi.mock('../src/stedsgrupper.js', async imp => ({ ...(await imp()), gjeldendeGrupper: () => grupper.v }));
import { _vedMålSeksjonHtml } from '../src/views/selected.js';
const sp = (id, name, lat) => ({ quay: { id: 'Q' + id, stopPlace: { id, name, latitude: lat, longitude: 10.7 } }, aimedArrivalTime: new Date(Date.now() + 600000).toISOString() });
const c = { quay: { id: 'QA' }, serviceJourney: { id: 'SJ1', estimatedCalls: [sp('NSR:A', 'Hommelvik', 63.4), sp('NSR:B', 'Hell', 63.44)] } };
const dir = { key: 'auto-tavle', from: 'Hommelvik', stopId: 'NSR:A', to: 'Hell', toStopId: 'NSR:B' };
beforeEach(() => { hentSt.mockClear(); vær.mockClear(); grupper.v = ['mat']; });
describe('_vedMålSeksjonHtml', () => {
  it('med valgte grupper: «Ved <mål>» + henter ÉN gang (ikke per tegning) og vær ved målet', () => {
    const h = _vedMålSeksjonHtml(c, dir, null);
    expect(h).toContain('Ved Hell'); expect(h).toContain('henter steder'); _vedMålSeksjonHtml(c, dir, null);
    expect(hentSt).toHaveBeenCalledTimes(1); expect(vær).toHaveBeenCalledTimes(1);
    expect(hentSt.mock.calls[0][0]).toMatchObject({ id: expect.any(String), lat: 63.44 });
  });
  it('uten valgte grupper: ingen henting og ingen «Ved målet» (som før: bare ✦)', () => {
    grupper.v = []; const h = _vedMålSeksjonHtml(c, dir, null);
    expect(h).not.toContain('Ved Hell'); expect(h).toContain('ved Hell'); expect(hentSt).not.toHaveBeenCalled(); expect(vær).not.toHaveBeenCalled();
  });
});
