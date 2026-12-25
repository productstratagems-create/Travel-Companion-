/** «Vis flere» i panelet «✦ ved <stopp>» på avgangsdetaljene (v1.218.689). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
const { hent } = vi.hoisted(() => ({ hent: vi.fn() }));
vi.mock('../src/api/opplevelserKilder.js', () => ({ hentOpplevelser: hent, hentBerikelse: vi.fn(() => Promise.resolve(null)) }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: vi.fn(() => true) }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import { _opplevelserVedMålHtml } from '../src/views/selected.js';
import { state } from '../src/state.js';

const flush = () => new Promise(r => setTimeout(r, 20));
const res = n => ({ liste: Array.from({ length: n }, (_, i) => ({ navn: 'Sted ' + (i + 1), lat: 59.8 + i * 0.0003, lon: 10.9, luft: 100 + i * 60, under: ['foss'], hoved: ['natur'], kat: [], kilder: [{ kilde: 'wikidata' }] })), status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } });
let n = 0;
const nyttKall = () => ({ quay: { id: 'Q' + ++n }, serviceJourney: { id: 'SJ-vf-' + n, estimatedCalls: [] }, _dir: { key: 'auto-tavle', from: 'A', to: 'Mortensrud', toStopId: 'NSR:M' + n, _toLat: 59.8, _toLon: 10.9 } });
const mount = c => { document.getElementById('s-content').innerHTML = _opplevelserVedMålHtml(c, c._dir); };
const rader = () => document.querySelectorAll('[data-opp-sted]').length;
beforeEach(() => { hent.mockReset(); document.body.innerHTML = '<div id="v-selected"><div id="s-content"></div></div>'; });

async function åpne(antall) { const c = nyttKall(); state.sel = c; hent.mockResolvedValue(res(antall)); mount(c); document.querySelector('[data-opp-apne]').click(); await flush(); mount(c); return c; }

describe('Vis flere', () => {
  it('12 resultater: 5 rader + «Vis 5 flere»; trykk gir 10, så «Vis 2 flere», så 12 og sluttlinje', async () => {
    const c = await åpne(12); expect(rader()).toBe(5); const b = document.querySelector('[data-opp-flere]'); expect(b.textContent).toBe('Vis 5 flere');
    b.click(); mount(c); expect(rader()).toBe(10); expect(document.querySelector('[data-opp-flere]').textContent).toBe('Vis 2 flere');
    document.querySelector('[data-opp-flere]').click(); mount(c); expect(rader()).toBe(12); expect(document.querySelector('[data-opp-flere]')).toBe(null);
    expect(document.querySelector('.ou-slutt').textContent).toBe('Det var alt vi fant, lengst ut ca. 750 m.'); expect(document.querySelector('[data-opp-utflukt]')).not.toBe(null);
  });
  it('≤5 resultater: ingen knapp og ingen sluttlinje', async () => { await åpne(4); expect(rader()).toBe(4); expect(document.querySelector('[data-opp-flere]')).toBe(null); expect(document.querySelector('.ou-slutt')).toBe(null); });
  it('ny åpning (lukk og åpne) starter på 5 igjen', async () => {
    const c = await åpne(12); document.querySelector('[data-opp-flere]').click(); mount(c); expect(rader()).toBe(10);
    document.querySelector('[data-opp-apne]').click(); mount(c); document.querySelector('[data-opp-apne]').click(); await flush(); mount(c); expect(rader()).toBe(5);
  });
  it('rad nummer 8 åpner Sted 8 (radindeksen er stabil)', async () => {
    const c = await åpne(12); document.querySelector('[data-opp-flere]').click(); mount(c);
    const knapp = document.querySelectorAll('[data-opp-sted]')[7]; expect(knapp.textContent).toContain('Sted 8');
    knapp.click(); await flush(); await flush(); expect(document.querySelector('#uf-ark-tittel').textContent).toBe('Sted 8');
  });
  it('kilde: klikkhåndtereren kjenner data-opp-flere og kartet følger «vist»', () => {
    const s = readFileSync('src/views/selected.js', 'utf8'); expect(s).toContain("[data-opp-utflukt],[data-opp-flere]'"); expect(s).toContain('.rader.slice(0, _opp.vist || OPP_MAKS)');
  });
});
