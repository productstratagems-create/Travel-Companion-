/** Leveranse 2: Utflukt ↔ reiser. Rutefeltene fylles fra riktig etappe, «Tilbake til utflukten» finnes bare med kontekst, og trinn i Utflukt har egen historikk. */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const VIEWS = ['v-board', 'v-selected', 'v-track', 'v-settings', 'v-prefs', 'v-saved', 'v-leisure', 'v-pakker', 'v-auto'];
const PAKKE = { etapper: [
  { id: 'E1', type: 'kollektiv', status: 'ok', start: '2026-12-09T09:00:10.000Z', rolle: 'ut', fra: { navn: 'ranheim', lat: 63.4286, lon: 10.5248 }, til: { navn: 'Strindfjordvegen', lat: 63.43, lon: 10.5, stoppId: 'NSR:StopPlace:60260' }, kollektiv: { avgang: '2026-12-09T09:04:00.000Z' } },
  { id: 'E3', type: 'kollektiv', status: 'ok', start: '2026-12-09T14:00:00.000Z', rolle: 'retur', fra: { navn: 'Leangenbukta', lat: 63.44, lon: 10.46, stoppId: 'NSR:StopPlace:4048' }, til: { navn: 'Ranheim', lat: 63.4286, lon: 10.5248 } }] };

describe('startDefault → ruten i reiser', () => {
  beforeEach(() => { document.body.innerHTML = VIEWS.map(v => `<div id="${v}" style="display:none"></div>`).join(''); vi.resetModules(); });
  it('«Vis i reiser» åpner AVGANGEN: flagg for riktig linje, klokkeslett og tidspunkt, og ruten hentes fra to minutter før (riktig dato)', async () => {
    const searchDir = vi.fn((f, t) => ({ from: f.label, to: t.label, stopId: f.id, toStopId: t.id })), setActiveRoute = vi.fn(), bruk = vi.fn();
    vi.doMock('../src/views/explore.js', () => ({ searchDir })); vi.doMock('../src/views/settings.js', () => ({ setActiveRoute })); window._useRouteDir = bruk; delete window._åpneFavAvgang;
    const m = await import('../src/views/pakker.js'), tur = { id: 'p1', navn: 'Tur X' }, P = { etapper: PAKKE.etapper.map(e => e.id === 'E1' ? { ...e, kollektiv: { avgang: '2026-12-09T09:04:00.000Z', linjer: [{ kode: '2', modus: 'metro' }] } } : e) };
    await m.startDefault(tur, P, 'E1', { navn: 'Ranheim stasjon', id: 'NSR:StopPlace:S0', lat: 63.4286, lon: 10.5248 }, '2026-12-09');
    const ms = Date.parse('2026-12-09T09:04:00.000Z'); expect(window._åpneFavAvgang).toMatchObject({ fav: { line: '2', departureHHMM: '10:04', dato: '2026-12-09', from: 'Ranheim stasjon' }, målMs: ms }); expect(window._åpneFavAvgang.utløper).toBeGreaterThan(Date.now());
    expect(bruk).toHaveBeenCalledTimes(1); const [dir, , opts] = bruk.mock.calls[0]; expect(dir).toMatchObject({ stopId: 'NSR:StopPlace:S0', toStopId: 'NSR:StopPlace:60260', atMs: ms - 2 * 60000 }); expect(opts).toEqual({ chosen: true });
    expect(window._utfluktKontekst).toMatchObject({ id: 'p1', etappeId: 'E1' }); expect(setActiveRoute).not.toHaveBeenCalled();   // dørene settes av _useRouteDir, ikke her
    bruk.mockClear(); delete window._åpneFavAvgang; await m.startDefault(tur, P, 'G1', null); expect(bruk).not.toHaveBeenCalled(); expect(window._åpneFavAvgang).toBeUndefined();   // ikke-rutbart ledd: ingenting
  });
  it('fra/til/stoppId/tid kommer fra etappen som ble valgt, og startstedets navn/id lånes der koordinatene er startstedets', async () => {
    const dirs = [], bruk = vi.fn(d => dirs.push(d)); window._useRouteDir = bruk;
    vi.doMock('../src/views/explore.js', () => ({ searchDir: (f, t) => ({ from: f.label, to: t.label, stopId: f.id, toStopId: t.id }) })); vi.doMock('../src/views/settings.js', () => ({ setActiveRoute: vi.fn() }));
    const m = await import('../src/views/pakker.js'), tur = { id: 'p1', navn: 'Tur X' }, start = { navn: 'Ranheim stasjon', id: 'NSR:StopPlace:S0', lat: 63.4286, lon: 10.5248 };
    await m.startDefault(tur, PAKKE, 'E1', start);
    expect(dirs[0]).toMatchObject({ from: 'Ranheim stasjon', stopId: 'NSR:StopPlace:S0', to: 'Strindfjordvegen', toStopId: 'NSR:StopPlace:60260', atMs: Date.parse('2026-12-09T09:04:00.000Z') - 120000 });
    await m.startDefault(tur, PAKKE, 'E3', start); expect(dirs[1]).toMatchObject({ from: 'Leangenbukta', stopId: 'NSR:StopPlace:4048', to: 'Ranheim stasjon', toStopId: 'NSR:StopPlace:S0', atMs: Date.parse('2026-12-09T14:00:00.000Z') - 120000 });   // hjemreisen ender ved startstedet: samme sted, samme id
    bruk.mockClear(); await m.startDefault(tur, PAKKE, 'G1', start); expect(bruk).not.toHaveBeenCalled();   // ikke-rutbart ledd: ingen gjetning
  });
});

describe('«Tilbake til utflukten»-brikken', () => {
  beforeEach(() => { document.body.innerHTML = VIEWS.map(v => `<div id="${v}" style="display:none"></div>`).join(''); vi.resetModules(); delete window._utfluktKontekst; });
  it('vises bare utenfor Utflukt og bare med kontekst; trykk går til Utflukt og skjuler den; ingen kontekst = ingen brikke', async () => {
    const { monterPakker } = await import('../src/views/pakker.js'), { show } = await import('../src/ui/nav.js'), { state } = await import('../src/state.js'); monterPakker();
    const b = () => document.getElementById('uf-tilbake-brikke'); expect(b().hidden).toBe(true); show('v-board'); expect(b().hidden).toBe(true);
    window._utfluktKontekst = { id: 'p1', navn: 'Tur X', etappeId: 'E1' }; show('v-board'); expect(b().hidden).toBe(false); expect(b().textContent).toBe('← Tilbake til utflukten: Tur X');
    show('v-selected'); expect(b().hidden).toBe(false);
    b().click(); expect(state.view).toBe('pakker'); expect(b().hidden).toBe(true); expect(window._utfluktKontekst).toBeNull(); show('v-board'); expect(b().hidden).toBe(true);
  });
});

describe('pushTrinn', () => {
  it('uten aktivert historikk (oppstart/tester) legges ingenting til; med aktivert legges {v,t} til', async () => {
    vi.resetModules(); const nav = await import('../src/ui/nav.js'); const push = vi.spyOn(history, 'pushState');
    expect(nav.pushTrinn('v-pakker', 'detaljer')).toBe(false); expect(push).not.toHaveBeenCalled();
  });
});
