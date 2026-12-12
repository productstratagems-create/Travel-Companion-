import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

// nav.js reaches into most of the app on import; none of it matters for the
// question here, which is purely what show() leaves on the view elements.
vi.mock('../src/ui/favs.js', () => ({ addFav: () => {} }));
vi.mock('../src/views/settings.js', () => ({ renderBoardProfileSwitcher: () => {} }));
vi.mock('../src/geo.js', () => ({ saveWeekendMode: () => {}, startSkjermLagret: () => null }));
vi.mock('../src/ui/confirm.js', () => ({ confirmTap: () => {} }));
vi.mock('../src/views/selected.js', () => ({ stopSelRefresh: () => {} }));
vi.mock('../src/views/track.js', () => ({ copyJourneyId: () => {} }));
vi.mock('../src/views/spectate.js', () => ({
  toggleSpectatePanel: () => {}, closeSpectatePanel: () => {},
}));

const VIEWS = ['v-board', 'v-selected', 'v-walk', 'v-track', 'v-settings', 'v-prefs', 'v-saved', 'v-leisure', 'v-pakker', 'v-reise', 'v-hjem', 'v-auto'];

const { state } = await import('../src/state.js');
const { show, toggleBoardMenu, navTo, NAV_ITEMS, NAV_UNDER_INNSTILLINGER, navActive, navHidden, tegnSkjermerIInnstillinger } = await import('../src/ui/nav.js');

beforeEach(() => {
  document.body.innerHTML = VIEWS
    .map(v => `<div id="${v}" tabindex="-1"${v === 'v-board' ? '' : ' style="display:none"'}></div>`)
    .join('') + '<div id="board-more-menu"></div><button id="board-more-btn" data-more></button>';
  document.documentElement.className = '';
  // state is a module singleton, so the view leaks between tests — and navTo
  // deliberately refuses to move to the screen you are already on.
  state.view = 'board';
  _lagerNav.set('t.autoTavleIMeny', 'på');   // profil med gamle på/av-valg: den gamle standarden (v1.218.405 ga ny profil Auto-rute + Reisekort)
});

import { storage as _lagerNav } from '../src/storage.js';

describe('show', () => {
  it('shows exactly one view and hides the rest', () => {
    show('v-settings');
    expect(document.getElementById('v-settings').style.display).not.toBe('none');
    VIEWS.filter(v => v !== 'v-settings')
      .forEach(v => expect(document.getElementById(v).style.display).toBe('none'));
  });

  // The board is laid out as a flex column by `html.view-board #v-board`, and
  // its departure list scrolls only because it is a flex child of that column.
  // Stamping an inline `display: block` on the view beat that rule, collapsed
  // the column, and left the list sized to its own content inside a viewport
  // with `overflow: hidden` — so after a direction swap, or any other return
  // to the board, the list would not scroll at all.
  it('leaves the shown view free to take its display from the stylesheet', () => {
    show('v-settings');
    show('v-board');
    expect(document.getElementById('v-board').style.display).toBe('');
    expect(document.getElementById('v-board').getAttribute('style') || '')
      .not.toMatch(/display\s*:\s*block/);
  });

  it('stamps view-board only while the board is the visible screen', () => {
    show('v-board');
    expect(document.documentElement.classList.contains('view-board')).toBe(true);
    show('v-saved');
    expect(document.documentElement.classList.contains('view-board')).toBe(false);
  });
});

// Chipen med brukernavnet styrer den samme menyen som ⋯, så den må kunne
// lukke den igjen — og begge kontrollene må si det samme om tilstanden.
describe('toggleBoardMenu', () => {
  beforeEach(() => {
    document.body.innerHTML +=
      '<button id="header-profile-chip" aria-expanded="false"></button>';
  });

  it('veksler menyen og holder aria-expanded i takt på begge kontrollene', () => {
    const menu = document.getElementById('board-more-menu');
    const chip = document.getElementById('header-profile-chip');
    const btn = document.getElementById('board-more-btn');

    toggleBoardMenu();
    expect(menu.style.display).toBe('flex');
    expect(chip.getAttribute('aria-expanded')).toBe('true');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    toggleBoardMenu();
    expect(menu.style.display).toBe('none');
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });
});

