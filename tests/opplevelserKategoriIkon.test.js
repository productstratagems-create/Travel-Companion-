/** Kategori-ikon foran hver opplevelse (v1.218.693): samme ikon som kartmarkøren, i begge visninger. */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
const { hent } = vi.hoisted(() => ({ hent: vi.fn() }));
vi.mock('../src/api/opplevelserKilder.js', async imp => ({ ...(await imp()), hentOpplevelser: hent, hentBerikelse: () => Promise.resolve(null) }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: vi.fn(() => true) }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import { oppRadHtml } from '../src/ui/opplevelserRad.js';
import { ikonHtml, IKONER } from '../src/views/utflukt/ikoner.js';
import { ikonFor, opplevelserForPanel } from '../src/opplevelserVedMål.js';
import { åpneOpplevelserUnderkort } from '../src/ui/opplevelserUnderkort.js';
import { _opplevelserVedMålHtml } from '../src/views/selected.js';
import { state } from '../src/state.js';

const flush = () => new Promise(r => setTimeout(r, 20));
const O = (navn, extra, i) => ({ navn, lat: 63.4 + i * 0.0003, lon: 10.8, luft: 100 + i * 50, under: [], hoved: [], kat: [], kilder: [{ kilde: 'wikidata' }], ...extra });
const LISTE = [O('Homlastien', { rute: true }, 0), O('Stasjon Grill', { under: ['spisested'], smilefjes: { ord: 'glad', dato: '2025-03-12' }, kilder: [{ kilde: 'smilefjes' }] }, 1), O('Hommelvik kirke', { hoved: ['kultur'] }, 2), O('Hommelvik stasjonsfjære', { hoved: ['natur'] }, 3), O('Noe annet', {}, 4)];
const RES = { liste: LISTE, status: { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' } };
const FORVENTET = { Homlastien: 'sti', 'Stasjon Grill': 'kopp', 'Hommelvik kirke': 'bygning', 'Hommelvik stasjonsfjære': 'blad', 'Noe annet': 'pin' };
beforeEach(() => { hent.mockReset(); document.body.innerHTML = ''; });

describe('ikonHtml', () => {
  it('samme tegning som IKONER, aria-hidden, ukjent navn gir nøytralt ikon', () => {
    const h = ikonHtml('sti', 18); expect(h).toContain('uf-ikon--sti'); expect(h).toContain('width="18"'); expect(h).toContain('aria-hidden="true"'); expect(h).toContain('<path d="' + IKONER.sti[0][1].d + '"');
    expect(ikonHtml('finnes-ikke')).toContain('uf-ikon--nøytral');
  });
});
describe('oppRadHtml', () => {
  it('ikon først, så tekst, så ›; indeksen i valgt attributt; escaper navn', () => {
    const r = opplevelserForPanel(RES, Infinity).rader[0], d = document.createElement('div'); d.innerHTML = oppRadHtml({ ...r, navn: 'A<b>' }, 3, 'data-x');
    const b = d.querySelector('button'); expect(b.dataset.x).toBe('3'); expect(b.firstElementChild.className).toBe('sv-opp-ikon'); expect(b.firstElementChild.getAttribute('aria-hidden')).toBe('true'); expect(d.querySelector('b')).toBe(null); expect(b.textContent).toContain('A<b>');
  });
});
describe('kategori → ikon, og lik kartmarkøren', () => {
  it('rad.ikon = ikonFor, og ikonet i raden bærer samme navn', () => {
    for (const r of opplevelserForPanel(RES, Infinity).rader) { const o = LISTE.find(x => x.navn === r.navn); expect(r.ikon).toBe(ikonFor(o)); expect(r.ikon).toBe(FORVENTET[r.navn]); expect(oppRadHtml(r, 0, 'data-x')).toContain('uf-ikon--' + FORVENTET[r.navn]); }
  });
  it('underkortet: hver rad har sitt ikon', async () => {
    hent.mockResolvedValue(RES); document.body.innerHTML = '<section id="rk-ark"></section>'; const k = document.getElementById('rk-ark'); Object.defineProperty(k, 'clientHeight', { value: 600 });
    åpneOpplevelserUnderkort({ kort: k, stopp: { id: 'IKON1', navn: 'X', lat: 63.4, lon: 10.8 } }); await flush();
    for (const b of k.querySelectorAll('[data-ou-sted]')) { const navn = b.querySelector('strong').textContent; expect(b.querySelector('.sv-opp-ikon svg').getAttribute('class')).toContain('uf-ikon--' + FORVENTET[navn]); }
    expect(k.querySelectorAll('.sv-opp-ikon').length).toBe(5);
  });
  it('panelet på avgangsdetaljene: hver rad har sitt ikon', async () => {
    const c = { quay: { id: 'Q' }, serviceJourney: { id: 'SJ-ikon', estimatedCalls: [] }, _dir: { key: 'auto-tavle', from: 'A', to: 'Mortensrud', toStopId: 'NSR:IK', _toLat: 59.8, _toLon: 10.9 } };
    state.sel = c; hent.mockResolvedValue(RES); document.body.innerHTML = '<div id="v-selected"><div id="s-content"></div></div>'; const m = () => { document.getElementById('s-content').innerHTML = _opplevelserVedMålHtml(c, c._dir); };
    m(); document.querySelector('[data-opp-apne]').click(); await flush(); m();
    const rader = document.querySelectorAll('[data-opp-sted]'); expect(rader.length).toBe(5);
    for (const b of rader) expect(b.querySelector('.sv-opp-ikon svg').getAttribute('class')).toContain('uf-ikon--' + FORVENTET[b.querySelector('strong').textContent]);
  });
});
describe('ukjent kategori', () => { it('får kartnål, aldri stjerne, i rad og kart', () => { expect(ikonFor({})).toBe('pin'); expect(ikonFor({ hoved: ['aktivitet'] })).not.toBe('stjerne'); expect(oppRadHtml({ navn: 'X', ikon: ikonFor({}) }, 0, 'data-x')).not.toContain('uf-ikon--stjerne'); }); });
describe('CSS', () => { it('ikonet er en sirkel i aksentfarge, raden et rutenett', () => { const css = readFileSync('src/style/settings.css', 'utf8'); expect(css).toMatch(/\.sv-opp-ikon\{[^}]*border-radius:50%[^}]*color:var\(--accent\)/); expect(css).toContain('.sv-opp-lenke{display:grid;grid-template-columns:38px 1fr'); }); });
