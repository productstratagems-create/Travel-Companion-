// Flyplass som reisemål, steg 1 (v1.218.556): flyplassdata og ÉN felles «mot et punkt»-regel (centreward bruker den også).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FLYPLASSER, nærmesteFlyplass, FLY_MAKS_KM, AT_FLY_KM, FLY_MIN_GEVINST_KM, FLY_NÆR_KM, retningMotFlyplass } from '../src/api/flyplasser.js';
import { retningMotPunkt, centreward, kmTo, CENTRE_MAX_KM, AT_CENTRE_KM, MIN_GAIN_KM } from '../src/api/centre.js';

describe('FLYPLASSER (hele landet)', () => {
  it('Avinors flyplasser med rutetrafikk: minst 40, unike koder og navn', () => {
    expect(FLYPLASSER.length).toBeGreaterThanOrEqual(40);
    expect(new Set(FLYPLASSER.map(f => f.kode)).size).toBe(FLYPLASSER.length);
    expect(new Set(FLYPLASSER.map(f => f.navn)).size).toBe(FLYPLASSER.length);
    for (const f of FLYPLASSER) expect(f.kode).toMatch(/^[A-Z]{3}$/);
  });
  it('alle ligger i Norge, og ingen to ligger tettere enn 5 km', () => {
    for (const f of FLYPLASSER) { expect(f.lat).toBeGreaterThan(57.9); expect(f.lat).toBeLessThan(71.3); expect(f.lon).toBeGreaterThan(4.5); expect(f.lon).toBeLessThan(31.5); }
    for (let i = 0; i < FLYPLASSER.length; i++) for (let j = i + 1; j < FLYPLASSER.length; j++) expect(kmTo(FLYPLASSER[i], FLYPLASSER[j])).toBeGreaterThan(5);
  });
  it('de store er med (OSL, BGO, TRD, SVG, BOO, TOS, KRS, AES) — og småstedene i nord og vest', () => {
    const k = new Set(FLYPLASSER.map(f => f.kode));
    for (const x of ['OSL', 'BGO', 'TRD', 'SVG', 'BOO', 'TOS', 'KRS', 'AES', 'HAU', 'MOL', 'KKN', 'ALF', 'SOG', 'RRS', 'RET']) expect(k.has(x)).toBe(true);
  });
});
describe('stoppId', () => {
  it('enten null eller en NSR-stoppested-id; ingen duplikater', () => {
    const ider = FLYPLASSER.map(f => f.stoppId).filter(Boolean);
    for (const i of ider) expect(i).toMatch(/^NSR:StopPlace:\d+$/);
    expect(new Set(ider).size).toBe(ider.length);
    expect(ider.length).toBe(FLYPLASSER.length);   // 47 av 47: stoppested med kategorien airport (v1.218.561)
    expect(FLYPLASSER.find(f => f.kode === 'BGO').stoppId).toBe('NSR:StopPlace:58536');   // ikke helikopterterminalen (60553)
    expect(FLYPLASSER.find(f => f.kode === 'OSL').stoppId).toBe('NSR:StopPlace:58211');
  });
  it('Honningsvåg og Farsund ligger ved Enturs stoppested (kontrollert mot Entur)', () => {
    expect(kmTo(FLYPLASSER.find(f => f.kode === 'HVG'), { lat: 71.008737, lon: 25.977296 })).toBeLessThan(0.1);
    expect(kmTo(FLYPLASSER.find(f => f.kode === 'FAN'), { lat: 58.112505, lon: 6.613094 })).toBeLessThan(0.1);
  });
});
describe('nærmesteFlyplass', () => {
  it('Mortensrud → Gardermoen; Bergen sentrum → Flesland; Sogndal sentrum → Haukåsen', () => {
    expect(nærmesteFlyplass({ lat: 59.8267, lon: 10.8503 }).kode).toBe('OSL');
    expect(nærmesteFlyplass({ lat: 60.3913, lon: 5.3221 }).kode).toBe('BGO');
    expect(nærmesteFlyplass({ lat: 61.2296, lon: 7.1004 }).kode).toBe('SOG');
  });
  it('null utenfor radius eller uten posisjon', () => {
    expect(FLY_MAKS_KM).toBe(150);
    expect(nærmesteFlyplass({ lat: 68.9, lon: 12.0 }, 5)).toBeNull();   // radius 5 km: ingenting
    expect(nærmesteFlyplass(null)).toBeNull(); expect(nærmesteFlyplass({ lat: NaN, lon: 1 })).toBeNull();
  });
});
describe('retningMotPunkt: én regel', () => {
  const her = { lat: 59.80, lon: 10.80 };
  const P = { lat: 60.19, lon: 11.10 };   // Gardermoen
  const stopper = [{ lat: 59.9, lon: 10.9 }, { lat: 60.05, lon: 11.0 }, { lat: 60.19, lon: 11.10 }];
  it('mot når reisen kommer minst gevinsten nærmere; fra når den ender lenger unna; ellers null', () => {
    expect(retningMotPunkt(her, stopper, P, { maks: FLY_MAKS_KM, framme: AT_FLY_KM, gevinst: FLY_MIN_GEVINST_KM })).toBe('mot');
    expect(retningMotPunkt(her, [{ lat: 59.7, lon: 10.7 }, { lat: 59.5, lon: 10.5 }], P, { maks: FLY_MAKS_KM, framme: AT_FLY_KM, gevinst: FLY_MIN_GEVINST_KM })).toBe('fra');
    expect(retningMotPunkt(her, [{ lat: 59.801, lon: 10.801 }], P, { maks: FLY_MAKS_KM, framme: AT_FLY_KM, gevinst: FLY_MIN_GEVINST_KM })).toBeNull();
    expect(retningMotPunkt(her, [], P)).toBeNull();
    expect(retningMotPunkt({ lat: 60.19, lon: 11.10 }, stopper, P, { maks: FLY_MAKS_KM, framme: AT_FLY_KM })).toBeNull();   // allerede framme
  });
  it('utenfor radiusen vet appen ikke noe å si (null), også når reisen kommer nærmere', () => {
    const langt = { lat: 61.5, lon: 11.1 }, P2 = { lat: 60.1939, lon: 11.1004 };   // ca. 145 km nord for Gardermoen
    const nær = [{ lat: 61.3, lon: 11.1 }, { lat: 61.0, lon: 11.1 }];
    expect(retningMotPunkt(langt, nær, P2, { maks: 150, framme: 2, gevinst: 1.2 })).toBe('mot');
    expect(retningMotPunkt(langt, nær, P2, { maks: 100, framme: 2, gevinst: 1.2 })).toBeNull();
    expect(retningMotPunkt(langt, nær, P2)).toBeNull();   // standard = sentrumsradius 40 km
  });
  it('standardgrensene er sentrumsreglene (centreward uendret)', () => {
    expect([CENTRE_MAX_KM, AT_CENTRE_KM, MIN_GAIN_KM]).toEqual([40, 1.5, 1.2]);
    const mortensrud = { lat: 59.8267, lon: 10.8503 };
    expect(centreward(mortensrud, [{ lat: 59.8786, lon: 10.8497 }, { lat: 59.9106, lon: 10.7506 }])).toBe('mot');
    expect(retningMotPunkt(mortensrud, [{ lat: 59.9106, lon: 10.7506 }], { lat: 59.9106, lon: 10.7506 })).toBe('mot');
  });
  it('centre.js har den ene regelen; flyplasser.js dublerer den ikke', () => {
    const c = fs.readFileSync('src/api/centre.js', 'utf8'), f = fs.readFileSync('src/api/flyplasser.js', 'utf8');
    expect(c).toMatch(/export function retningMotPunkt\(/); expect(c).toMatch(/_retningMot\(from, stops, S\) \{ return retningMotPunkt\(from, stops, S\); \}|retningMotPunkt\(from, stops, S\)/);
    expect(f).toContain("import { kmTo, retningMotPunkt } from './centre.js'"); expect(f).not.toMatch(/Math\.min\(\.\.\.ds\)/);
  });
});
describe('sjekkskriptet', () => {
  const skript = fs.readFileSync('scripts/sjekk-flyplasser.mjs', 'utf8');
  it('lister avvik > 1 km og manglende treff, og gir exit-kode 1', () => {
    expect(skript).toContain('nær.km > 1'); expect(skript).toContain('if (avvik) process.exitCode = 1;'); expect(skript).toContain("import { FLYPLASSER } from '../src/api/flyplasser.js'");
  });
});

describe('retningMotFlyplass: går dit, ikke bare nærmere', () => {
  const osl = FLYPLASSER.find(f => f.kode === 'OSL'), her = { lat: 59.8494, lon: 10.8296 };   // Mortensrud
  it('mot Oslo S (nærmere, men 35 km igjen): null; helt til flyplassen: mot; stopper 4 km før: mot; stopper 8 km før: null', () => {
    expect(FLY_NÆR_KM).toBe(5);
    expect(retningMotFlyplass(her, [{ lat: 59.9110, lon: 10.7500 }], osl)).toBeNull();
    expect(retningMotFlyplass(her, [{ lat: 59.9110, lon: 10.7500 }, { lat: osl.lat, lon: osl.lon }], osl)).toBe('mot');
    expect(retningMotFlyplass(her, [{ lat: osl.lat - 0.036, lon: osl.lon }], osl)).toBe('mot');   // ca. 4 km
    expect(retningMotFlyplass(her, [{ lat: osl.lat - 0.072, lon: osl.lon }], osl)).toBeNull();     // ca. 8 km
  });
  it('bort fra flyplassen er fortsatt «fra»', () => { expect(retningMotFlyplass(her, [{ lat: 59.7, lon: 10.8 }], osl)).toBe('fra'); });
});