// ── The fixed menu between the main screens ────────────────────────────────
//
// Reported: "savner å kunne navigere tilbake til auto-reise boardet". There
// was no way back. With the mode ON and the reader on the board, the ⋯ entry
// called `saveAutoMode(!loadAutoMode())` — so the thing that looked like a
// door was a switch, and tapping it turned the mode OFF.
//
// Underneath that: the app conflated GOING to a screen with CHOOSING it as
// the screen the app opens on. These tests hold the two apart.
describe('the fixed navigation menu', () => {
  it('offers the four main screens, board first', () => {
    // ENDRET MED VILJE (v1.218.75): bunnmenyen er tavla og auto-reise; lagret og
    // utforsk og utflukt (opplevelsespakker) ligger under innstillinger (NAV_UNDER_INNSTILLINGER); utflukt er godkjent som inngang i B0 (30.11.).
    // v1.218.118: underveis til høyre for auto-reise, bare med en reise.
    // v1.218.123: + auto-tavle helt til høyre, bare når valgt.
    expect(NAV_ITEMS.map(i => i.view)).toEqual(['v-board', 'v-auto', 'v-track', 'v-autotavle', 'v-pakker', 'v-reise', 'v-hjem', 'v-settings', 'v-saved', 'v-leisure', 'v-bytte', 'v-reisekort', 'v-autokort', 'v-autorute']);   // v1.218.370: alle skjermer er mulige valg (lagret, utforsk, ett bytte unna er lagt til)
    // v1.218.107: testsiden Auto-tavle står her også.
    expect(NAV_UNDER_INNSTILLINGER.map(i => i.view)).toEqual(['v-saved', 'v-leisure', 'v-pakker', 'v-autotavle', 'v-bytte', 'v-reisekort', 'v-autokort', 'v-autorute', 'v-reise', 'v-hjem']);   // + Reise (eksperiment): alltid nåbar her   // ett bytte unna flyttet hit da Utflukt tok plassen i menylinjen
    NAV_ITEMS.forEach(i => expect(i.label).toBeTruthy());
  });

  it('marks the screen you are on', () => {
    expect(navActive('board')).toBe('v-board');
    expect(navActive('auto')).toBe('v-auto');
    // Lagret og utforsk er ikke i bunnmenyen lenger (v1.218.75): ingen knapp tent.
    // v1.218.370: de er mulige valg i menylinjen, så de lyser når de står der og du er på dem.
    expect(navActive('saved')).toBe('v-saved');
    expect(navActive('leisure')).toBe('v-leisure');
  });

  // A screen that is not in the menu leaves every entry unmarked, rather than
  // lighting up the first one and claiming you are on the board.
  it('marks nothing on a screen that is not in it', () => {
    // v1.218.118: «track» er et menypunkt nå, og lyser.
    ['prefs', 'selected', 'walk'].forEach(v => {
      expect(navActive(v)).toBe(null);
    });
    expect(navActive('settings')).toBe('v-settings');   // «Velg rute» er et menypunkt (v1.218.476) og lyser når den er åpen
    expect(navActive('track')).toBe('v-track');
  });
  it('«underveis» står bare når en reise er underveis', async () => {
    const { navSynlig } = await import('../src/ui/nav.js');
    const { state } = await import('../src/state.js');
    state.jny = null;
    expect(navSynlig('v-track')).toBe(false);
    state.jny = { dest: 'Hellerud', legs: [] };
    expect(navSynlig('v-track')).toBe(true);
    // Auto-reise er av som standard (v1.218.182); her slått på med vilje.
    const { settAutoReiseIMeny, settMenySkjerm } = await import('../src/ui/nav.js');
    settMenySkjerm('v-pakker', false);   // høyst tre valgfrie (v1.218.383)
    settAutoReiseIMeny(true);
    expect(navSynlig('v-auto')).toBe(true);
    state.jny = null;
  });
  it('standard: Auto-reise av, Auto-tavle på — og et uttrykkelig valg står (v1.218.182)', async () => {
    const nav = await import('../src/ui/nav.js');
    const { storage } = await import('../src/storage.js');
    storage.remove('t.autoReiseIMeny'); storage.remove('t.autoTavleIMeny'); storage.remove('t.menyValg'); storage.set('t.reiseIMeny', 'av');   // et gammelt valg er lagret: den gamle standarden gjelder (v1.218.405)
    expect(nav.autoReiseIMeny()).toBe(false);
    expect(nav.autoTavleIMeny()).toBe(true);
    nav.settAutoTavleIMeny(false); nav.settAutoReiseIMeny(true);   // høyst tre: slipp en før en annen velges
    expect(nav.autoReiseIMeny()).toBe(true);
    expect(nav.autoTavleIMeny()).toBe(false);
    storage.remove('t.autoReiseIMeny'); storage.remove('t.autoTavleIMeny'); storage.remove('t.menyValg');
  });
  it('«auto-tavle» står bare når valgt i innstillinger (v1.218.123)', async () => {
    const { navSynlig, settAutoTavleIMeny } = await import('../src/ui/nav.js');
    settAutoTavleIMeny(false);
    expect(navSynlig('v-autotavle')).toBe(false);
    settAutoTavleIMeny(true);
    expect(navSynlig('v-autotavle')).toBe(true);
    window._erAutoTavle = () => true;
    expect(navActive('auto')).toBe('v-autotavle');
    window._erAutoTavle = () => false;
    expect(navActive('auto')).toBe('v-auto');
    settAutoTavleIMeny(false); delete window._erAutoTavle;
  });

  // "Underveis" and the walking route are screens you FOLLOW, not screens you
  // navigate from — they carry their own avslutt/tilbake, and a menu there
  // invites leaving a journey by accident.
  // The invariant the whole change rests on: MOVING to a screen must never
  // write down which screen the app opens on. The reported bug was exactly
  // that conflation — the ⋯ entry computed `!loadAutoMode()`, so switching
  // screens switched the mode off, and there was no way back at all.
  it('never writes a mode flag when it navigates', () => {
    const before = { ...localStorage };
    NAV_ITEMS.forEach(i => navTo(i.view));
    expect({ ...localStorage }).toEqual(before);
  });

  it('takes you to the screen you asked for', () => {
    navTo('v-leisure');
    expect(document.getElementById('v-leisure').style.display).toBe('');
    expect(document.getElementById('v-board').style.display).toBe('none');
  });

  // Chosen deliberately: coming back to auto-reise shows FRESH directions
  // from where you are now, not the stop you were at when you left with times
  // that have aged. Reset then render — the order matters, and the restore
  // path used to render without resetting at all.
  it('opens auto-reise fresh, resetting before it renders', () => {
    const order = [];
    window._resetAuto = () => order.push('reset');
    window._renderAuto = () => order.push('render');
    navTo('v-auto');
    expect(order).toEqual(['reset', 'render']);
  });

  it('does nothing when you tap the screen you are already on', () => {
    navTo('v-auto');
    const order = [];
    window._resetAuto = () => order.push('reset');
    window._renderAuto = () => order.push('render');
    navTo('v-auto');
    expect(order).toEqual([]);
  });

  /* UNDERVEIS ER TATT UT AV DENNE PÅSTANDEN, MED VILJE.
   *
   * Den bandt at menyen var skjult på underveis. Rapportert: «reisen må
   * avsluttes via Avslutt for å kunne navigere» — og det var ikke en
   * bivirkning, det var den eneste veien ut.
   *
   * Begrunnelsen var at menyen er «an invitation to leave a journey by
   * accident». Den forvekslet å navigere bort med å miste reisen: `stopTracking`
   * kalles bare fra `clearJny`, og chipen står på hver andre skjerm som ett
   * trykk tilbake. `tests/navUnderveis.test.js` binder begge de to.
   *
   * `walk` beholder flagget — den skjermen er pensjonert. */
  it('is hidden on the retired walking screen, and nowhere else', () => {
    expect(navHidden('walk')).toBe(true);
    ['board', 'auto', 'saved', 'leisure', 'settings', 'prefs', 'selected', 'track']
      .forEach(v => {
        expect(navHidden(v), v).toBe(false);
      });
  });
});

