/** ✦ ved avgangsstedet i Reisekort/Auto-tavla: knapp i hodet + underkort med liste → sted → tilbake (v1.218.686). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
const { hent, berik, logg } = vi.hoisted(() => ({ hent: vi.fn(), berik: vi.fn(() => Promise.resolve(null)), logg: vi.fn(() => true) }));
vi.mock('../src/api/opplevelserKilder.js', async imp => ({ ...(await imp()), hentOpplevelser: hent, hentBerikelse: berik }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: logg }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import L from 'leaflet';
import { stopHeadHtml, settReisekort } from '../src/views/auto.js';
import { åpneOpplevelserUnderkort, listeHtml } from '../src/ui/opplevelserUnderkort.js';

const flush = () => new Promise(r => setTimeout(r, 20));
const STOPP = { id: 'NSR:H', navn: 'Hommelvik stasjon', lat: 63.4, lon: 10.8 };
const RES = { liste: [{ navn: 'Fossen', lat: 63.401, lon: 10.801, luft: 100, under: ['foss'], hoved: ['natur'], kat: [], kilder: [{ kilde: 'wikidata' }] }, { navn: 'Kafeen', lat: 63.402, lon: 10.802, luft: 300, under: ['spisested'], hoved: [], kat: [], kilder: [{ kilde: 'smilefjes' }], smilefjes: { ord: 'glad', dato: '2025-03-12' } }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } };
const kort = () => { document.body.innerHTML = '<section id="rk-ark"></section>'; const k = document.getElementById('rk-ark'); Object.defineProperty(k, 'clientHeight', { value: 600 }); return k; };
beforeEach(() => { hent.mockReset(); berik.mockClear(); logg.mockClear(); });

describe('✦ i stopphodet', () => {
  const s = { id: 'NSR:H', name: 'Hommelvik stasjon', lat: 63.4, lon: 10.8 };
  it('med opp og koordinater: knapp med aria-label og data, UTENFOR toggle-knappen', () => {
    const h = stopHeadHtml(s, 6, false, { opp: true });
    expect(h).toContain('class="auto-opp"'); expect(h).toContain('aria-label="Opplevelser ved Hommelvik stasjon"'); expect(h).toContain('data-opp-lat="63.4"');
    expect(h.indexOf('</button>')).toBeLessThan(h.indexOf('class="auto-opp"'));   // ikke knapp i knapp
    expect(stopHeadHtml(s, 0, false, { opp: true })).toContain('class="auto-opp"');
  });
  it('uten opp-flagg, eller uten koordinater: ingen knapp', () => {
    expect(stopHeadHtml(s, 6, false, {})).not.toContain('auto-opp'); expect(stopHeadHtml(s, 6, false)).not.toContain('auto-opp');
    expect(stopHeadHtml({ ...s, lat: undefined }, 6, false, { opp: true })).not.toContain('auto-opp');
  });
});
describe('underkort med liste → sted → tilbake', () => {
  it('uten koordinater eller kort: null, og ingenting hentes', () => {
    expect(åpneOpplevelserUnderkort({ kort: kort(), stopp: { navn: 'X', lat: NaN, lon: 1 } })).toBe(null); expect(åpneOpplevelserUnderkort({ kort: null, stopp: STOPP })).toBe(null); expect(hent).not.toHaveBeenCalled();
  });
  it('henter for stoppets koordinater, viser rader (smilefjes + dato), og stedet åpnes i SAMME underkort med tilbake til listen', async () => {
    hent.mockResolvedValue(RES); const k = kort(), onLukk = vi.fn();
    const u = åpneOpplevelserUnderkort({ kort: k, stopp: STOPP, onLukk }); expect(k.querySelectorAll('.rk-under').length).toBe(1); expect(k.textContent).toContain('Leter etter opplevelser');
    await flush(); expect(hent).toHaveBeenCalledTimes(1); expect(hent.mock.calls[0][0]).toMatchObject({ id: 'NSR:H', lat: 63.4, lon: 10.8 });
    expect(k.querySelector('.ou-tittel').textContent).toBe('Ved Hommelvik stasjon'); const rader = k.querySelectorAll('[data-ou-sted]'); expect(rader.length).toBe(2);
    expect(k.textContent).toContain('tilsyn 12.03.2025'); expect(k.querySelector('svg.smil')).not.toBe(null);
    rader[1].click(); await flush(); expect(k.querySelectorAll('.rk-under').length).toBe(1); expect(k.querySelector('#uf-ark-tittel').textContent).toBe('Kafeen'); expect(k.querySelector('.ou-tittel')).toBe(null);
    k.querySelector('#uf-ark-lukk').click(); expect(k.querySelectorAll('.rk-under').length).toBe(1); expect(k.querySelectorAll('[data-ou-sted]').length).toBe(2); expect(onLukk).not.toHaveBeenCalled();
    u.lukk(); expect(k.querySelector('.rk-under')).toBe(null); expect(onLukk).toHaveBeenCalledTimes(1);
  });
  it('tom, feil (med «prøv igjen») og delvis sies hver for seg; utflukt-knappen kaller tilbake', async () => {
    const ut = vi.fn(); hent.mockResolvedValue({ liste: [], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } }); let k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: STOPP }); await flush();
    expect(k.textContent).toContain('Fant ingen opplevelser i nærheten av Hommelvik stasjon');
    hent.mockRejectedValue(new Error('nett')); k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: { ...STOPP, id: 'B' } }); await flush(); expect(k.textContent).toContain('Kunne ikke hente opplevelser nå'); expect(k.querySelector('[data-ou-igjen]')).not.toBe(null);
    hent.mockResolvedValue({ ...RES, status: { ...RES.status, wikidata: 'feil' } }); k.querySelector('[data-ou-igjen]').click(); await flush(); expect(k.textContent).toContain('Ikke alle kilder svarte');
    k = kort(); åpneOpplevelserUnderkort({ kort: k, stopp: { ...STOPP, id: 'C' }, utflukt: ut }); await flush(); k.querySelector('[data-ou-utflukt]').click(); expect(ut).toHaveBeenCalledTimes(1);
  });
  it('ikoner på kartet: ett per sted med koordinat, fjernes når underkortet lukkes', async () => {
    hent.mockResolvedValue(RES); const k = kort(), el = document.createElement('div'); el.style.cssText = 'width:300px;height:300px'; document.body.append(el);
    const kart = L.map(el, { zoomControl: false }).setView([63.4, 10.8], 13), fit = vi.spyOn(kart, 'fitBounds');
    const u = åpneOpplevelserUnderkort({ kort: k, stopp: STOPP, kart: () => kart }); await flush();
    expect(document.querySelectorAll('.sv-opp-mark').length).toBe(2); expect(fit).toHaveBeenCalledTimes(1);
    k.querySelector('[data-ou-sted]').click(); await flush(); expect(document.querySelectorAll('.sv-opp-mark.valgt').length).toBe(1);
    u.lukk(); expect(document.querySelectorAll('.sv-opp-mark').length).toBe(0);
  });
  it('listeHtml: ren funksjon, escaper navn', () => { expect(listeHtml('A<b>', RES)).not.toContain('<b>'); expect(listeHtml('X', undefined)).toContain('Leter'); });
});
describe('delegert klikk i auto.js', () => {
  it('trykk på ✦ i hodet åpner underkortet for hodets stopp; nytt trykk lukker; logger', async () => {
    hent.mockResolvedValue(RES);
    document.body.innerHTML = '<div id="auto-where">' + stopHeadHtml({ id: 'NSR:H', name: 'Hommelvik stasjon', lat: 63.4, lon: 10.8 }, 6, false, { opp: true }) + '</div><section id="rk-ark"></section>';
    Object.defineProperty(document.getElementById('rk-ark'), 'clientHeight', { value: 600 });
    document.querySelector('.auto-opp').click(); await flush();
    expect(document.querySelectorAll('#rk-ark > .rk-under').length).toBe(1); expect(hent.mock.calls[0][0]).toMatchObject({ lat: 63.4, lon: 10.8, navn: 'Hommelvik stasjon' }); expect(logg).toHaveBeenCalledWith('kart', { handling: 'opplevelser-avgangssted' });
    expect(document.querySelector('#auto-stop-toggle')).not.toBe(null);
    document.querySelector('.auto-opp').click(); expect(document.querySelector('.rk-under')).toBe(null);
  });
});
describe('kortet slås av', () => {
  it('Reisekort av: underkortet lukkes', async () => {
    hent.mockResolvedValue(RES); document.body.innerHTML = stopHeadHtml({ id: 'NSR:H', name: 'H', lat: 63.4, lon: 10.8 }, 6, false, { opp: true }) + '<section id="rk-ark"></section>';
    Object.defineProperty(document.getElementById('rk-ark'), 'clientHeight', { value: 600 }); document.querySelector('.auto-opp').click(); await flush(); expect(document.querySelector('.rk-under')).not.toBe(null);
    settReisekort(false); expect(document.querySelector('.rk-under')).toBe(null);
  });
});
describe('kilde: auto.js', () => {
  it('delegert klikk, lukking ved stoppbytte og ved kortet av, og stopphodet ber om knappen', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toContain("e.target.closest('.auto-opp')"); expect(s).toContain('if (_oppU && _oppUStopp !== _oppUNøkkel(hodeStopp)) _lukkOppU();'); expect(s).toContain('if (!ny) _lukkOppU();'); expect(s).toContain('opp: _reisekort,');
  });
});
