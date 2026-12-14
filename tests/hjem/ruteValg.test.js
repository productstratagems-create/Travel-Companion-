// «Nylige» på Hjem fylles også av åpnede ruter (v1.218.534); Mest brukt forblir bare bekreftede reiser.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { noterRuteValg, lesRuteValg, RUTEVALG_MAKS, RUTEVALG_KEY } from '../../src/api/ruteValg.js';
import { hjemModell } from '../../src/views/hjem/modell.js';
import { monterHjem } from '../../src/views/hjem/index.js';
import { storage } from '../../src/storage.js';
import * as testPos from '../../src/api/testPos.js';
import fs from 'node:fs';

const NÅ = Date.UTC(2026, 11, 15, 8, 0);
const dir = (fra, til, ekstra = {}) => ({ from: fra, to: til, stopId: 'NSR:F', toStopId: 'NSR:T', _toLat: 59.9, _toLon: 10.7, ...ekstra });
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); localStorage.clear(); document.body.innerHTML = ''; });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('noterRuteValg', () => {
  it('lagrer paret med ids og koordinater; samme strekning to ganger = én rad med antall 2 og ny tid', () => {
    noterRuteValg(dir('Mortensrud T', 'Jernbanetorget'), NÅ - 5000); noterRuteValg(dir('mortensrud t', 'Jernbanetorget'), NÅ);
    const l = lesRuteValg(); expect(l.length).toBe(1);
    expect(l[0]).toMatchObject({ fromName: 'mortensrud t', toName: 'Jernbanetorget', fromStopId: 'NSR:F', toStopId: 'NSR:T', toLat: 59.9, antall: 2, lastUsed: NÅ, tider: [NÅ - 5000, NÅ] });
  });
  it('maks 30; eldste ut', () => {
    for (let i = 0; i < RUTEVALG_MAKS + 5; i++) noterRuteValg(dir('A' + i, 'B'), NÅ + i);
    const l = lesRuteValg(); expect(l.length).toBe(RUTEVALG_MAKS); expect(l.some(e => e.fromName === 'A0')).toBe(false); expect(l[0].fromName).toBe('A' + (RUTEVALG_MAKS + 4));
  });
  it('uten fra/til og ved testposisjon skrives ingenting', () => {
    noterRuteValg(dir('', 'B')); noterRuteValg(null); expect(lesRuteValg().length).toBe(0);
    vi.spyOn(testPos, 'testPosPå').mockReturnValue(true); noterRuteValg(dir('A', 'B')); expect(lesRuteValg().length).toBe(0);
  });
  it('nøkkelen står i slett-alt-lista (storage.js)', () => {
    expect(fs.readFileSync('src/storage.js', 'utf8')).toContain("'" + RUTEVALG_KEY + "'");
  });
});

describe('tider: siste åpninger per rute', () => {
  it('beholder de 10 siste tidspunktene, eldste ut, mens antall teller alle', () => {
    for (let i = 0; i < 14; i++) noterRuteValg(dir('A', 'B'), NÅ + i * 1000);
    const e = lesRuteValg()[0]; expect(e.antall).toBe(14); expect(e.tider.length).toBe(10); expect(e.tider[0]).toBe(NÅ + 4000); expect(e.tider[9]).toBe(NÅ + 13000);
  });
});

describe('setActiveRoute: bare et ekte valg noteres', () => {
  it('kilden skriver loggen i _recordChoice (den ene døra), ikke i gjetninger', () => {
    const s = fs.readFileSync('src/views/settings.js', 'utf8');
    expect(s).toMatch(/function _recordChoice\(dir\) \{\n  noterRuteValg\(dir\);/);
    expect(s).toMatch(/if \(opts && opts\.chosen\) \{\n    _recordChoice\(dir\);/);
  });
});

describe('hjemModell: Nylige', () => {
  const reist = (fra, til, lastUsed, modi) => ({ fromName: fra, toName: til, count: 2, lastUsed, ...(modi ? { modi } : {}) });
  it('en åpnet rute står først i Nylige med kilde «åpnet» (Mest brukt: se mestBruktValg.test.js)', () => {
    const hist = [reist('Bogerud', 'Majorstuen', NÅ - 5 * 86400e3, ['metro'])];
    const uten = hjemModell({ hist, tripCount: () => 2, nå: NÅ });
    const med = hjemModell({ hist, tripCount: () => 2, nå: NÅ, valg: [{ fromName: 'Mortensrud T', toName: 'Jernbanetorget', lastUsed: NÅ - 3600e3 }] });
    expect(med.nylige.map(r => r.til)).toEqual(['Jernbanetorget', 'Majorstuen']); expect(med.nylige[0].kilde).toBe('åpnet'); expect(med.nylige[1].kilde).toBe('reist');
    expect(uten.nylige.length).toBe(1);   // uten åpninger: bare den reiste
  });
  it('samme strekning både reist og åpnet = én rad (nyeste tid vinner), modus fra den reiste', () => {
    const hist = [reist('A', 'B', NÅ - 10 * 86400e3, ['metro'])];
    const m = hjemModell({ hist, nå: NÅ, valg: [{ fromName: 'A', toName: 'B', lastUsed: NÅ - 1000 }] });
    expect(m.nylige.length).toBe(1); expect(m.nylige[0]).toMatchObject({ kilde: 'åpnet', modi: ['metro'] }); expect(m.nylige[0].sistMs).toBe(NÅ - 1000);
  });
  it('skjult strekning forblir skjult', () => {
    const m = hjemModell({ nå: NÅ, valg: [{ fromName: 'A', toName: 'B', lastUsed: NÅ }], skjult: new Set(['a|b']) }); expect(m.nylige.length).toBe(0);
  });
});

describe('Hjem-kortet', () => {
  it('«åpnet i går» for åpnet og «reist i går» for reist, og trykk åpner ruta', () => {
    storage.set('t.ruteValg', JSON.stringify([{ fromName: 'Mortensrud T', toName: 'Jernbanetorget', fromStopId: 'NSR:F', lastUsed: NÅ - 86400e3, antall: 1 }]));
    storage.set('t.smartHist', JSON.stringify([{ key: 'k', fromName: 'Bogerud', toName: 'Majorstuen', count: 3, lastUsed: NÅ - 2 * 86400e3, bucket: 4, isWeekend: false }]));
    document.body.innerHTML = '<section id="v-hjem"></section>'; window._useRouteDir = vi.fn();
    const m = monterHjem({ tving: true, nå: () => NÅ }); m.tegn();
    const under = [...document.querySelectorAll('.hj-nylige .hj-kort-under')].map(x => x.textContent);
    expect(under).toEqual(['åpnet i går', 'reist 2 dager siden']);
    document.querySelector('.hj-nylige .hj-kort').click();
    expect(window._useRouteDir.mock.calls[0][0]).toMatchObject({ from: 'Mortensrud T', to: 'Jernbanetorget', stopId: 'NSR:F' });
    delete window._useRouteDir;
  });
});
