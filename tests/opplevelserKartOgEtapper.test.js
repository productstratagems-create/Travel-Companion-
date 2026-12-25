/** Opplevelser på reiser med etapper + ikon per opplevelse på kartet (v1.218.684). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
const { hent, berik, logg } = vi.hoisted(() => ({ hent: vi.fn(), berik: vi.fn(() => Promise.resolve(null)), logg: vi.fn(() => true) }));
vi.mock('../src/api/opplevelserKilder.js', () => ({ hentOpplevelser: hent, hentBerikelse: berik }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: logg }));
import { målStopp, ikonFor, oppKartPunkter, opplevelserForPanel } from '../src/opplevelserVedMål.js';
import L from 'leaflet';
import { _opplevelserVedMålHtml, _testSelKart, _testOppLag, stopSelRefresh } from '../src/views/selected.js';
import { state } from '../src/state.js';

const sp = (id, name, lat) => ({ quay: { id: 'Q' + id, stopPlace: { id, name, latitude: lat, longitude: 10.7 } }, aimedArrivalTime: new Date(Date.now() + 600000).toISOString() });
const flush = () => new Promise(r => setTimeout(r, 20));
beforeEach(() => { hent.mockReset(); document.body.innerHTML = '<div id="v-selected"><div id="s-content"></div></div>'; });

describe('målStopp: reise med etapper', () => {
  const første = [{ id: 'A', name: 'Hommelvik', lat: 63.4, lon: 10.8 }, { id: 'B', name: 'Hell', lat: 63.44, lon: 10.9 }];
  it('REPRO: målet ligger ikke i første etapps stopp → null (som før) uten reisens koordinater; med dem er sluttmålet målet', () => {
    expect(målStopp(første, { toStopId: 'NSR:M', toName: 'Mortensrud' })).toBe(null);
    expect(målStopp(første, { toStopId: 'NSR:M', toName: 'Mortensrud', toLat: 59.8, toLon: 10.9 })).toEqual({ id: 'NSR:M', navn: 'Mortensrud', lat: 59.8, lon: 10.9 });
    expect(målStopp(første, { toName: 'Mortensrud', toLat: 59.8, toLon: 10.9 })).toMatchObject({ navn: 'Mortensrud', id: '59.8000,10.9000' });
  });
  it('treff i listen vinner; uten navn/id og uten koordinat som før; ugyldige koordinater gir null', () => {
    expect(målStopp(første, { toStopId: 'B', toName: 'Hell', toLat: 59.8, toLon: 10.9 })).toMatchObject({ navn: 'Hell' });
    expect(målStopp(første, {})).toMatchObject({ navn: 'Hell' });
    expect(målStopp(første, { toName: 'Mortensrud', toLat: NaN, toLon: 10 })).toBe(null);
    expect(målStopp([], { toName: 'M', toLat: 59.8, toLon: 10.9 })).toMatchObject({ navn: 'M' });
  });
  it('knappen «✦ ved Mortensrud» vises for en kombi-reise (første etapps kall, mål fra siste etappe)', () => {
    const c = { quay: { id: 'QA' }, serviceJourney: { id: 'SJ70', estimatedCalls: [sp('NSR:A', 'Hommelvik', 63.4), sp('NSR:B', 'Hell', 63.44)] } };
    const h = _opplevelserVedMålHtml(c, { key: 'auto-tavle', from: 'Hommelvik', stopId: 'NSR:A', to: 'Mortensrud', toStopId: 'NSR:M', _toLat: 59.8, _toLon: 10.9 });
    expect(h).toContain('✦ ved Mortensrud');
    expect(_opplevelserVedMålHtml(c, { key: 'auto-tavle', from: 'Hommelvik', stopId: 'NSR:A', to: 'Mortensrud', toStopId: 'NSR:M' })).toBe('');
  });
});
describe('ikon per type', () => {
  it('rute → sti; spisested → kopp; kultur/severdighet → bygning; natur/friluft/bading/park → blad; ellers stjerne', () => {
    expect(ikonFor({ rute: { type: 'Fotrute' }, hoved: ['natur'] })).toBe('sti'); expect(ikonFor({ under: ['spisested'], hoved: [] })).toBe('kopp'); expect(ikonFor({ hoved: ['mat'] })).toBe('kopp');
    expect(ikonFor({ hoved: ['kultur'] })).toBe('bygning'); expect(ikonFor({ hoved: ['severdighet'] })).toBe('bygning');
    for (const k of ['natur', 'friluftsliv', 'bading']) expect(ikonFor({ hoved: [k] })).toBe('blad'); expect(ikonFor({ hoved: [], under: ['park'] })).toBe('blad');
    expect(ikonFor({ hoved: ['aktivitet'] })).toBe('stjerne'); expect(ikonFor(null)).toBe('stjerne');
  });
  it('kartpunkter: bare rader med koordinat, med radindeks, ikon og ring', () => {
    const p = opplevelserForPanel({ liste: [{ navn: 'A', lat: 1, lon: 2, luft: 5, under: ['spisested'], hoved: [], kat: [], kilder: [], smilefjes: { ord: 'glad', dato: '2025-03-12' } }, { navn: 'B', luft: 9, under: [], hoved: ['natur'], kat: [], kilder: [] }], status: {} });
    expect(oppKartPunkter(p.rader)).toEqual([{ i: 0, lat: 1, lon: 2, ikon: 'kopp', navn: 'A', ring: '#2e9e4f' }]);
    expect(oppKartPunkter(null)).toEqual([]);
  });
});
describe('kilde: kartlaget', () => {
  it('selected.js tegner ikon-laget, fjerner det med kartet og åpner underkortet fra ikonet', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain('_tegnOppKart();   // opplevelsene ved målet på kartet'); expect(s).toContain('onKlikk: _åpneOppSted'); expect(s).toContain('_oppT = nyIkonTilstand();   // opplevelsesikonene følger kartet ned');
    expect(s).toContain('toLat: dir && dir._toLat');
  });
});

describe('ikon-laget på kartet', () => {
  const lag = () => { const el = document.createElement('div'); el.style.cssText = 'width:300px;height:300px'; document.body.append(el); return L.map(el, { zoomControl: false }).setView([59.9, 10.7], 13); };
  const åpne = async (sj) => {
    state.sel = { quay: { id: 'QA' }, serviceJourney: { id: sj, estimatedCalls: [sp('NSR:A', 'A', 59.8), sp('NSR:C', 'Kolsås', 59.91)] }, _dir: { key: 'auto-tavle', from: 'A', stopId: 'NSR:A' } };
    hent.mockResolvedValue({ liste: [{ navn: 'Parken', lat: 59.9, lon: 10.7, luft: 120, under: ['park'], hoved: ['natur'], kat: [], kilder: [{ kilde: 'wikidata' }] }, { navn: 'Kafeen', lat: 59.91, lon: 10.71, luft: 300, under: ['spisested'], hoved: [], kat: [], kilder: [{ kilde: 'smilefjes' }], smilefjes: { ord: 'sur', dato: '2025-03-12' } }, { navn: 'Uten koordinat', luft: 400, under: [], hoved: ['natur'], kat: [], kilder: [] }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
    const mount = () => { document.getElementById('s-content').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); mount();
  };
  it('ett ikon per sted MED koordinat, riktig type og ring; trykk åpner arket; avgangsbytte fjerner dem', async () => {
    await åpne('SJ20'); const kart = lag(); const fit = vi.spyOn(kart, 'fitBounds'); _testSelKart(kart); expect(fit).toHaveBeenCalledTimes(1);
    const ikoner = [...document.querySelectorAll('.sv-opp-mark')]; expect(ikoner.length).toBe(2);
    expect(document.querySelector('.sv-opp-mark svg.uf-ikon--blad')).not.toBe(null); expect(document.querySelector('.sv-opp-mark svg.uf-ikon--kopp')).not.toBe(null);
    expect(ikoner.find(e => e.querySelector('.uf-ikon--kopp')).querySelector('span').getAttribute('style')).toContain('#d23a2e');
    ikoner[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); await flush(); await flush();
    expect(document.getElementById('uf-ark')).not.toBe(null);
    expect(document.querySelectorAll('.sv-opp-mark.valgt').length).toBe(1);
    stopSelRefresh();
  });
  it('lukkes ✦-listen (ingen åpen liste/svar), tegnes ingenting', async () => {
    await åpne('SJ21'); const kart = lag(); _testSelKart(kart); expect(_testOppLag()).not.toBe(null);
    document.querySelector('[data-opp-apne]').click(); _testSelKart(kart);   // lukk
    expect(document.querySelectorAll('.sv-opp-mark').length).toBe(0); expect(_testOppLag()).toBe(null);
  });
});
