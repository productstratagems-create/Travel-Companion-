/** ✦ ved hvert bytte på reisen (v1.218.685). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
const { hent, logg } = vi.hoisted(() => ({ hent: vi.fn(), logg: vi.fn(() => true) }));
vi.mock('../src/api/opplevelserKilder.js', () => ({ hentOpplevelser: hent, hentBerikelse: vi.fn(() => Promise.resolve(null)) }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: logg }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import { reiselop } from '../src/ui/reiselop.js';
import L from 'leaflet';
import { _testSelKart, _oppBytteHtml, _opplevelserVedMålHtml } from '../src/views/selected.js';
import { state } from '../src/state.js';

const T0 = Date.UTC(2026, 10, 3, 21, 49, 0), iso = m => new Date(T0 + m * 60000).toISOString();
const klk = s => { const d = new Date(s); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const kall = (navn, m, id) => ({ quay: { stopPlace: { id: id || 'NSR:' + navn, name: navn } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
const etappe = (mode, kode, fra, til, m0, m1, extra = {}) => ({ mode, fromPlace: { name: fra.n, latitude: fra.la, longitude: fra.lo }, toPlace: { name: til.n, latitude: til.la, longitude: til.lo, quay: { stopPlace: { id: 'NSR:' + til.n } } },
  serviceJourney: { id: 'SJ' + kode, line: { publicCode: kode, presentation: { colour: 'e60000' } }, estimatedCalls: [kall(fra.n, m0), kall(til.n, m1)] },
  fromEstimatedCall: { expectedDepartureTime: iso(m0), aimedDepartureTime: iso(m0), quay: { publicCode: 'A' }, destinationDisplay: { frontText: til.n } },
  toEstimatedCall: { expectedArrivalTime: iso(m1), aimedArrivalTime: iso(m1), quay: { publicCode: 'B' } }, ...extra });
const H = { n: 'Hommelvik', la: 63.4, lo: 10.8 }, HELL = { n: 'Hell', la: 63.44, lo: 10.9 }, STJ = { n: 'Stjørdal', la: 63.47, lo: 11.0 }, M = { n: 'Mortensrud', la: 59.8, lo: 10.9 };
const ALLE = [etappe('bus', '70', H, HELL, 0, 20), etappe('rail', 'F6', HELL, STJ, 27, 40), etappe('metro', '3', STJ, M, 50, 90)];
const lag = (o = {}, legs = ALLE) => reiselop(legs, { fra: 'Hommelvik', til: 'Mortensrud', clk: klk, ekstraMin: 0, ...o });

describe('reiselop: etterBytte-krok', () => {
  it('uten opsjonen er HTML uendret; med den kommer kroken én gang per bytte, med stoppets data', () => {
    const k = vi.fn(() => '<i class="ekstra"></i>');
    expect(lag()).not.toContain('ekstra');
    const h = lag({ etterBytte: k }); expect(k).toHaveBeenCalledTimes(2); expect((h.match(/class="ekstra"/g) || []).length).toBe(2);
    expect(k.mock.calls[0][0]).toMatchObject({ k: 0, navn: 'Hell', lat: 63.44, lon: 10.9, id: 'NSR:Hell' }); expect(k.mock.calls[1][0]).toMatchObject({ k: 1, navn: 'Stjørdal' });
    expect(h.indexOf('Bytte på Hell')).toBeLessThan(h.indexOf('class="ekstra"'));
  });
  it('«bli sittende» er ikke et bytte: ingen krok', () => {
    const k = vi.fn(() => '<i class="ekstra"></i>');
    lag({ etterBytte: k }, [etappe('bus', '70', H, HELL, 0, 20, { interchangeTo: { staySeated: true } }), etappe('bus', '71', HELL, STJ, 20, 40)]);
    expect(k).not.toHaveBeenCalled();
  });
  it('kroken kan returnere tomt (ingen koordinat): ingenting legges til', () => { expect(lag({ etterBytte: () => '' })).toBe(lag()); });
});
describe('✦ ved bytte i selected.js', () => {
  const flush = () => new Promise(r => setTimeout(r, 20));
  beforeEach(() => { hent.mockReset(); document.body.innerHTML = '<div id="v-selected"><div id="s-content"></div></div>'; });
  const c = { quay: { id: 'QA' }, serviceJourney: { id: 'SJ70', estimatedCalls: [] }, _dir: { key: 'auto-tavle', from: 'Hommelvik', to: 'Mortensrud', toStopId: 'NSR:M', _toLat: 59.8, _toLon: 10.9 } };
  const mount = () => { const hell = { k: 0, navn: 'Hell', lat: 63.44, lon: 10.9, id: 'NSR:Hell' }, stj = { k: 1, navn: 'Stjørdal', lat: 63.47, lon: 11.0, id: 'NSR:Stj' };
    document.getElementById('s-content').innerHTML = '<div id="r1">' + _oppBytteHtml(c, hell) + '</div><div id="r2">' + _oppBytteHtml(c, stj) + '</div><div id="r3">' + _opplevelserVedMålHtml(c, c._dir) + '</div>'; };
  it('uten koordinat eller navn: ingen knapp', () => { expect(_oppBytteHtml(c, { navn: 'X', lat: NaN, lon: 1 })).toBe(''); expect(_oppBytteHtml(c, { navn: '', lat: 1, lon: 1 })).toBe(''); expect(_oppBytteHtml(c, null)).toBe(''); });
  it('trykk ved bytte henter for BYTTE-stoppet (ikke målet), panelet står under riktig rad, og bare ett panel er åpent', async () => {
    state.sel = c; hent.mockResolvedValue({ liste: [{ navn: 'Fossen', lat: 63.44, lon: 10.9, luft: 100, under: ['foss'], hoved: ['natur'], kat: [], kilder: [{ kilde: 'wikidata' }] }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
    mount(); expect(document.querySelectorAll('[data-opp-apne]').length).toBe(3);
    document.querySelector('#r2 [data-opp-apne]').click(); await flush(); mount();
    expect(hent).toHaveBeenCalledTimes(1); expect(hent.mock.calls[0][0]).toMatchObject({ navn: 'Stjørdal', lat: 63.47, lon: 11.0 });
    expect(document.querySelectorAll('.sv-opp-panel').length).toBe(1); expect(document.querySelector('#r2 .sv-opp-panel')).not.toBe(null); expect(document.querySelector('#r2').textContent).toContain('✦ ved Stjørdal'); expect(document.querySelector('#r2').textContent).toContain('Fossen');
    document.querySelector('#r3 [data-opp-apne]').click(); await flush(); mount();   // flytter til målet
    expect(document.querySelectorAll('.sv-opp-panel').length).toBe(1); expect(document.querySelector('#r3 .sv-opp-panel')).not.toBe(null); expect(hent).toHaveBeenCalledTimes(2); expect(hent.mock.calls[1][0]).toMatchObject({ navn: 'Mortensrud', lat: 59.8 });
    document.querySelector('#r3 [data-opp-apne]').click(); mount(); expect(document.querySelectorAll('.sv-opp-panel').length).toBe(0);
  });
  it('kartet rammes rundt BYTTE-stoppet (ikke sluttmålet) når ✦ ved bytte er åpen', async () => {
    state.sel = c; hent.mockResolvedValue({ liste: [{ navn: 'Fossen', lat: 63.471, lon: 11.001, luft: 100, under: ['foss'], hoved: ['natur'], kat: [], kilder: [{ kilde: 'wikidata' }] }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
    mount(); document.querySelector('#r2 [data-opp-apne]').click(); await flush(); mount();
    const el = document.createElement('div'); el.style.cssText = 'width:300px;height:300px'; document.body.append(el);
    const kart = L.map(el, { zoomControl: false }).setView([59.9, 10.7], 13), fit = vi.spyOn(kart, 'fitBounds'); _testSelKart(kart);
    expect(fit).toHaveBeenCalledTimes(1); const b = L.latLngBounds(fit.mock.calls[0][0]); expect(b.contains([63.47, 11.0])).toBe(true); expect(b.contains([59.8, 10.9])).toBe(false);
  });
  it('kilde: reiseplanen får kroken', () => { expect(readFileSync('src/views/selected.js', 'utf8')).toContain('etterBytte: b => _oppBytteHtml(c, b)'); });
});
