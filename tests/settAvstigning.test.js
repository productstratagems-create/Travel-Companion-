// Reise: brukeren velger hvor hen går av. settAvstigning flytter målet på etappen du er i (ikke en ny etappe).
import { describe, it, expect, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapIcons.js', () => ({ makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(), mapHalo: vi.fn(), sideVehicleSvg: () => '', SIDE_VEHICLE_MAX_PX: 30 }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
const { settAvstigning } = await import('../src/journey.js');

const iso = m => new Date(Date.UTC(2026, 10, 18, 15, m)).toISOString();
const META = { journeyId: 'SJ2', lineCode: '2', lineBg: '#EC700C', mode: 'metro', dest: 'Ellingsrudåsen',
  calls: [['Tøyen', 0], ['Helsfyr', 4], ['Hellerud', 8], ['Tveita', 10], ['Furuset', 16], ['Ellingsrudåsen', 20]]
    .map(([name, m], i) => ({ name, lat: 59.9 + i / 100, lon: 10.8, quay: 'k' + i, aimed: iso(m), expected: iso(m) })) };
const JNY = () => ({ dest: 'Ellingsrudåsen', arrival: { time: iso(20), clk: '' }, _toLat: 1, _toLon: 2,
  legs: [{ journeyId: 'SJ2', lineCode: '2', fromStation: 'Tøyen', toStation: 'Ellingsrudåsen', stops: [] }] });

describe('settAvstigning', () => {
  it('flytter målet, ankomsten og koordinatene – på samme etappe', () => {
    const j = JNY();
    expect(settAvstigning(j, META, 3)).toBe(true);
    expect(j.legs.length).toBe(1);
    expect(j.dest).toBe('Tveita');
    expect(j.legs[0].toStation).toBe('Tveita');
    expect(j.legs[0].fromStation).toBe('Tøyen');
    expect(j.arrival.time).toBe(iso(10));
    expect(j._toLat).toBeCloseTo(59.93);
    expect(j.arrQuay).toBe('k3');
    expect(j.legs[0].arrTime.time).toBe(iso(10));
  });
  it('nekter feil tur, mål ikke etter påstigning, og ukjent indeks', () => {
    const j = JNY();
    expect(settAvstigning(j, { ...META, journeyId: 'ANNEN' }, 3)).toBe(false);
    expect(settAvstigning(j, META, 0)).toBe(false);
    expect(settAvstigning(j, META, 99)).toBe(false);
    expect(settAvstigning(null, META, 3)).toBe(false);
    expect(j.dest).toBe('Ellingsrudåsen');
  });
});

const { velgMålIdx } = await import('../src/journey.js');
describe('velgMålIdx: én definisjon for Auto-reise og Reise', () => {
  it('valgt stopp → vanemål → endestopp; aldri påstigningsstoppet', () => {
    expect(velgMålIdx(META, 'Hellerud', 'Furuset')).toBe(2);
    expect(velgMålIdx(META, null, 'Furuset')).toBe(4);
    expect(velgMålIdx(META, null, null)).toBe(5);
    expect(velgMålIdx(META, 'Tøyen', null)).toBe(5);
    expect(velgMålIdx(META, 'finnes ikke', 'finnes heller ikke')).toBe(5);
    expect(velgMålIdx({ calls: [META.calls[0]] }, null, null)).toBe(-1);
  });
  it('begge kallere bruker den (ingen egen kopi av «vanemål ellers endestopp»)', async () => {
    const fs = await import('node:fs');
    for (const f of ['src/views/auto.js', 'src/views/reise/inngang.js']) expect(fs.readFileSync(f, 'utf8'), f).toMatch(/velgMålIdx\(/);
    expect(fs.readFileSync('src/views/auto.js', 'utf8')).not.toMatch(/idx > 0 \? idx : meta\.calls\.length - 1/);
  });
});
