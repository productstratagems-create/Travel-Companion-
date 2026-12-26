/** Knappen «✦ ved <mål>» på avgangsdetaljene: lat henting, ærlige tilstander, trykk åpner/lukker (v1.218.678). */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const hent = vi.hoisted(() => vi.fn());
const logg = vi.hoisted(() => vi.fn(() => true));
vi.mock('../src/api/opplevelserKilder.js', () => ({ hentOpplevelser: hent }));
vi.mock('../src/api/eventLog.js', async imp => ({ ...(await imp()), logEvent: logg }));
import { _opplevelserVedMålHtml } from '../src/views/selected.js';
import { state } from '../src/state.js';

const sp = (id, name, lat) => ({ quay: { id: 'Q' + id, stopPlace: { id, name, latitude: lat, longitude: 10.7 } }, aimedArrivalTime: new Date(Date.now() + 600000).toISOString() });
const call = () => ({ quay: { id: 'QA' }, serviceJourney: { id: 'SJ1', estimatedCalls: [sp('NSR:A', 'Mortensrud', 59.8), sp('NSR:B', 'Bro', 59.85), sp('NSR:C', 'Kolsås', 59.91)] }, _fra: { name: 'Mortensrud', id: 'NSR:A' } });
const kilder = { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' };
const flush = () => new Promise(r => setTimeout(r, 0));
beforeEach(() => { hent.mockReset(); logg.mockClear(); document.body.innerHTML = '<div id="v-selected"></div><div id="s-content"></div>'; });

describe('_opplevelserVedMålHtml', () => {
  it('lukket: bare knappen med målnavnet, og INGEN henting ved tegning', () => {
    const h = _opplevelserVedMålHtml(call(), { from: 'Mortensrud', stopId: 'NSR:A' });
    expect(h).toContain('ved Kolsås'); expect(h).toContain('data-opp-apne'); expect(h).not.toContain('sv-opp-panel'); expect(hent).not.toHaveBeenCalled();
  });
  it('valgt «går av ved» styrer målet; uten stopp med koordinat: ingen knapp', () => {
    expect(_opplevelserVedMålHtml(call(), { from: 'Mortensrud', stopId: 'NSR:A', toStopId: 'NSR:B', to: 'Bro' })).toContain('ved Bro');
    expect(_opplevelserVedMålHtml({ quay: { id: 'QA' }, serviceJourney: { estimatedCalls: [] } }, { from: 'x' })).toBe('');
    expect(_opplevelserVedMålHtml(null, {})).toBe('');
  });
  it('trykk henter, viser rader; nytt trykk lukker; logger trykket (uten posisjon)', async () => {
    state.sel = { ...call(), _dir: { from: 'Mortensrud', stopId: 'NSR:A' } };
    hent.mockResolvedValue({ liste: [{ navn: 'Kolsåstoppen', luft: 400, under: ['turrute'], kat: [], hoved: ['natur'] }], status: kilder });
    const mount = () => { document.getElementById('v-selected').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); await flush(); mount();
    expect(hent).toHaveBeenCalledTimes(1); expect(hent.mock.calls[0][0]).toMatchObject({ id: 'NSR:C', lat: 59.91 });
    expect(document.body.textContent).toContain('Kolsåstoppen'); expect(document.body.textContent).toContain('ca. 400 m');
    expect(logg).toHaveBeenCalledWith('kart', { handling: 'opplevelser-ved-mål' });
    document.querySelector('[data-opp-apne]').click(); mount(); expect(document.querySelector('.sv-opp-panel')).toBe(null);
  });
  it('tomt og feil er to ulike setninger, og feil kan prøves igjen', async () => {
    state.sel = { ...call(), _dir: { from: 'Mortensrud', stopId: 'NSR:A' } };
    const mount = () => { document.getElementById('v-selected').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    hent.mockResolvedValue({ liste: [], status: kilder }); state.sel._dir = { ...state.sel._dir, to: 'Bro', toStopId: 'NSR:B' };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); await flush(); mount();
    expect(document.body.textContent).toContain('Fant ingen opplevelser i nærheten av Bro');
    document.querySelector('[data-opp-apne]').click(); mount();   // lukk
    hent.mockRejectedValue(new Error('nett')); state.sel._dir = { ...state.sel._dir, to: 'Kolsås', toStopId: 'NSR:C' };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); await flush(); await flush(); mount();
    expect(document.body.textContent).toContain('Kunne ikke hente opplevelser nå'); expect(document.querySelector('[data-opp-igjen]')).not.toBe(null);
  });
  it('én kilde som feilet: radene vises, og det sies at lista kan være ufullstendig', async () => {
    state.sel = { ...call(), _dir: { from: 'Mortensrud', stopId: 'NSR:A', to: 'Bro', toStopId: 'NSR:B' } };
    hent.mockResolvedValue({ liste: [{ navn: 'Parken', luft: 120, under: ['park'], kat: [], hoved: ['natur'] }], status: { ...kilder, wikidata: 'feil' } });
    const mount = () => { document.getElementById('v-selected').innerHTML = _opplevelserVedMålHtml(state.sel, state.sel._dir); };
    mount(); document.querySelector('[data-opp-apne]').click(); await flush(); await flush(); mount();
    expect(document.body.textContent).toContain('Parken'); expect(document.body.textContent).toContain('Ikke alle kilder svarte');
  });
  it('kilde: lat henting og én kobling mot Utflukt', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain("show('v-pakker')"); expect(s).toContain('+ _vedMålSeksjonHtml(c, dir, arrT)'); expect(s).toContain('oppHtml = _opplevelserVedMålHtml(c, dir)');   // v1.218.716: ✦ sitter i «Ved målet»-seksjonen
  });
});
