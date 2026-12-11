// Reise i navigasjonen: show/navTo/historikk, og at de eksisterende visningene (Rute, Auto-reise, Underveis) fungerer som før ved siden av.
import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.mock('../../src/ui/favs.js', () => ({ addFav: () => {} }));
vi.mock('../../src/views/settings.js', () => ({ renderBoardProfileSwitcher: () => {} }));
vi.mock('../../src/geo.js', () => ({ saveWeekendMode: () => {}, startSkjermLagret: () => null }));
vi.mock('../../src/ui/confirm.js', () => ({ confirmTap: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ stopSelRefresh: () => {} }));
vi.mock('../../src/views/track.js', () => ({ copyJourneyId: () => {} }));
vi.mock('../../src/views/spectate.js', () => ({ toggleSpectatePanel: () => {}, closeSpectatePanel: () => {} }));

const VIEWS = ['v-board', 'v-selected', 'v-walk', 'v-track', 'v-settings', 'v-prefs', 'v-saved', 'v-leisure', 'v-pakker', 'v-reise', 'v-auto'];
const { state } = await import('../../src/state.js');
const nav = await import('../../src/ui/nav.js');
const { storage } = await import('../../src/storage.js');
import { beforeEach as _svart } from 'vitest'; import { storage as _lager } from '../../src/storage.js'; _svart(() => _lager.set('t.fasteStoppAvvist', '1'));   // onboardingen er besvart (Rute vises først da, v1.218.373)

const syn = id => document.getElementById(id).style.display !== 'none';
beforeEach(() => {
  document.body.innerHTML = VIEWS.map(v => `<div id="${v}" tabindex="-1"${v === 'v-board' ? '' : ' style="display:none"'}></div>`).join('') + '<nav id="app-nav"></nav>';
  document.documentElement.className = ''; state.view = 'board'; storage.remove('t.reiseIMeny'); storage.remove('t.menyValg'); storage.set('t.autoTavleIMeny', 'på'); delete window._startReise; delete window._renderBoard;
});

describe('Reise i navigasjonen', () => {
  it('navTo(v-reise) viser bare Reise, setter state.view = reise og kaller Reises oppstartskrok (window._startReise)', () => {
    const start = vi.fn(); window._startReise = start; nav.navTo('v-reise'); expect(state.view).toBe('reise'); expect(syn('v-reise')).toBe(true); for (const v of VIEWS.filter(x => x !== 'v-reise')) expect(syn(v), v).toBe(false); expect(start).toHaveBeenCalledTimes(1);
  });
  it('uten montert Reise er innstegning en ufarlig no-op (ingen krasj)', () => { expect(() => nav.navTo('v-reise')).not.toThrow(); expect(syn('v-reise')).toBe(true); });
  it('Reise skjules når du går til en annen visning, og Rute, Auto-reise og Underveis kan åpnes som før', () => {
    nav.navTo('v-reise'); state.jny = { legs: [] }; for (const v of ['v-board', 'v-auto', 'v-track']) { nav.navTo(v === 'v-auto' ? 'v-auto' : v); expect(syn('v-reise'), 'etter ' + v).toBe(false); expect(syn(v === 'v-auto' ? 'v-auto' : v)).toBe(true); } state.jny = null;
  });
  it('v-reise er nåbar uten reise (som Utflukt) og aktiv i menyen når den er åpen', () => { expect(nav.navSynlig('v-reise')).toBe(false); nav.settMenySkjerm('v-pakker', false); nav.settReiseIMeny(true); expect(nav.navSynlig('v-reise')).toBe(true); state.view = 'reise'; expect(nav.navActive('reise')).toBe('v-reise'); });
  it('menyknappen «reise» vises/skjules med innstillingen og tegner menyen på nytt', () => {
    nav.oppdaterNav(); const knapp = () => document.querySelector('.app-nav-btn[data-view="v-reise"]'); expect(knapp().hidden).toBe(true); nav.settMenySkjerm('v-pakker', false); nav.settReiseIMeny(true); nav.oppdaterNav(); expect(knapp().hidden).toBe(false); expect(knapp().textContent.toLowerCase()).toContain('reise'); nav.settReiseIMeny(false); nav.oppdaterNav(); expect(knapp().hidden).toBe(true);
    for (const v of ['v-board', 'v-pakker']) expect(document.querySelector(`.app-nav-btn[data-view="${v}"]`).hidden).toBe(v === 'v-pakker' ? !nav.utfluktIMeny() : false);
  });
  it('historikk: å gå inn i Reise legger en oppføring {v:"v-reise"}; show til en annen visning legger en ny; den eksisterende historikkmekanismen brukes', () => {
    nav.initHistory(); const push = vi.spyOn(history, 'pushState'); nav.navTo('v-reise'); const a = push.mock.calls.at(-1); expect(a && a[0] && a[0].v).toBe('v-reise'); nav.navTo('v-saved'); expect(push.mock.calls.at(-1)[0].v).toBe('v-saved'); push.mockRestore();
  });
});

describe('bunnkortet følger skjermbyttet (Reisekort-komponenten)', () => {
  it('å gå til Reise slår kortet på; å gå videre slår det av og gir DOM tilbake', () => {
    document.getElementById('v-reise').innerHTML = '<section id="rs-kart"></section><div id="rs-hode"></div><div id="rs-valgtsted"></div><div id="rs-topp"></div><div id="rs-innhold-grp"></div>';
    nav.navTo('v-reise'); expect(document.getElementById('rk-ark')).toBeTruthy(); expect(document.querySelector('#rk-topp #rs-topp')).toBeTruthy(); expect(document.querySelector('#v-reise > #rs-hode')).toBeTruthy();
    nav.navTo('v-board'); expect(document.getElementById('rk-ark')).toBeNull(); expect([...document.getElementById('v-reise').children].map(x => x.id)).toEqual(['rs-kart', 'rs-hode', 'rs-valgtsted', 'rs-topp', 'rs-innhold-grp']);
  });
});
