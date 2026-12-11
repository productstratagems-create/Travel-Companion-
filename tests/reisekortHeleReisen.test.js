// Reisekort for hele reisen (v1.218.412): valgt avgang (v-selected) og underveis (v-track) bor i kortformen når du kom fra Reisekort.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../src/ui/favs.js', () => ({ addFav: () => {} }));
vi.mock('../src/views/settings.js', () => ({ renderBoardProfileSwitcher: () => {} }));
vi.mock('../src/geo.js', () => ({ saveWeekendMode: () => {}, startSkjermLagret: () => null }));
vi.mock('../src/ui/confirm.js', () => ({ confirmTap: () => {} }));
vi.mock('../src/views/selected.js', () => ({ stopSelRefresh: () => {} }));
vi.mock('../src/views/track.js', () => ({ copyJourneyId: () => {} }));
vi.mock('../src/views/spectate.js', () => ({ toggleSpectatePanel: () => {}, closeSpectatePanel: () => {} }));

const VIEWS = ['v-board', 'v-selected', 'v-walk', 'v-track', 'v-settings', 'v-prefs', 'v-saved', 'v-leisure', 'v-pakker', 'v-reise', 'v-auto'];
const { state } = await import('../src/state.js');
const { storage } = await import('../src/storage.js');
const { show } = await import('../src/ui/nav.js');
const rk = await import('../src/ui/reisekort.js');

beforeEach(() => {
  document.body.innerHTML = VIEWS.map(v => `<div id="${v}" tabindex="-1"${v === 'v-auto' ? '' : ' style="display:none"'}></div>`).join('') + '<div id="board-more-menu"></div><nav id="app-nav"></nav>'
    + '<div id="v-selected2"></div>';
  document.getElementById('v-selected').innerHTML = '<div class="screen-header"></div><div class="map-wrap" id="sel-map-wrap"><div id="sel-map"></div></div><div id="s-content"></div>';
  document.getElementById('v-track').innerHTML = '<div class="screen-header"></div><div class="map-wrap" id="t-map-wrap"><div id="t-map"></div></div><div id="t-cards"></div>';
  document.documentElement.className = '';
  state.view = 'auto'; storage.set('t.fasteStoppAvvist', '1');
  rk.aktiverReisekort(false, document, 'valgt'); rk.aktiverReisekort(false, document, 'under');
  window._erReisekort = () => true; window._erAutoKort = () => false;
});

describe('Reisekort for hele reisen', () => {
  it('REPRODUKSJON: trykk på en avgang fra Reisekort åpner avgangsdetaljene i kortformen, ikke som egen skjerm', () => {
    show('v-selected');
    expect(document.getElementById('v-selected').classList.contains('reisekort')).toBe(true);
    expect(document.querySelector('#v-selected > #sel-map-wrap')).not.toBeNull();   // kartet bak
    expect(document.querySelector('#rk-ark #s-content')).not.toBeNull();            // innholdet i kortet
  });
  it('underveis (v-track) fra Reisekort ligger også i kortet', () => {
    show('v-track');
    expect(document.getElementById('v-track').classList.contains('reisekort')).toBe(true);
    expect(document.querySelector('#rk-ark #t-cards')).not.toBeNull();
  });
  it('valgt avgang → underveis beholder kortformen (flyten forlates ikke)', () => {
    show('v-selected'); show('v-track');
    expect(document.getElementById('v-track').classList.contains('reisekort')).toBe(true);
    expect(document.getElementById('v-selected').classList.contains('reisekort')).toBe(false);
  });
  it('fra Rute / andre skjermer er avgangsdetaljene som før', () => {
    state.view = 'board'; show('v-selected');
    expect(document.getElementById('v-selected').classList.contains('reisekort')).toBe(false);
  });
  it('forlater du flyten (tilbake til Reisekort eller annen skjerm), slås kortet av og DOM gjenopprettes', () => {
    show('v-selected'); show('v-settings');
    expect(document.getElementById('v-selected').classList.contains('reisekort')).toBe(false);
    expect(document.querySelector('#v-selected > #s-content')).not.toBeNull();
    expect(rk.reisekortAktivt()).toBe(false);
  });
  it('kildeformen: oppsett, kart-kroker og flyt-regel', () => {
    const r = readFileSync('src/ui/reisekort.js', 'utf8'), n = readFileSync('src/ui/nav.js', 'utf8');
    expect(r).toMatch(/valgt: \{ viewId: 'v-selected'/);
    expect(r).toMatch(/under: \{ viewId: 'v-track'/);
    expect(r).toMatch(/_invalidateSelMap/); expect(r).toMatch(/_invalidateTrackMap/);
    expect(n).toMatch(/_kortFlyt/);
  });
});

describe('knapperaden i kortformen', () => {
  it('selected.js legger #s-ctas i kortets innhold når kortformen er på (ikke utenfor kortet)', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toMatch(/const _vert = \(_vs\.classList\.contains\('reisekort'\) && document\.getElementById\('rk-innhold'\)\) \|\| _vs;/);
    expect(s).toMatch(/_vert\.appendChild\(ctaDiv\)/);
  });
});

describe('kartet rammes over kortet', () => {
  it('ramme() uten eget bunn-mål rommer punktene over kortet når kartet ligger i kortformen', async () => {
    const { ramme } = await import('../src/ui/kartRamme.js');
    show('v-selected');
    const kall = []; const el = document.getElementById('sel-map');
    const map = { getContainer: () => el, fitBounds: (p, o) => kall.push(o), setView() {} };
    Object.defineProperty(el, 'clientHeight', { value: 800 });
    ramme(map, [[1, 1], [2, 2]], 16);
    expect(kall[0].paddingBottomRight[1]).toBeGreaterThan(kall[0].paddingBottomRight[0]);   // bunnmarg > sidemarg: kortet er med
  });
  it('utenfor kortformen er rammen som før', async () => {
    const { ramme } = await import('../src/ui/kartRamme.js');
    const el = document.getElementById('sel-map'); state.view = 'board';
    const kall = []; ramme({ getContainer: () => el, fitBounds: (p, o) => kall.push(o) }, [[1, 1], [2, 2]], 16);
    expect(kall[0].padding).toBeTruthy();
  });
});