// ── The board's own refresh ────────────────────────────────────────────────
//
// Reported: "Refresh på tavla tar meg til auto-reise. Det blir feil." It was
// a location.reload(), which was honest while the board was the only screen
// the app could open on — and since v1.61.0 a reload re-runs the landing
// ladder, so with auto-reise as the landing screen the board's refresh button
// navigated off the board and emptied it.
describe('the board refresh button', () => {
  it('refreshes the board in place, and never reloads the page', () => {
    document.body.insertAdjacentHTML('beforeend',
      '<button id="board-refresh-btn"></button>');
    const src = fs.readFileSync('src/ui/nav.js', 'utf8');
    const i = src.indexOf("getElementById('board-refresh-btn')");
    expect(i).toBeGreaterThan(-1);
    const block = src.slice(i, i + 700);
    expect(block).toContain('_refreshBoard');
    expect(block).not.toContain('location.reload');
  });

  // Nothing else in the chrome may reload either — same trap, different
  // button. Comments are stripped first: the auto-reise refresh explains in
  // prose why it is NOT a reload, and matching that would be matching the
  // documentation rather than the code.
  it('leaves no page reload anywhere in the navigation code', () => {
    const code = fs.readFileSync('src/ui/nav.js', 'utf8')
      .split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n');
    expect(code).not.toContain('location.reload');
  });
});

