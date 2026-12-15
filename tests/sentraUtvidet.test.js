// Flere sentra: A+B-byer, lokale sentra for satellitter, Oslo som område (v1.218.539).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SENTRA, sentrumFor, centreward, kmTo, avstandTilSentrum, CENTRE_MAX_KM } from '../src/api/centre.js';

// Forskyv `km` fra S, bort fra nærmeste andre sentrum (ellers nord): tette byer (Porsgrunn/Skien, Ski/Ås) skal ikke måles mot naboen.
const bortFra = S => {   // peilingen (av 16) som gir størst minsteavstand til alle ANDRE sentra 6,6 km ut: «bort» er bort fra storbyen og naboene, ikke bare nærmeste
  let beste = [1, 0], lengst = -1;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, dy = Math.cos(a), dx = Math.sin(a);
    const p = { lat: S.lat + dy * 6.6 / 111.2, lon: S.lon + dx * 6.6 / (111.2 * Math.cos(S.lat * Math.PI / 180)) };
    let min = Infinity; for (const o of SENTRA) if (o !== S) min = Math.min(min, avstandTilSentrum(p, o));
    if (S.storby) min = Math.min(min, avstandTilSentrum(p, SENTRA.find(x => x.by === S.storby)) - avstandTilSentrum(S, SENTRA.find(x => x.by === S.storby)));   // bort fra storbyen også (v1.218.540)
    if (min > lengst) { lengst = min; beste = [dy, dx]; }
  }
  return beste;
};
const nord = (p, km) => { const S = SENTRA.find(s => s.lat === p.lat && s.lon === p.lon) || p; const [dy, dx] = SENTRA.includes(S) ? bortFra(S) : [1, 0]; return { lat: p.lat + dy * km / 111.2, lon: p.lon + dx * km / (111.2 * Math.cos(p.lat * Math.PI / 180)) }; };
const finn = by => SENTRA.find(s => s.by === by);
const NYE_A = ['Sandnes', 'Sarpsborg', 'Skien', 'Porsgrunn', 'Sandefjord', 'Larvik', 'Moss', 'Halden', 'Arendal', 'Kongsberg', 'Hønefoss', 'Elverum', 'Kongsvinger', 'Steinkjer', 'Stjørdal', 'Kristiansund', 'Narvik', 'Mo i Rana', 'Hammerfest', 'Kirkenes'];
const NYE_B = ['Horten', 'Notodden', 'Kragerø', 'Grimstad', 'Mandal', 'Flekkefjord', 'Egersund', 'Bryne', 'Kopervik', 'Leirvik', 'Voss', 'Førde', 'Florø', 'Sogndal', 'Ulsteinvik', 'Volda', 'Namsos', 'Levanger', 'Verdal', 'Orkanger', 'Røros', 'Otta', 'Brumunddal', 'Raufoss', 'Svolvær', 'Sortland', 'Mosjøen', 'Vadsø'];
const SATELLITTER = ['Lillestrøm', 'Sandvika', 'Asker', 'Ski', 'Ås', 'Drøbak', 'Jessheim', 'Os', 'Straume', 'Knarvik', 'Ålgård'];

describe('listen', () => {
  it('alle navngitte steder finnes, uten duplikater, innenfor Norge og med fornuftig radius', () => {
    for (const by of [...NYE_A, ...NYE_B, ...SATELLITTER]) expect(finn(by), by).toBeTruthy();
    const navn = SENTRA.map(s => s.by); expect(new Set(navn).size).toBe(navn.length);
    for (const s of SENTRA) {
      expect(s.lat).toBeGreaterThan(57.9); expect(s.lat).toBeLessThan(71.3); expect(s.lon).toBeGreaterThan(4.4); expect(s.lon).toBeLessThan(31.2);
      expect(s.km || CENTRE_MAX_KM).toBeLessThanOrEqual(CENTRE_MAX_KM); expect(s.km || CENTRE_MAX_KM).toBeGreaterThanOrEqual(4);
    }
  });
  it('satellitter har liten radius (≤ 8 km); tettsteder ≤ 7 km; byer ≤ 15 km', () => {
    for (const by of SATELLITTER) expect(finn(by).km).toBeLessThanOrEqual(8);
    for (const by of NYE_B) expect(finn(by).km).toBeLessThanOrEqual(7);
    for (const by of NYE_A) expect(finn(by).km).toBeLessThanOrEqual(15);
  });
});

