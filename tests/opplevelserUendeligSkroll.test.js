/** Uendelig skroll i opplevelser-underkortet (v1.218.688). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const { hent } = vi.hoisted(() => ({ hent: vi.fn() }));
vi.mock('../src/api/opplevelserKilder.js', async imp => ({ ...(await imp()), hentOpplevelser: hent, hentBerikelse: () => Promise.resolve(null) }));
import L from 'leaflet';
import { åpneOpplevelserUnderkort, listeHtml } from '../src/ui/opplevelserUnderkort.js';
import { leggTilSide, SIDE } from '../src/opplevelserVedMål.js';

const flush = () => new Promise(r => setTimeout(r, 20));
const STOPP = { id: 'NSR:H', navn: 'Hommelvik stasjon', lat: 63.4, lon: 10.8 };
const res = n => ({ liste: Array.from({ length: n }, (_, i) => ({ navn: 'Sted ' + (i + 1), lat: 63.4 + i * 0.0003, lon: 10.8, luft: 100 + i * 60, under: ['foss'], hoved: ['natur'], kat: [], kilder: [{ kilde: 'wikidata' }] })), status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
const kort = () => { document.body.innerHTML = '<section id="rk-ark"></section>'; const k = document.getElementById('rk-ark'); Object.defineProperty(k, 'clientHeight', { value: 600 }); return k; };
const rader = k => k.querySelectorAll('[data-ou-sted]');
const skroll = k => k.querySelector('.rk-under-innhold').dispatchEvent(new Event('scroll'));
beforeEach(() => { hent.mockReset(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('ren logikk', () => { it('leggTilSide stopper ved totalen', () => { expect(leggTilSide(5, 12)).toBe(10); expect(leggTilSide(10, 12)).toBe(12); expect(leggTilSide(12, 12)).toBe(12); expect(SIDE).toBe(5); }); });
describe('listeHtml', () => {
  it('12 resultater, 5 vist: vakt, ingen sluttlinje', () => { const h = listeHtml('X', res(12), 5); expect((h.match(/data-ou-sted/g) || []).length).toBe(5); expect(h).toContain('data-ou-vakt'); expect(h).not.toContain('ou-slutt'); });
  it('alt vist (>5): sluttlinje med lengste avstand, ingen vakt', () => { const h = listeHtml('X', res(12), 12); expect(h).not.toContain('data-ou-vakt'); expect(h).toContain('Det var alt vi fant, lengst ut ca.'); });
  it('≤5 resultater: verken vakt eller sluttlinje', () => { const h = listeHtml('X', res(4), 5); expect(h).not.toContain('data-ou-vakt'); expect(h).not.toContain('ou-slutt'); });
});
describe('skroll i underkortet', () => {
  it('5 → 10 → 12, nye rader legges til uten å bytte ut de gamle, så sluttlinje', async () => {
    hent.mockResolvedValue(res(12)); const k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush();
    expect(rader(k).length).toBe(5); const første = rader(k)[0].closest('li');
    skroll(k); expect(rader(k).length).toBe(10); expect(rader(k)[0].closest('li')).toBe(første);
    skroll(k); expect(rader(k).length).toBe(12); expect(k.querySelector('[data-ou-vakt]')).toBe(null); expect(k.querySelector('.ou-slutt').textContent).toBe('Det var alt vi fant, lengst ut ca. 750 m.');
    skroll(k); expect(rader(k).length).toBe(12);
    expect([...rader(k)].map(b => b.dataset.ouSted)).toEqual([...Array(12).keys()].map(String));
  });
  it('≤5 resultater: ingenting å laste, ingen sluttlinje', async () => { hent.mockResolvedValue(res(3)); const k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush(); skroll(k); expect(rader(k).length).toBe(3); expect(k.querySelector('.ou-slutt')).toBe(null); });
  it('IntersectionObserver: vakta i syne laster neste side, og en ny observer settes når flere gjenstår', async () => {
    const obs = []; vi.stubGlobal('IntersectionObserver', class { constructor(cb) { this.cb = cb; obs.push(this); } observe() {} disconnect() { this.av = true; } });
    hent.mockResolvedValue(res(12)); const k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush();
    expect(rader(k).length).toBe(5); obs[obs.length - 1].cb([{ isIntersecting: false }]); expect(rader(k).length).toBe(5);
    obs[obs.length - 1].cb([{ isIntersecting: true }]); expect(rader(k).length).toBe(10); expect(obs.length).toBe(2); expect(obs[0].av).toBe(true);
    obs[obs.length - 1].cb([{ isIntersecting: true }]); expect(rader(k).length).toBe(12); expect(obs[obs.length - 1].av).toBe(true);
  });
  it('lukking kobler observeren fra', async () => {
    const obs = []; vi.stubGlobal('IntersectionObserver', class { constructor() { obs.push(this); } observe() {} disconnect() { this.av = true; } });
    hent.mockResolvedValue(res(12)); const k = kort(); const u = åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush(); expect(obs[obs.length - 1].av).toBeUndefined(); u.lukk(); expect(obs[obs.length - 1].av).toBe(true);
  });
  it('kartikoner følger lista; innramming bare én gang', async () => {
    hent.mockResolvedValue(res(12)); const k = kort(), el = document.createElement('div'); el.style.cssText = 'width:300px;height:300px'; document.body.append(el);
    const kart = L.map(el, { zoomControl: false }).setView([63.4, 10.8], 13), fit = vi.spyOn(kart, 'fitBounds');
    åpneOpplevelserUnderkort({ kort: k, stopp: STOPP, kart: () => kart }); await flush();
    expect(document.querySelectorAll('.sv-opp-mark').length).toBe(5); skroll(k); expect(document.querySelectorAll('.sv-opp-mark').length).toBe(10); skroll(k); expect(document.querySelectorAll('.sv-opp-mark').length).toBe(12); expect(fit).toHaveBeenCalledTimes(1);
  });
  it('åpne et sted langt nede og gå tilbake: lista beholder lengden', async () => {
    hent.mockResolvedValue(res(12)); const k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush(); skroll(k);
    rader(k)[7].click(); await flush(); expect(k.querySelector('#uf-ark-tittel').textContent).toBe('Sted 8');
    k.querySelector('#uf-ark-lukk').click(); expect(rader(k).length).toBe(10);
  });
  it('«prøv igjen» nullstiller til første side', async () => {
    hent.mockRejectedValueOnce(new Error('x')); const k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush();
    hent.mockResolvedValue(res(12)); k.querySelector('[data-ou-igjen]').click(); await flush(); expect(rader(k).length).toBe(5); skroll(k); expect(rader(k).length).toBe(10);
  });
});