// ── The retired gangtid screen ─────────────────────────────────────────────
//
// v1.67.0 folded it into avgangsdetaljer. Someone with the app open still has
// history entries pointing at v-walk, and a browser Back must not drop them on
// a blank screen — nor may the view list keep hiding an element that is gone.
describe('after gangtid was folded away', () => {
  it('is no longer one of the app\'s screens', () => {
    const src = fs.readFileSync('src/ui/nav.js', 'utf8');
    const list = src.match(/\[('v-[^\]]*)\]\.forEach/);
    expect(list).toBeTruthy();
    expect(list[1]).not.toContain('v-walk');
  });

  it('sends an old history entry to the screen its content moved to', () => {
    const src = fs.readFileSync('src/ui/nav.js', 'utf8');
    expect(src).toMatch(/id === 'v-walk'[\s\S]{0,90}'v-selected'/);
  });

  // The listeners for a screen that no longer exists throw on an unguarded
  // getElementById(...).addEventListener — and this file wires them all at
  // startup, so one of them takes every screen down with it. Measured: that
  // is exactly what happened while this change was being made.
  it('wires no button belonging to the removed screen', () => {
    const code = fs.readFileSync('src/ui/nav.js', 'utf8')
      .split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n');
    ['w-back', 'w-plan-btn', 'w-spec-btn', 'w-map-expand'].forEach(id => {
      expect(code).not.toContain("'" + id + "'");
    });
  });
});



/* ── MENYEN DEKKET KNAPPEN SOM LUKKER DEN ───────────────────────────────
 *
 * Rapportert med skjermbilde: menyen sto på en fast `top:4.2rem`. Som
 * installert app ligger headeren lavere (statuslinja, notchen), og menyen
 * la seg oppå ⋮-knappen. Og den kunne bare lukkes med den knappen — trykk
 * utenfor og Escape gjorde ingenting. Ingen synlig vei ut.
 */
const { closeBoardMenu } = await import('../src/ui/nav.js');
import { beforeEach as _svart } from 'vitest'; import { storage as _lager } from '../src/storage.js'; _svart(() => _lager.set('t.fasteStoppAvvist', '1'));   // onboardingen er besvart (Rute vises først da, v1.218.373)

describe('menyen under knappen som åpnet den', () => {
  const rekt = (top, bottom, left, right) => () =>
    ({ top, bottom, left, right, width: right - left, height: bottom - top, x: left, y: top });

  beforeEach(() => {
    document.body.innerHTML += '<button id="header-profile-chip"></button><p id="utenfor">x</p>';
    const btn = document.getElementById('board-more-btn');
    btn.getBoundingClientRect = rekt(60, 105, 360, 400);
    Object.defineProperty(window, 'innerWidth', { value: 414, configurable: true });
    closeBoardMenu();
  });

  it('legger seg under knappen, ikke over', () => {
    const menu = document.getElementById('board-more-menu');
    toggleBoardMenu(document.getElementById('board-more-btn'));
    expect(parseFloat(menu.style.top)).toBeGreaterThanOrEqual(105);
  });

  it('og flukter med knappens høyre kant', () => {
    const menu = document.getElementById('board-more-menu');
    toggleBoardMenu(document.getElementById('board-more-btn'));
    expect(parseFloat(menu.style.right)).toBe(414 - 400);
  });

  it('og uten knapp gjelder CSS-ens plass som før', () => {
    const menu = document.getElementById('board-more-menu');
    menu.style.top = '';
    toggleBoardMenu();
    expect(menu.style.top).toBe('');
  });

  it('lukkes ved trykk utenfor', () => {
    const menu = document.getElementById('board-more-menu');
    toggleBoardMenu(document.getElementById('board-more-btn'));
    document.getElementById('utenfor').click();
    expect(menu.style.display).toBe('none');
  });

  it('men ikke ved trykk inni', () => {
    const menu = document.getElementById('board-more-menu');
    menu.innerHTML = '<span id="inni">i</span>';
    toggleBoardMenu(document.getElementById('board-more-btn'));
    document.getElementById('inni').click();
    expect(menu.style.display).toBe('flex');
  });

  it('og Escape lukker, med fokus tilbake på knappen', () => {
    const menu = document.getElementById('board-more-menu');
    const btn = document.getElementById('board-more-btn');
    toggleBoardMenu(btn);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu.style.display).toBe('none');
    expect(document.activeElement).toBe(btn);
  });

  /* Chipen lyttet med `addEventListener('click', toggleBoardMenu)` — da får
   * funksjonen KLIKKET som argument, ikke knappen. */
  it('og chipen gir seg selv, ikke klikket', () => {
    const src = fs.readFileSync('src/main.js', 'utf8');
    expect(src).not.toMatch(/addEventListener\('click', toggleBoardMenu\)/);
    expect(src).toMatch(/toggleBoardMenu\(_profileChip\)/);
  });
});


describe('lagret og utforsk under innstillinger (v1.218.75)', () => {
  it('én knapp per skjerm i lista, i samme rekkefølge', () => {
    const el = document.createElement('div');
    tegnSkjermerIInnstillinger(el);
    expect([...el.querySelectorAll('button[data-view]')].map(b => b.dataset.view)).toEqual(NAV_UNDER_INNSTILLINGER.map(i => i.view));
    expect(el.textContent).toContain('lagret');
    expect(el.textContent).toContain('utforsk');
  });
});


describe('menylinjen i innstillinger (v1.218.125)', () => {
  it('standard: auto-reise står, auto-tavle ikke; begge kan velges bort', async () => {
    const n = await import('../src/ui/nav.js');
    n.settAutoTavleIMeny(false); n.settAutoReiseIMeny(true);
    expect(n.navSynlig('v-auto')).toBe(true);
    expect(n.navSynlig('v-autotavle')).toBe(false);
    n.settAutoReiseIMeny(false);
    expect(n.navSynlig('v-auto')).toBe(false);
    expect(n.navSynlig('v-board')).toBe(true);
    expect(n.bareAutoTavle()).toBe(false);
    n.settAutoTavleIMeny(true);
    expect(n.bareAutoTavle()).toBe(true);
    n.settAutoReiseIMeny(true); n.settAutoTavleIMeny(false);
  });
  it('rekkefølgen er fast', () => {
    expect(NAV_ITEMS.map(i => i.view)).toEqual(['v-board', 'v-auto', 'v-track', 'v-autotavle', 'v-pakker', 'v-reise', 'v-hjem', 'v-settings', 'v-saved', 'v-leisure', 'v-bytte', 'v-reisekort', 'v-autokort', 'v-autorute']);
  });
  it('bare Auto-tavle: auto-skjermen åpner som Auto-tavle', () => {
    const src = fs.readFileSync('src/ui/nav.js', 'utf8');
    expect(src).toMatch(/const på = id === 'v-autotavle' \|\| bytte \|\| rk \|\| \(!ak && bareAutoTavle\(\)\);/);
    expect(src).toMatch(/if \(id === 'v-auto' && window\._settAutoTavle && !\(window\._erAutoTavle/);   // v1.218.405: via autoStartModus
    expect(src).toMatch(/if \(m === 'tavle'\) window\._settAutoTavle\(true\);/);
  });
});

describe('«Tavla endres til Rute» (v1.218.127)', () => {
  it('menypunktet heter rute (valget «når du åpner appen» er byttet til Auto-rute/Auto-kort/Reisekort i v1.218.419, tests/startSkjerm.test.js)', () => {
    expect(NAV_ITEMS.find(i => i.view === 'v-board').label).toBe('rute');
  });
});
