// Etter en avsluttet reise sendes brukeren til menyens punkt 1 (første synlige menyskjerm), ikke alltid til Rute/Auto-rute (v1.218.422).
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../src/ui/favs.js', () => ({ addFav: () => {} }));
vi.mock('../src/views/settings.js', () => ({ renderBoardProfileSwitcher: () => {} }));
vi.mock('../src/geo.js', () => ({ saveWeekendMode: () => {}, loadAutoMode: () => false, saveAutoMode: () => {}, startSkjermLagret: () => null }));
vi.mock('../src/ui/confirm.js', () => ({ confirmTap: () => {} }));
vi.mock('../src/views/selected.js', () => ({ stopSelRefresh: () => {} }));
vi.mock('../src/views/track.js', () => ({ copyJourneyId: () => {} }));
vi.mock('../src/views/spectate.js', () => ({ toggleSpectatePanel: () => {}, closeSpectatePanel: () => {} }));

const VIEWS = ['v-board', 'v-selected', 'v-walk', 'v-track', 'v-settings', 'v-prefs', 'v-prefs-test', 'v-saved', 'v-leisure', 'v-pakker', 'v-reise', 'v-auto'];
const { state } = await import('../src/state.js');
const { storage } = await import('../src/storage.js');
const nav = await import('../src/ui/nav.js');

let kall;
beforeEach(() => {
  document.body.innerHTML = VIEWS.map(v => `<div id="${v}" tabindex="-1"${v === 'v-track' ? '' : ' style="display:none"'}></div>`).join('') + '<div id="board-more-menu"></div><nav id="app-nav"></nav>';
  document.documentElement.className = '';
  state.view = 'track'; storage.set('t.fasteStoppAvvist', '1');
  kall = [];
  window._settAutoTavle = v => kall.push('tavle:' + v); window._settReisekort = v => kall.push('kort:' + v); window._erAutoTavle = () => false; window._erReisekort = () => false; window._erAutoKort = () => false;
  window._settRuteKort = v => kall.push('rute:' + v); window._erRuteKort = () => false; window._renderAuto = () => {};
});
const meny = l => storage.set('t.menyValg', JSON.stringify(l));

describe('etter en avsluttet reise', () => {
  it('REPRODUKSJON: menyens punkt 1 er målet (Reisekort først i menyen → Reisekort, ikke Auto-rute)', () => {
    meny(['v-reisekort', 'v-autokort']);
    expect(nav.etterReiseSkjerm()).toBe('v-reisekort');
    nav.etterReise();
    expect(state.view).toBe('auto');
    expect(kall).toContain('kort:true');
  });
  it('Auto-rute først → Auto-rute (kortform)', () => {
    meny(['v-autorute', 'v-reisekort']);
    expect(nav.etterReiseSkjerm()).toBe('v-autorute');
    nav.etterReise();
    expect(state.view).toBe('board');
    expect(kall).toContain('rute:true');
  });
  it('hopper over en menyskjerm som ikke er synlig ennå (onboarding ikke besvart)', () => {
    storage.remove('t.fasteStoppAvvist');
    meny(['v-autorute', 'v-reisekort']);
    expect(nav.etterReiseSkjerm()).toBe('v-reisekort');
  });
  it('de tre avslutningsveiene bruker den ene definisjonen', () => {
    const n = readFileSync('src/ui/nav.js', 'utf8'), t = readFileSync('src/views/track.js', 'utf8');
    expect(n).toMatch(/window\._clearJny && window\._clearJny\(\);\s*etterReise\(\);/);
    expect(t).toMatch(/window\._clearJny && window\._clearJny\(\);\s*etterReise\(\); return;/);
  });
});
