/**
 * Linja på kartet også med «alle» (v1.218.750).
 * Rapportert: Mortensrud, «alle», linje 74 «mot Jernbanetorget» — kartet viste
 * bare gangruta. Linja tegnes nå til avstigningen når den er kjent, ellers til
 * endestoppet (avgangens eget siste kall).
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapIcons.js', () => ({
  makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(),
  mapHalo: vi.fn(), sideVehicleSvg: () => '', SIDE_VEHICLE_MAX_PX: 30,
}));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));

import { endestoppFor, kortRuteStopp } from '../src/views/auto.js';

const T0 = Date.now() + 60_000;
const kall = (navn, m) => ({
  quay: { stopPlace: { id: 'NSR:StopPlace:' + navn, name: navn, latitude: 59.85 + m / 1000, longitude: 10.8 } },
  aimedArrivalTime: new Date(T0 + m * 60_000).toISOString(), expectedArrivalTime: new Date(T0 + m * 60_000).toISOString(),
  aimedDepartureTime: new Date(T0 + m * 60_000).toISOString(), expectedDepartureTime: new Date(T0 + m * 60_000).toISOString(),
});
const CALL = { serviceJourney: { estimatedCalls: [kall('Mortensrud', 0), kall('Skullerud', 2), kall('Bøler', 5), kall('Jernbanetorget', 25)] } };
const src = readFileSync('src/views/auto.js', 'utf8');

describe('endestoppFor', () => {
  it('er siste stopp etter påstigningen', () => {
    expect(endestoppFor(CALL, 'Mortensrud').name).toBe('Jernbanetorget');
  });
  it('null uten kall eller uten stopp framover', () => {
    expect(endestoppFor(null, 'Mortensrud')).toBeNull();
    expect(endestoppFor({ serviceJourney: { estimatedCalls: [] } }, 'Mortensrud')).toBeNull();
    expect(endestoppFor(CALL, 'Jernbanetorget')).toBeNull();
  });
  it('linja til endestoppet er hele resten av turen', () => {
    const e = endestoppFor(CALL, 'Mortensrud');
    expect(kortRuteStopp(CALL, 'Mortensrud', { id: e.id, name: e.name }).map(s => s.name)).toEqual(['Skullerud', 'Bøler', 'Jernbanetorget']);
  });
});

describe('kartet bruker det (kildebinding)', () => {
  it('_anbLinje krever ikke lenger kjent avstigning', () => {
    const m = src.match(/const _anbLinje = [^;]*;/s)[0];
    expect(m).not.toMatch(/_avKart/);
    expect(m).toMatch(/_anbMål/);
  });
  it('avstigningen vinner, ellers endestoppet', () => {
    expect(src).toMatch(/const _anbMål = _avKart && _avKart\.navn \? \{ name: _avKart\.navn, avstigning: true \} : endestoppFor\(/);
  });
  it('lappen sier «endestopp ·» uten avstigning, «av her ·» med', () => {
    expect(src).toContain("mål.avstigning ? avLappTekst(slutt.name) : 'endestopp · ' + (slutt.name || '')");   // v1.218.830: «av her» fra kartSymbol   // v1.218.773: felles tegner for alle anbefalte linjer
  });
  it('kartnøkkelen skiller avstigning og endestopp', () => {
    expect(src).toMatch(/'\|al' \+ \(_anbLinje \? _anbLinje\.length \+ ':' \+ \(_anbMål\.avstigning \? 'a' : 'e'\) \+ _anbMål\.name : '-'\)/);
  });
});