describe('hvert sted (hele dekningsområdet)', () => {
  for (const S of SENTRA) {
    it(S.by + ': sentrumFor, «mot» inn mot sentrum og «fra» bort', () => {
      expect(sentrumFor({ lat: S.lat, lon: S.lon }).by).toBe(S.by);
      const ute = nord(S, 3.5), midt = nord(S, 1.9);
      const inn = centreward(ute, [midt, { lat: S.lat, lon: S.lon }]);
      const bort = centreward({ lat: S.lat, lon: S.lon }, [midt, ute]);   // fra selve sentrum: ingen retning (du er der)
      expect(inn, S.by + ' inn').toBe('mot'); expect(bort).toBe(null);
      expect(centreward(ute, [nord(S, 5.0), nord(S, 6.6)]), S.by + ' bort').toBe('fra');
    });
  }
});

describe('satellitter: lokalt sentrum, lengre ut er det storbyen', () => {
  it('Lillestrøm: et stopp i byen peker mot Lillestrøm, 12 km mot Oslo peker mot Oslo', () => {
    const L = finn('Lillestrøm'), O = finn('Oslo');
    expect(sentrumFor(nord(L, 2.5)).by).toBe('Lillestrøm');
    const mot = { lat: L.lat - 12 / 111.2, lon: L.lon - 0.05 }; expect(kmTo(mot, L)).toBeGreaterThan(8); expect(sentrumFor(mot).by).toBe('Oslo');
    expect(O.by).toBe('Oslo');
  });
  it('en lokalbuss i Lillestrøm som kjører inn mot sentrum er «mot» (lokalt)', () => {
    const L = finn('Lillestrøm'); const fra = { lat: L.lat + 3.2 / 111.2, lon: L.lon + 3.2 / 63 };   // ca. 4,5 km
    expect(centreward(fra, [nord(L, 1.0), { lat: L.lat, lon: L.lon }])).toBe('mot');
  });
  it('Mortensrud er fortsatt Oslo (ikke Ski)', () => { expect(sentrumFor({ lat: 59.8556, lon: 10.8393 }).by).toBe('Oslo'); });
});

describe('Oslo som område', () => {
  const O = finn('Oslo');
  it('har flere ankerpunkter langs Karl Johans gate, og første punkt er det gamle sentrum', () => {
    expect(O.punkter.length).toBeGreaterThanOrEqual(3); expect(O.punkter[0]).toMatchObject({ lat: O.lat, lon: O.lon });
  });
  it('avstandTilSentrum = minste avstand til et anker; ett anker = kmTo (bakoverkompatibelt)', () => {
    const tøyen = { lat: 59.9158, lon: 10.7730 }, nt = O.punkter[O.punkter.length - 1];
    expect(avstandTilSentrum(nt, O)).toBeLessThan(0.05); expect(avstandTilSentrum(tøyen, O)).toBeLessThanOrEqual(kmTo(tøyen, O) + 1e-9);
    const b = finn('Bergen'); const p = { lat: 60.40, lon: 5.34 }; expect(avstandTilSentrum(p, b)).toBeCloseTo(kmTo(p, b), 9);
  });
  it('sentrale vest-stopp er «i sentrum»: Solli plass (0,6 km fra Nationaltheatret, 1,7 km fra Oslo S) får ingen retning (var «mot» med ett punkt); Tøyen og Majorstuen er fortsatt «mot»', () => {
    const solli = { lat: 59.9158, lon: 10.7236 }, tøyen = { lat: 59.9158, lon: 10.7860 }, major = { lat: 59.9298, lon: 10.7135 };
    expect(kmTo(solli, O)).toBeGreaterThan(1.5);                                   // utenfor 1,5 km av det gamle punktet
    expect(centreward(solli, [{ lat: 59.9145, lon: 10.7400 }, { lat: 59.9139, lon: 10.7522 }])).toBe(null);
    expect(centreward(tøyen, [{ lat: 59.9145, lon: 10.7700 }, { lat: 59.9139, lon: 10.7522 }])).toBe('mot');
    expect(centreward(major, [{ lat: 59.9230, lon: 10.7230 }, O.punkter[O.punkter.length - 1]])).toBe('mot');
    expect(centreward({ lat: O.lat, lon: O.lon }, [{ lat: 59.9145, lon: 10.7400 }])).toBe(null);
  });
});

describe('én definisjon av avstand til sentrum', () => {
  it('profil.js og maalModell.js bruker avstandTilSentrum, ikke kmTo(…, S)', () => {
    for (const f of ['src/profil.js', 'src/maalModell.js']) { const s = fs.readFileSync(f, 'utf8'); expect(s).toContain('avstandTilSentrum'); expect(s).not.toMatch(/kmTo\([^)]*,\s*S\)/); }
  });
});
