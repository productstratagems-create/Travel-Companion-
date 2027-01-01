// v1.218.826 — gåenavigasjon: instruksjon, gatenavn, avvik, framme, vibrasjon.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { navigasjonTilstand, lesManøvrer, skalVibrere, VIBRER_M } from '../src/gangNavigasjon.js';
import { avstandTilRute } from '../src/gangSteg.js';

const LAT = 59.9, LON = 10.7, dLat = m => m / 111320, dLon = m => m / (111320 * Math.cos(LAT * Math.PI / 180));
// 200 m nord, så 200 m øst (høyresving), så 200 m nord (venstresving). Punkt hver 50 m.
const rute = [];
for (let k = 0; k <= 4; k++) rute.push([LAT + dLat(50 * k), LON]);
for (let k = 1; k <= 4; k++) rute.push([LAT + dLat(200), LON + dLon(50 * k)]);
for (let k = 1; k <= 4; k++) rute.push([LAT + dLat(200 + 50 * k), LON + dLon(200)]);
const på = (nordM, østM = 0) => ({ lat: LAT + dLat(nordM), lon: LON + dLon(østM) });
const mans = [{ type: 1, begin_shape_index: 0 }, { type: 10, begin_shape_index: 4, street_names: ['Munkerudveien'] }, { type: 15, begin_shape_index: 8, street_names: ['Stiveien'] }, { type: 4, begin_shape_index: 12 }];

describe('lesManøvrer', () => {
  it('bare valg: start/mål strykes, side og skarphet fra typen, gatenavn med', () => {
    expect(lesManøvrer(mans)).toEqual([{ i: 4, side: 'høyre', skarp: false, gate: 'Munkerudveien' }, { i: 8, side: 'venstre', skarp: false, gate: 'Stiveien' }]);
    expect(lesManøvrer([{ type: 11, begin_shape_index: 2 }])[0]).toMatchObject({ side: 'høyre', skarp: true });
  });
  it('ukjent form gir tom liste', () => { expect(lesManøvrer(null)).toEqual([]); expect(lesManøvrer([{ type: 10 }])).toEqual([]); });
});

describe('navigasjonTilstand', () => {
  it('REPRODUKSJON: 120 m nord på ruta, med manøvrer → «om 100 m: til høyre» med gatenavn, pil mot høyre', () => {
    const t = navigasjonTilstand({ rute, manøvrer: mans, pos: på(100), kurs: 0, stoppNavn: 'Stoppet' });
    expect(t.fase).toBe('sving'); expect(t.tekst).toBe('om 100 m: til høyre'); expect(t.gate).toBe('Munkerudveien'); expect(t.pilGrader).toBe(90);
    expect(t.m).toBe(100); expect(t.restM).toBeGreaterThan(t.m);
  });
  it('etter første sving: neste er venstre (Stiveien)', () => {
    const t = navigasjonTilstand({ rute, manøvrer: mans, pos: på(200, 100), kurs: 90 });
    expect(t.tekst).toBe('om 100 m: til venstre'); expect(t.gate).toBe('Stiveien'); expect(t.pilGrader).toBe(-90);
  });
  it('uten manøvrer (Entur/korde): svingen leses av geometrien, uten gatenavn', () => {
    const t = navigasjonTilstand({ rute, manøvrer: null, pos: på(100), kurs: 0 });
    expect(t.fase).toBe('sving'); expect(t.tekst).toBe('om 100 m: til høyre'); expect(t.gate).toBe('');
  });
  it('avvik: over 30 m fra ruta', () => { expect(navigasjonTilstand({ rute, manøvrer: mans, pos: på(100, -60), kurs: 0 }).fase).toBe('avvik'); });
  it('rett på ruta uten nær sving (nær kurveløst stykke) → «gå», pil relativt til kursen', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    const t = navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(100), kurs: 90 });
    expect(t.fase).toBe('gå'); expect(t.pilGrader).toBe(-90); expect(t.tekst).toBe('');
  });
  it('framme: under 40 m, med side', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    const t = navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(480), kurs: 0, stoppNavn: 'Kantarellen' });
    expect(t.fase).toBe('framme'); expect(t.tekst).toBe('Kantarellen er rett foran deg');
  });
  it('60 m fra stoppet er ikke «framme» ennå (grensen er 40 m)', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(440), kurs: 0 }).fase).toBe('gå');
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(465), kurs: 0 }).fase).toBe('framme');
  });
  it('ukjent posisjon eller for kort rute → ukjent', () => {
    expect(navigasjonTilstand({ rute, pos: null }).fase).toBe('ukjent'); expect(navigasjonTilstand({ rute: [[1, 1]], pos: på(0) }).fase).toBe('ukjent');
  });
});
describe('vibrasjon', () => {
  const nær = { fase: 'sving', id: 'm4', m: 20 };
  it('én gang per sving, bare når den er nær', () => {
    expect(skalVibrere(nær, null)).toBe('m4'); expect(skalVibrere(nær, 'm4')).toBeNull();
    expect(skalVibrere({ ...nær, m: VIBRER_M + 1 }, null)).toBeNull(); expect(skalVibrere({ fase: 'gå' }, null)).toBeNull();
  });
});
describe('avstandTilRute', () => { it('meter til nærmeste punkt på ruta', () => { expect(Math.round(avstandTilRute(rute, på(100, 30)).d)).toBe(30); expect(avstandTilRute([], på(0))).toBeNull(); }); });
describe('kilde', () => {
  const r = readFileSync('src/api/route.js', 'utf8');
  it('Valhalla spørres på norsk med manøvrer som ikke-tellende felt', () => {
    expect(r).toContain("directions_options: { language: 'nb-NO' }");
    expect(r).toContain("Object.defineProperty(pts, 'manøvrer', { value: man, enumerable: false })");
  });
});
describe('kilde: selected.js', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('stripa bruker navigasjonstilstanden, bare inne i gangvisningen (SVING_PÅ forblir av)', () => {
    expect(s).toContain('navigasjonTilstand({ rute: approachPoints(), manøvrer: approachManøvrer()');
    expect(s).toContain('skalVibrere(t, _gangSistVibrert)');
    expect(s).toContain("'finner ny vei …'");
    expect(readFileSync('src/gangSteg.js', 'utf8')).toContain('export const SVING_PÅ = false;');
  });
  it('sier fra når gatenavn mangler', () => { expect(s).toContain('uten gatenavn'); });
});
