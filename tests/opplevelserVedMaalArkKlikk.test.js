/** Trykk på en opplevelsesrad åpner arket med kun den opplevelsen; lukking lar panelet stå (v1.218.681). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
const { hent, berik, logg } = vi.hoisted(() => ({ hent: vi.fn(), berik: vi.fn(() => Promise.resolve(null)), logg: vi.fn(() => true) }));
vi.mock('../src/api/opplevelserKilder.js', () => ({ hentOpplevelser: hent, hentBerikelse: berik }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: logg }));
import { _opplevelserVedMålHtml, stopSelRefresh } from '../src/views/selected.js';
import { state } from '../src/state.js';

const sp = (id, name, lat) => ({ quay: { id: 'Q' + id, stopPlace: { id, name, latitude: lat, longitude: 10.7 } }, aimedArrivalTime: new Date(Date.now() + 600000).toISOString() });
const flush = () => new Promise(r => setTimeout(r, 20));
beforeEach(() => { hent.mockReset(); berik.mockClear(); logg.mockClear(); document.body.innerHTML = '<div id="v-selected"><div id="s-content"></div></div>'; });

describe('opplevelsesrad → ark', () => {
  it('trykk åpner #uf-ark med akkurat den raden; Esc lukker; panelet står; logger', async () => {
    state.sel = { quay: { id: 'QA' }, serviceJourney: { id: 'SJ9', estimatedCalls: [sp('NSR:A', 'A', 59.8), sp('NSR:C', 'Kolsås', 59.91)] }, _dir: { key: 'auto-tavle', from: 'A', stopId: 'NSR:A' } };
    hent.mockResolvedValue({ liste: [{ navn: 'Parken', lat: 59.9, lon: 10.7, luft: 120, under: ['park'], kat: [], kilder: [{ kilde: 'wikidata' }], wikiTittel: 'Parken' }, { navn: 'Kafeen', lat: 59.9, lon: 10.7, luft: 600, under: ['spisested'], kat: [], kilder: [{ kilde: 'miljodir' }] }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
    const mount = () => { document.getElementById('s-content').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); mount();
    const rader = document.querySelectorAll('[data-opp-sted]'); expect(rader.length).toBe(2);
    rader[1].click(); await vi.waitFor(() => expect(document.getElementById('uf-ark')).not.toBe(null));   // ventet fast 20 ms; holdt ikke på en travel maskin
    const ark = document.getElementById('uf-ark'); expect(ark).not.toBe(null);
    expect(ark.querySelector('#uf-ark-tittel').textContent).toBe('Kafeen'); expect(ark.textContent).not.toContain('Parken');
    expect(berik).toHaveBeenCalledTimes(1); expect(berik.mock.calls[0][0]).toMatchObject({ navn: 'Kafeen' });
    expect(logg).toHaveBeenCalledWith('kart', { handling: 'opplevelser-sted' });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById('uf-ark')).toBe(null); expect(document.querySelector('.sv-opp-panel')).not.toBe(null);
  });
  it('i kortformen åpner arket som underkort INNE i #rk-ark; byttes avgangen (stopSelRefresh), lukkes det', async () => {
    document.body.innerHTML = '<div id="v-selected" class="reisekort"><section id="rk-ark"><div id="s-content"></div></section></div>';
    Object.defineProperty(document.getElementById('rk-ark'), 'clientHeight', { value: 600 });
    state.sel = { quay: { id: 'QA' }, serviceJourney: { id: 'SJ10', estimatedCalls: [sp('NSR:A', 'A', 59.8), sp('NSR:C', 'Kolsås', 59.91)] }, _dir: { key: 'auto-tavle', from: 'A', stopId: 'NSR:A' } };
    hent.mockResolvedValue({ liste: [{ navn: 'Parken', lat: 59.9, lon: 10.7, luft: 120, under: ['park'], kat: [], kilder: [{ kilde: 'wikidata' }] }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
    const mount = () => { document.getElementById('s-content').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); mount();
    document.querySelector('[data-opp-sted]').click(); await vi.waitFor(() => expect(document.querySelector('#rk-ark > .rk-under')).not.toBe(null));
    const under = document.querySelector('#rk-ark > .rk-under'); expect(under).not.toBe(null); expect(under.querySelector('#uf-ark-tittel').textContent).toBe('Parken');
    stopSelRefresh(); expect(document.querySelector('.rk-under')).toBe(null);
  });
  it('spisested: raden har smilefjes og tilsynsdato', async () => {
    state.sel = { quay: { id: 'QA' }, serviceJourney: { id: 'SJ11', estimatedCalls: [sp('NSR:A', 'A', 59.8), sp('NSR:C', 'Kolsås', 59.91)] }, _dir: { key: 'auto-tavle', from: 'A', stopId: 'NSR:A' } };
    hent.mockResolvedValue({ liste: [{ navn: 'Sit Kafe Øya', lat: 59.9, lon: 10.7, luft: 600, under: ['spisested'], kat: [], kilder: [{ kilde: 'smilefjes' }], smilefjes: { ord: 'glad', dato: '2025-03-12' } }], status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
    const mount = () => { document.getElementById('s-content').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); mount();
    const rad = document.querySelector('[data-opp-sted]'); expect(rad.querySelector('svg.smil')).not.toBe(null); expect(rad.textContent).toContain('tilsyn 12.03.2025');
  });
});
