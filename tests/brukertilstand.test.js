// Brukertilstand (v1.218.427): fakta først (posisjon, valgt reise, reisefase, om bord, delt om bord-dom), fase avledet. Rute sender den som sitter på en valgt reise til Underveis.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../src/ui/favs.js', () => ({ addFav: () => {} }));
vi.mock('../src/views/settings.js', () => ({ renderBoardProfileSwitcher: () => {} }));
vi.mock('../src/ui/confirm.js', () => ({ confirmTap: () => {} }));
vi.mock('../src/views/selected.js', () => ({ stopSelRefresh: () => {} }));
vi.mock('../src/views/track.js', () => ({ copyJourneyId: () => {} }));
vi.mock('../src/views/spectate.js', () => ({ toggleSpectatePanel: () => {}, closeSpectatePanel: () => {} }));

const { bygg } = await import('../src/brukertilstand.js');
const { state } = await import('../src/state.js');
const { storage } = await import('../src/storage.js');

const MIN = 60000, NÅ = Date.UTC(2026, 11, 10, 8, 0);
const leg = (dep, arr) => ({ depTime: { time: new Date(dep).toISOString() }, arrTime: { time: new Date(arr).toISOString() } });
const jny = (dep, arr) => ({ dest: 'Jernbanetorget', legs: [leg(dep, arr)] });
const pos = (o = {}) => ({ ll: { lat: 59.85, lon: 10.82 }, kilde: 'gps', kvalitet: 'ok', grå: false, nøyaktighetM: 15, alderMs: 3000, ...o });

describe('bygg: fakta først, fase avledet', () => {
  it('uten reise og uten posisjon: ingenting er sant, fase «fri»', () => {
    const t = bygg({ nå: NÅ, posisjon: pos({ ll: null, kvalitet: 'leter', grå: true }), jny: null, ombord: null });
    expect(t.fakta).toMatchObject({ harPosisjon: false, harValgtReise: false, omBordPåValgtReise: false, venterPåValgtReise: false, reisefase: null });
    expect(t.fase).toBe('fri');
  });
  it('valgt reise som ikke har gått: venter, ikke om bord', () => {
    const t = bygg({ nå: NÅ, posisjon: pos(), jny: jny(NÅ + 10 * MIN, NÅ + 40 * MIN), ombord: null });
    expect(t.fakta).toMatchObject({ harValgtReise: true, reisefase: 'vent', venterPåValgtReise: true, omBordPåValgtReise: false });
    expect(t.fase).toBe('venter-på-reise');
  });
  it('reise i gang: om bord på valgt reise', () => {
    const t = bygg({ nå: NÅ, posisjon: pos(), jny: jny(NÅ - 5 * MIN, NÅ + 20 * MIN), ombord: null });
    expect(t.fakta).toMatchObject({ reisefase: 'ombord', omBordPåValgtReise: true });
    expect(t.fase).toBe('på-reise');
  });
  it('reise fullført regnes ikke som om bord', () => {
    const t = bygg({ nå: NÅ, posisjon: pos(), jny: jny(NÅ - 60 * MIN, NÅ - 10 * MIN), ombord: null });
    expect(t.fakta.omBordPåValgtReise).toBe(false);
  });
  it('den delte om bord-dommen er et eget faktum, uavhengig av valgt reise', () => {
    const t = bygg({ nå: NÅ, posisjon: pos(), jny: null, ombord: { dom: { kind: 'ombord-tvil' } } });
    expect(t.fakta.ombordDom).toBe('ombord-tvil'); expect(t.fakta.omBordPåValgtReise).toBe(false);
  });
  it('posisjonen bærer kilde og kvalitet; grå posisjon er et faktum', () => {
    const t = bygg({ nå: NÅ, posisjon: pos({ kilde: 'valgt', kvalitet: 'gammel', grå: true }), jny: null, ombord: null });
    expect(t.posisjon.kilde).toBe('valgt'); expect(t.fakta.posisjonGrå).toBe(true);
  });
});

describe('Rute sender den som sitter på en valgt reise til Underveis', () => {
  let nav;
  beforeEach(async () => {
    nav = await import('../src/ui/nav.js');
    const VIEWS = ['v-board', 'v-selected', 'v-walk', 'v-track', 'v-settings', 'v-prefs', 'v-prefs-test', 'v-saved', 'v-leisure', 'v-pakker', 'v-reise', 'v-auto'];
    document.body.innerHTML = VIEWS.map(v => `<div id="${v}" tabindex="-1" style="display:none"></div>`).join('') + '<div id="board-more-menu"></div><nav id="app-nav"></nav>';
    document.documentElement.className = '';
    state.view = 'auto'; storage.set('t.fasteStoppAvvist', '1'); storage.set('t.menyValg', JSON.stringify(['v-autorute', 'v-reisekort']));
    window._settRuteKort = () => {}; window._erRuteKort = () => false;
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ);
  });
  it('REPRODUKSJON: programmatisk vei inn i Rute mens du sitter på en valgt reise → Underveis', () => {
    state.jny = jny(NÅ - 5 * MIN, NÅ + 20 * MIN);
    nav.show('v-board');
    expect(state.view).toBe('track');
  });
  it('uten reise i gang: Rute som før', () => {
    state.jny = null; nav.show('v-board');
    expect(state.view).toBe('board');
  });
  it('en reise som ikke har gått ennå: Rute som før (du kan fortsatt se alternativer)', () => {
    state.jny = jny(NÅ + 10 * MIN, NÅ + 40 * MIN); nav.show('v-board');
    expect(state.view).toBe('board');
  });
  it('ditt eget trykk på Rute/Auto-rute i menyen respekteres', () => {
    state.jny = jny(NÅ - 5 * MIN, NÅ + 20 * MIN);
    nav.navTrykk('v-board'); expect(state.view).toBe('board');
    state.view = 'auto'; nav.navTrykk('v-autorute'); expect(state.view).toBe('board');
  });
  it('kildeform: regelen sitter i show() og bruker fakta, ikke egne tester', () => {
    const n = readFileSync('src/ui/nav.js', 'utf8');
    expect(n).toMatch(/if \(id === 'v-board' && !_ruteValgt && !_eksplisittRute && hentBrukertilstand\(\)\.fakta\.omBordPåValgtReise\)/);
  });
});
