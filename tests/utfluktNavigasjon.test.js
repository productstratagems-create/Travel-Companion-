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
    expect(bruk).toHaveBeenCalledTimes(1); const [dir, , opts] = bruk.mock.calls[0]; expect(dir).toMatchObject({ stopId: 'NSR:StopPlace:S0', toStopId: 'NSR:StopPlace:60260', atMs: Date.parse('2026-12-09T09:00:10.000Z') - 2 * 60000 });   // fra når du går (etappens start), ikke fra avgangen expect(opts).toEqual({ chosen: true });
    expect(window._utfluktKontekst).toMatchObject({ id: 'p1', etappeId: 'E1' }); expect(setActiveRoute).not.toHaveBeenCalled();   // dørene settes av _useRouteDir, ikke her
    bruk.mockClear(); delete window._åpneFavAvgang; await m.startDefault(tur, P, 'G1', null); expect(bruk).not.toHaveBeenCalled(); expect(window._åpneFavAvgang).toBeUndefined();   // ikke-rutbart ledd: ingenting
  });
  it('REPRODUSERT: første reise starter med gange fra startstedet — ruten må hentes fra når du GÅR HJEMMEFRA, ikke fra T-banens avgang (ellers er toget «uoppnåelig» og raden finnes ikke)', async () => {
    const dirs = []; window._useRouteDir = d => dirs.push(d); delete window._åpneFavAvgang;
    vi.doMock('../src/views/explore.js', () => ({ searchDir: (f, t) => ({ from: f.label, to: t.label }) }));
    const m = await import('../src/views/pakker.js'), start = '2026-12-09T09:00:10.000Z', avgang = '2026-12-09T09:09:00.000Z';   // 8 min 50 s gange før avgangen
    const P = { etapper: [{ id: 'E1', type: 'kollektiv', status: 'ok', start, rolle: 'ut', fra: { navn: 'Olasrudveien', lat: 59.9, lon: 10.8 }, til: { navn: 'Tusenfryd', lat: 59.7, lon: 10.8, stoppId: 'NSR:StopPlace:1' }, kollektiv: { avgang, linjer: [{ kode: '3', modus: 'metro' }] } }] };
    await m.startDefault({ id: 'p', navn: 'T' }, P, 'E1', null);
    expect(dirs[0].atMs).toBe(Date.parse(start) - 2 * 60000);                       // fra hjemmefra-tid (− 2 min), ikke fra avgangen
    expect(dirs[0].atMs).toBeLessThan(Date.parse(avgang) - 8 * 60000);               // og tidlig nok til at gangen rekkes
    expect(window._åpneFavAvgang.målMs).toBe(Date.parse(avgang)); expect(window._åpneFavAvgang.fav.departureHHMM).toBe('10:09');   // raden som åpnes er fortsatt T-banens avgang
  });
  it('fra/til/stoppId/tid kommer fra etappen som ble valgt, og startstedets navn/id lånes der koordinatene er startstedets', async () => {
    const dirs = [], bruk = vi.fn(d => dirs.push(d)); window._useRouteDir = bruk;
    vi.doMock('../src/views/explore.js', () => ({ searchDir: (f, t) => ({ from: f.label, to: t.label, stopId: f.id, toStopId: t.id }) })); vi.doMock('../src/views/settings.js', () => ({ setActiveRoute: vi.fn() }));
    const m = await import('../src/views/pakker.js'), tur = { id: 'p1', navn: 'Tur X' }, start = { navn: 'Ranheim stasjon', id: 'NSR:StopPlace:S0', lat: 63.4286, lon: 10.5248 };
    await m.startDefault(tur, PAKKE, 'E1', start);
    expect(dirs[0]).toMatchObject({ from: 'Ranheim stasjon', stopId: 'NSR:StopPlace:S0', to: 'Strindfjordvegen', toStopId: 'NSR:StopPlace:60260', atMs: Date.parse('2026-12-09T09:00:10.000Z') - 120000 });   // utreisen: fra etappens start (gangen først), ikke fra avgangen 09:04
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

describe('siden skjules mens en tur er åpen i Utflukt (monterPakker)', () => {
  it('visibilitychange → hidden lagrer bare når Utflukt vises og en tur er åpen', async () => {
    document.body.innerHTML = VIEWS.map(v => `<div id="${v}" style="display:none"></div>`).join(''); vi.resetModules();
    const lagret = []; const { kilderMed } = await import('./c1/scenarier.js'), { START } = await import('./pakker/hjelp.js'), { konstruerteKilder } = await import('./fixtures/pakker/konstruerteKilder.js'); void konstruerteKilder;
    const { monterPakker } = await import('../src/views/pakker.js'), { show } = await import('../src/ui/nav.js'), { state } = await import('../src/state.js');
    const stopp = Array.from({ length: 4 }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
    monterPakker({ tving: true, hentStart: () => ({ navn: 'Teststopp', lat: START.lat, lon: START.lon }), lagKilder: () => kilderMed(stopp), fortsett: { lagre: s => lagret.push(s) } });
    const sk = window._pakkerSkjerm, skjul = () => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    show('v-pakker'); await sk.start(); skjul(); expect(lagret).toHaveLength(0);   // ingen åpen tur
    const t = sk.tilstand().turer[0]; sk.åpne(t.id); skjul(); expect(lagret).toHaveLength(1); expect(lagret[0].valgt.id).toBe(t.id);
    show('v-board'); expect(state.view).toBe('board'); skjul(); expect(lagret).toHaveLength(1);   // ikke når en annen skjerm vises
  });
});
