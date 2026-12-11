// Alle veier inn i Rute ender i Auto-rute når den står i menyen (v1.218.409). Unntak: ditt eget trykk på «Rute».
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
const { show, navTo } = await import('../src/ui/nav.js');

let kall;
beforeEach(() => {
  document.body.innerHTML = VIEWS.map(v => `<div id="${v}" tabindex="-1"${v === 'v-board' ? '' : ' style="display:none"'}></div>`).join('') + '<div id="board-more-menu"></div><nav id="app-nav"></nav>';
  document.documentElement.className = '';
  state.view = 'auto'; storage.set('t.fasteStoppAvvist', '1');
  let kort = false; kall = [];
  window._settRuteKort = v => { kall.push(v); kort = !!v; }; window._erRuteKort = () => kort;
});
const meny = l => storage.set('t.menyValg', JSON.stringify(l));

describe('show(v-board) i Auto-rute', () => {
  it('REPRODUKSJON: en programmatisk vei inn i Rute (innstillinger «bruk», favoritt, avsluttet reise …) slår på kortformen når Auto-rute står i menyen', () => {
    meny(['v-autorute', 'v-reisekort']);
    show('v-board');
    expect(kall).toEqual([true]);
    expect(state.view).toBe('board');
  });
  it('flagget kan være gammelt (et annet kort tok over): reglen kaller alltid, og settRuteKort er idempotent', () => {
    meny(['v-autorute']); show('v-board'); kall.length = 0; state.view = 'auto';
    show('v-board'); expect(kall).toEqual([true]);
  });
  it('uten Auto-rute i menyen er alt som før', () => {
    meny(['v-board', 'v-reisekort']); show('v-board'); expect(kall).toEqual([]);
  });
  it('andre skjermer røres ikke', () => {
    meny(['v-autorute']); show('v-auto'); show('v-saved'); expect(kall).toEqual([]);
  });
});

describe('ditt eget valg i menylinjen', () => {
  it('trykk på «Rute» når begge står i menyen gir vanlig Rute (kortform AV), ikke Auto-rute', () => {
    meny(['v-autorute', 'v-board']);
    navTo('v-board');
    expect(kall).toEqual([false]);                         // settRuteKort(false), og ingen overstyring til true etterpå
    expect(state.view).toBe('board');
  });
  it('trykk på «Auto-rute» gir Auto-rute, og begge veier kan gjentas', () => {
    meny(['v-autorute', 'v-board']);
    navTo('v-autorute'); expect(kall.length).toBeGreaterThan(0); expect(kall.every(v => v === true)).toBe(true);   // eget valg + regelen, begge idempotente
    state.view = 'auto'; kall.length = 0;
    navTo('v-board'); expect(kall).toEqual([false]);
  });
  it('kilde: regelen sitter i show(), og navTo markerer valget rundt show-kallet', () => {
    const n = readFileSync('src/ui/nav.js', 'utf8');
    expect(n).toMatch(/if \(id === 'v-board' && !_ruteValgt && iMeny\('v-autorute'\) && window\._settRuteKort/);
    expect(n).toMatch(/_ruteValgt = valgtPlain; _eksplisittRute = eksplisitt; try \{ show\(id\); \} finally \{ _ruteValgt = false; _eksplisittRute = false; \}/);   // v1.218.427: + eget menytrykk
  });
});
