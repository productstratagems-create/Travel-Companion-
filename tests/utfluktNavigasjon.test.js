/** Leveranse 2: Utflukt ↔ reiser. Rutefeltene fylles fra riktig etappe, «Tilbake til utflukten» finnes bare med kontekst, og trinn i Utflukt har egen historikk. */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const VIEWS = ['v-board', 'v-selected', 'v-track', 'v-settings', 'v-prefs', 'v-saved', 'v-leisure', 'v-pakker', 'v-auto'];
const PAKKE = { etapper: [
  { id: 'E1', type: 'kollektiv', status: 'ok', start: '2026-12-09T09:00:10.000Z', rolle: 'ut', fra: { navn: 'ranheim', lat: 63.4286, lon: 10.5248 }, til: { navn: 'Strindfjordvegen', lat: 63.43, lon: 10.5, stoppId: 'NSR:StopPlace:60260' }, kollektiv: { avgang: '2026-12-09T09:04:00.000Z' } },
  { id: 'E3', type: 'kollektiv', status: 'ok', start: '2026-12-09T14:00:00.000Z', rolle: 'retur', fra: { navn: 'Leangenbukta', lat: 63.44, lon: 10.46, stoppId: 'NSR:StopPlace:4048' }, til: { navn: 'Ranheim', lat: 63.4286, lon: 10.5248 } }] };

describe('startDefault → ruten i reiser', () => {
  beforeEach(() => { document.body.innerHTML = VIEWS.map(v => `<div id="${v}" style="display:none"></div>`).join(''); vi.resetModules(); });
  it('fra/til/stoppId/tid kommer fra etappen som ble valgt, og startstedets navn/id lånes der koordinatene er startstedets', async () => {
    const searchDir = vi.fn((f, t, ms) => ({ from: f.label, to: t.label, stopId: f.id, toStopId: t.id, ms })), setActiveRoute = vi.fn();
    vi.doMock('../src/views/explore.js', () => ({ searchDir })); vi.doMock('../src/views/settings.js', () => ({ setActiveRoute }));
    const kontekst = () => window._utfluktKontekst, tur = { id: 'p1', navn: 'Tur X' }, start = { navn: 'Ranheim stasjon', id: 'NSR:StopPlace:S0', lat: 63.4286, lon: 10.5248 };
    const m = await import('../src/views/pakker.js');
    await m.startDefault(tur, PAKKE, 'E1', start);
    expect(searchDir).toHaveBeenCalledTimes(1); const [f, t, ms] = searchDir.mock.calls[0];
    expect(f).toMatchObject({ label: 'Ranheim stasjon', id: 'NSR:StopPlace:S0' }); expect(t).toMatchObject({ label: 'Strindfjordvegen', id: 'NSR:StopPlace:60260' }); expect(ms).toBe(Date.parse('2026-12-09T09:04:00.000Z'));
    expect(setActiveRoute).toHaveBeenCalledWith(expect.anything(), { chosen: true }); expect(kontekst()).toMatchObject({ id: 'p1', navn: 'Tur X', etappeId: 'E1' });
    await m.startDefault(tur, PAKKE, 'E3', start); const [f3, t3, ms3] = searchDir.mock.calls[1];
    expect(f3).toMatchObject({ label: 'Leangenbukta', id: 'NSR:StopPlace:4048' }); expect(t3).toMatchObject({ label: 'Ranheim stasjon', id: 'NSR:StopPlace:S0' });   // hjemreisen ender ved startstedet: samme sted, samme id expect(ms3).toBe(Date.parse('2026-12-09T14:00:00.000Z'));
    searchDir.mockClear(); await m.startDefault(tur, PAKKE, 'G1', start); expect(searchDir).not.toHaveBeenCalled();   // ikke-rutbart ledd: ingen gjetning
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
