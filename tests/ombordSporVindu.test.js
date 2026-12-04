// Sporet for «hvilken tur er du om bord på»: de siste minuttene (posTrail alene er for kort ved tett fikstakt).
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapIcons.js', () => ({ makeStopIcon: vi.fn(), makeVehicleIcon: vi.fn(), makeRouteStopIcon: vi.fn(), mapHalo: vi.fn(), sideVehicleSvg: () => '', SIDE_VEHICLE_MAX_PX: 30 }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: vi.fn() }));
vi.mock('../src/views/spectate.js', () => ({ closeSpectatePanel: vi.fn() }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
import { ombordKandidater } from '../src/views/auto.js';
import { ombord, OMBORD_MIN_SPENN_MS } from '../src/api/ombord.js';
import { sporVindu, SPOR_VINDU_MS, pushFix, pushLang } from '../src/trail.js';

const T0 = Date.UTC(2026, 10, 2, 7, 0, 0), S = 1000, LAT = 59.9, lon = m => 10.70 + m / 55_800;
const kallFor = (fart) => { const stopp = [0, 1, 2, 3, 4, 5, 6].map(i => { const t = new Date(T0 + (i * 600 / fart) * S).toISOString(); return { quay: { latitude: LAT, longitude: lon(i * 600), publicCode: '1', stopPlace: { id: 'S' + i, name: 'Stopp ' + i } }, aimedArrivalTime: t, expectedArrivalTime: t, aimedDepartureTime: t, expectedDepartureTime: t }; });
  return [{ cancellation: false, destinationDisplay: { frontText: 'X' }, expectedDepartureTime: stopp[0].expectedDepartureTime, serviceJourney: { id: 'J37', line: { publicCode: '37', presentation: { colour: 'e60000' } }, estimatedCalls: stopp } }]; };
/** Et 1 Hz-spor langs ruta med gitt fart fra sekund `fra` til `til`; trail/lang bygges slik geo.js gjør (pushFix/pushLang). */
const kjør = (fart, fra, til) => { let trail = [], lang = []; for (let t = fra; t <= til; t++) { const f = { lat: LAT, lon: lon(fart * t), at: T0 + t * S, acc: 8 }; trail = pushFix(trail, f); lang = pushLang(lang, f); } return { trail, lang }; };

describe('sporVindu (ren)', () => {
  it('slår sammen glisset lang spor og tett nylig spor: tidsordnet, uten duplikater, bare siste SPOR_VINDU_MS', () => {
    const { trail, lang } = kjør(10, 0, 300), nå = T0 + 300 * S, v = sporVindu(trail, lang, nå);
    expect(v.every((f, i) => i === 0 || f.at > v[i - 1].at)).toBe(true); expect(v.every(f => nå - f.at <= SPOR_VINDU_MS && f.at <= nå)).toBe(true); expect(v.length).toBeGreaterThan(trail.length); expect(v.at(-1).at).toBe(nå);
    expect(v.at(-1).at - v[0].at).toBeGreaterThanOrEqual(120 * S); expect(SPOR_VINDU_MS).toBe(150_000);
  });
  it('tåler tomt, ugyldig og fikser fra fremtiden; bare lang eller bare trail fungerer; smalere vindu kutter', () => {
    expect(sporVindu(null, null, T0)).toEqual([]); expect(sporVindu([{ lat: 1, lon: 1 }, null, { lat: NaN, lon: 1, at: 5 }], [], T0)).toEqual([]);
    const f = (t) => ({ lat: 1, lon: 1, at: T0 + t * S }); expect(sporVindu([f(0), f(10), f(20)], [], T0 + 10 * S).map(x => x.at - T0)).toEqual([0, 10 * S]);   // 20 s er «fremtid»
    expect(sporVindu([], [f(0), f(30)], T0 + 30 * S).length).toBe(2); expect(sporVindu([f(0), f(100)], [], T0 + 100 * S, 50 * S).map(x => x.at - T0)).toEqual([100 * S]);
    expect(sporVindu([f(5)], [f(5)], T0 + 5 * S)).toHaveLength(1);   // duplikat på samme tidspunkt
  });
});

describe('FØR/ETTER: 1 Hz buss langs ruta', () => {
  const { trail, lang } = kjør(10, 0, 240), nå = T0 + 240 * S, kall = kallFor(10);
  it('FØR: posTrail alene (12 fikser ≈ 11 s) er for kort for dommen — «kort-spor», selv om du sitter på bussen', () => {
    expect(trail.length).toBe(12); expect(trail.at(-1).at - trail[0].at).toBeLessThan(OMBORD_MIN_SPENN_MS);
    const d = ombord({ spor: trail, fartMS: 10, kandidater: ombordKandidater(kall, trail) }); expect(d.kind).toBe('vet-ikke'); expect(d.grunn).toBe('kort-spor');
  });
  it('ETTER: de siste minuttene gir «ombord» på riktig linje', () => {
    const spor = sporVindu(trail, lang, nå), d = ombord({ spor, fartMS: 10, kandidater: ombordKandidater(kall, spor) });
    expect(d.kind).toBe('ombord'); expect(d.kandidater[0].linje).toBe('37');
  });
  it('en som GÅR gjør ikke at vinduet sier «ombord» (fart under terskelen)', () => {
    const g = kjør(1.4, 0, 240), spor = sporVindu(g.trail, g.lang, T0 + 240 * S), d = ombord({ spor, fartMS: 1.4, kandidater: ombordKandidater(kall, spor) }); expect(d.kind).toBe('vet-ikke'); expect(d.grunn).toBe('går');
  });
  it('en som sitter på en ANNEN tur (ikke langs denne ruta) får ikke «ombord» på denne', () => {
    let tr = [], la = []; for (let t = 0; t <= 240; t++) { const f = { lat: LAT + 0.004, lon: lon(10 * t), at: T0 + t * S, acc: 8 }; tr = pushFix(tr, f); la = pushLang(la, f); }
    const spor = sporVindu(tr, la, T0 + 240 * S); expect(ombord({ spor, fartMS: 10, kandidater: ombordKandidater(kall, spor) }).kind).not.toBe('ombord');
  });
});

describe('Auto-reise bruker vinduet', () => {
  it('både dommen og låsen leser sporVindu (ikke bare posTrail)', () => {
    const a = fs.readFileSync('src/views/auto.js', 'utf8'); expect(a).toMatch(/const spor = sporVindu\(state\.posTrail, state\.posTrailLang, nå\)/); expect(a).toMatch(/const sp = sporVindu\(state\.posTrail, state\.posTrailLang, nå\)/);
    const fn = a.slice(a.indexOf('function _påLinjaMedLåsRå('), a.indexOf('export function lærAvstigning(')); expect(fn).not.toMatch(/state\.posTrail \|\| \[\]/);
  });
});
