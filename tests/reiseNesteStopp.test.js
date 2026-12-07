// Del B: en startet reise uten lås på turen viser turens neste stopp (etter rutetid), ikke «nærmeste stopp» (stoppet nærmest deg).
import { describe, it, expect, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapIcons.js', () => ({ makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(), mapHalo: vi.fn(), sideVehicleSvg: () => '', SIDE_VEHICLE_MAX_PX: 30 }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
const { reiseNesteStopp, reiseNesteHtml } = await import('../src/views/auto.js');

const T0 = Date.parse('2026-12-07T08:00:00Z'), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString();
const st = (navn, m) => ({ quay: { stopPlace: { name: navn, latitude: 59.9, longitude: 10.8 } }, aimedArrivalTime: iso(m), expectedArrivalTime: iso(m), aimedDepartureTime: iso(m), expectedDepartureTime: iso(m) });
const jny = () => ({ dest: 'Jernbanetorget', legs: [{ stops: [st('Helsfyr', -2), st('Grønland', 3), st('Jernbanetorget', 5)] }] });

describe('reiseNesteStopp', () => {
  it('turens første stopp etter nå, fra reisens egen etappe', () => {
    expect(reiseNesteStopp(jny(), T0)).toMatchObject({ navn: 'Grønland', at: T0 + 3 * MIN });
    expect(reiseNesteStopp(jny(), T0 + 4 * MIN).navn).toBe('Jernbanetorget');
  });
  it('null uten reise, uten stopp eller etter siste stopp', () => {
    expect(reiseNesteStopp(null, T0)).toBeNull(); expect(reiseNesteStopp({ legs: [{ stops: [] }] }, T0)).toBeNull(); expect(reiseNesteStopp(jny(), T0 + 10 * MIN)).toBeNull();
  });
  it('raden sier «neste stopp», klokkeslett og «etter rutetid» – aldri «nærmeste»', () => {
    const h = reiseNesteHtml({ navn: 'Grønland', at: T0 + 3 * MIN }, T0);
    expect(h).toContain('neste stopp</span> <b>Grønland</b>'); expect(h).toContain('etter rutetid'); expect(h).not.toMatch(/nærmeste/);
    expect(reiseNesteHtml({ navn: 'X', at: T0 + 10000 }, T0)).toContain(' · nå ·'); expect(reiseNesteHtml(null, T0)).toBe('');
  });
});
