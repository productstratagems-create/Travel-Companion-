// Trinn 1 (v1.218.457): Reise som valgfri åpningsskjerm; Reisekort/Auto-kort peker dit når den er valgt. Standard uendret.
import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.mock('../../src/ui/favs.js', () => ({ addFav: () => {} }));
vi.mock('../../src/views/settings.js', () => ({ renderBoardProfileSwitcher: () => {}, setActiveRoute: () => {}, syncRouteFields: () => {} }));
vi.mock('../../src/ui/confirm.js', () => ({ confirmTap: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ stopSelRefresh: () => {} }));
vi.mock('../../src/views/spectate.js', () => ({ toggleSpectatePanel: () => {}, closeSpectatePanel: () => {} }));
const geo = await import('../../src/geo.js');
const nav = await import('../../src/ui/nav.js');
const { landingChoice } = await import('../../src/firstRun.js');
const { storage } = await import('../../src/storage.js');
const { state } = await import('../../src/state.js');

beforeEach(() => {
  storage.remove('t.startSkjerm'); storage.remove('t.reiseIMeny'); storage.remove('t.menyValg');
  document.body.innerHTML = ['v-board', 'v-auto', 'v-reise'].map(v => `<div id="${v}" style="display:none"></div>`).join('');
  state.view = 'board';
});

describe('Reise som én inngang', () => {
  it('standard er uendret: ingen lagring, Reisekort vises i innstillingen, Reise er ikke hoved', () => {
    expect(geo.startSkjermLagret()).toBe(null); expect(geo.startSkjermPref()).toBe('reisekort'); expect(nav.reiseSomHoved()).toBe(false);
    expect(nav.navSynlig('v-reisekort')).toBe(true);
  });
  it('«reise» kan velges og lagres, og slår av auto-modus-flagget', () => {
    geo.saveStartSkjerm('reise'); expect(geo.startSkjermLagret()).toBe('reise'); expect(nav.reiseSomHoved()).toBe(true); expect(geo.loadAutoMode()).toBe(false);
  });
  it('oppstart: valgt Reise gir landing «reise»; andre valg som før', () => {
    expect(landingChoice({ startSkjerm: 'reise' })).toBe('reise');
    expect(landingChoice({ startSkjerm: 'autokort' })).toBe('auto'); expect(landingChoice({ startSkjerm: 'autorute' })).toBe('rute');
    expect(landingChoice({ startSkjerm: 'reise', hasJourney: true })).toBe('journey');
  });
  it('valgt Reise: navTo(Reisekort/Auto-kort) åpner Reise, og de to skjules i menyen', () => {
    geo.saveStartSkjerm('reise');
    for (const v of ['v-reisekort', 'v-autokort']) { state.view = 'board'; nav.navTo(v); expect(state.view).toBe('reise'); expect(nav.navSynlig(v)).toBe(false); }
  });
  it('ikke valgt: navTo(Reisekort) åpner Auto som før', () => { nav.navTo('v-reisekort'); expect(state.view).toBe('auto'); });
});

describe('Reise i menyen', () => {
  it('valgt som åpningsskjerm står Reise i menyen uten egen menybryter', () => { expect(nav.navSynlig('v-reise')).toBe(false); geo.saveStartSkjerm('reise'); expect(nav.navSynlig('v-reise')).toBe(true); });
});
