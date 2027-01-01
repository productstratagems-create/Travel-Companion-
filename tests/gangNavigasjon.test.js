// v1.218.826 — gåenavigasjon: instruksjon, gatenavn, avvik, framme, vibrasjon.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { navigasjonTilstand, lesManøvrer, varselFor, trinnFor, avvikSteg, SNU_GRADER, NÅDD_M, alt } from '../src/gangNavigasjon.js';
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
  it('like ved (40–20 m): med side, ikke «framme»', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    const t = navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(470), kurs: 0, stoppNavn: 'Kantarellen' });
    expect(t.fase).toBe('nær'); expect(t.tekst).toBe('Kantarellen er rett foran deg');
  });
  it('60 m fra stoppet er ikke «framme» ennå (grensen er 40 m)', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(440), kurs: 0 }).fase).toBe('gå');
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(465), kurs: 0 }).fase).toBe('nær');
  });
  it('framme først innen 20 m (v1.218.837), også uten rute og uten kurs', () => {
    expect(NÅDD_M).toBe(20); const mål = på(500);
    const f = (m, rute = null) => navigasjonTilstand({ rute, pos: på(500 - m), mål, stoppNavn: 'Kantarellen' });
    expect(f(21).fase).toBe('nær'); expect(f(19).fase).toBe('framme'); expect(f(19).tekst).toBe('Du er framme'); expect(f(21).tekst).toBe('Kantarellen er like ved'); expect(f(60).fase).toBe('ukjent');
  });
  it('målet er stoppet, ikke rutas siste punkt (ruta kan ende på veien utenfor)', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    expect(navigasjonTilstand({ rute: rett, pos: på(495), mål: på(500, 60) }).fase).toBe('gå');
  });
  it('feil vei: «snu deg» også når en sving venter lenger fram, men ikke rett ved svingen', () => {
    expect(navigasjonTilstand({ rute, manøvrer: mans, pos: på(100), kurs: 180 })).toMatchObject({ fase: 'gå', snu: true, tekst: 'snu deg' });
    expect(navigasjonTilstand({ rute, manøvrer: mans, pos: på(100), kurs: 0 }).fase).toBe('sving');
    expect(navigasjonTilstand({ rute, manøvrer: mans, pos: på(180), kurs: 180 }).fase).toBe('sving');
    expect(navigasjonTilstand({ rute, manøvrer: [], pos: på(100), kurs: 180 }).tekst).toBe('snu deg');
  });
  it('et rutepunkt like foran deg snur ikke pila', () => {
    const r = [[LAT, LON], [LAT + dLat(100), LON], [LAT + dLat(100), LON + dLon(3)], [LAT + dLat(500), LON + dLon(3)]];
    expect(Math.abs(navigasjonTilstand({ rute: r, pos: på(99), kurs: 0 }).pilGrader)).toBeLessThan(20);
  });
  it('samme sving varsles ikke om igjen når GPS-en vipper (Set av alle sagte)', () => {
    const sagt = new Set(['m4:snart']); expect(alt(sagt, 'm4:snart')).toBe(true); expect(varselFor({ fase: 'sving', id: 'm4', trinn: 'snart' }, sagt)).toBeNull(); expect(varselFor({ fase: 'sving', id: 'm4', trinn: 'nå' }, sagt)).not.toBeNull();
  });
  it('ukjent posisjon eller for kort rute → ukjent', () => {
    expect(navigasjonTilstand({ rute, pos: null }).fase).toBe('ukjent'); expect(navigasjonTilstand({ rute: [[1, 1]], pos: på(0) }).fase).toBe('ukjent');
  });
});
describe('trinn, varsel, avvik, snu (v1.218.832)', () => {
  it('trinnFor: grenser 10/30/120', () => {
    expect([5, 10, 11, 30, 31, 120, 121].map(trinnFor)).toEqual(['nå', 'nå', 'snart', 'snart', 'forvarsel', 'forvarsel', 'langt']);
    expect(trinnFor(NaN)).toBeNull();
  });
  it('varselFor: ett varsel per sving og trinn, ingen for forvarsel, to pulser for «nå»', () => {
    const snart = { fase: 'sving', id: 'm4', trinn: 'snart' }, nå = { ...snart, trinn: 'nå' };
    expect(varselFor(snart, null)).toEqual({ nøkkel: 'm4:snart', mønster: [60] });
    expect(varselFor(snart, 'm4:snart')).toBeNull();
    expect(varselFor(nå, 'm4:snart')).toEqual({ nøkkel: 'm4:nå', mønster: [60, 80, 60] });
    expect(varselFor({ ...snart, trinn: 'forvarsel' }, null)).toBeNull(); expect(varselFor({ fase: 'gå' }, null)).toBeNull();
  });
  it('avvikSteg: ett avvik er støy, bekreftet etter 2 s over 35 m, nullstilt når du er tilbake', () => {
    let a = avvikSteg(null, 50, 1000); expect(a.bekreftet).toBe(false);
    a = avvikSteg(a, 50, 2500); expect(a.bekreftet).toBe(false);
    a = avvikSteg(a, 50, 3000); expect(a.bekreftet).toBe(true);
    expect(avvikSteg(a, 20, 4000)).toEqual({ siden: null, bekreftet: false });
    expect(avvikSteg(null, 35, 0).bekreftet).toBe(false);   // grensen er «over 35»
  });
  it('navigasjonTilstand: ubekreftet avvik gir ikke «avvik»; bekreftet gjør', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(200, 45), kurs: 0, avvikBekreftet: false }).fase).not.toBe('avvik');
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(200, 45), kurs: 0, avvikBekreftet: true }).fase).toBe('avvik');
  });
  it('snudd feil vei: «snu deg»; riktig vei: tom tekst', () => {
    const rett = [[LAT, LON], [LAT + dLat(500), LON]];
    const feil = navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(200), kurs: 180 });
    expect(feil.fase).toBe('gå'); expect(feil.snu).toBe(true); expect(feil.tekst).toBe('snu deg');
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(200), kurs: 0 }).tekst).toBe('');
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(200), kurs: SNU_GRADER - 20 }).snu).toBe(false);
    expect(navigasjonTilstand({ rute: rett, manøvrer: [], pos: på(200), kurs: 150 }).snu).toBe(true);   // mellom grensene
  });
  it('sving bærer trinnet', () => {
    const t = navigasjonTilstand({ rute, manøvrer: mans, pos: på(0), kurs: 0 });
    expect(t.trinn).toBe(trinnFor(t.m));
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
    expect(s).toContain('navigasjonTilstand({ rute: rutePts, manøvrer: approachManøvrer()');
    expect(s).toContain('varselFor(t, _gangSistVibrert)'); expect(s).toContain('avvikBekreftet: _gangAvvik.bekreftet'); expect(s).toContain('kurs: () => _gangFør ? _gangKurs(hvorErDu())');
    expect(s).toContain("'finner ny vei …'");
    expect(readFileSync('src/gangSteg.js', 'utf8')).toContain('export const SVING_PÅ = false;');
  });
  it('sier fra når gatenavn mangler', () => { expect(s).toContain('uten gatenavn'); });
});

describe('kilde: strupet omruting (v1.218.836)', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('Gangruta sender bekreftet avvik til ensureApproach, nullstiller ved start, og sier fra ved taket', () => {
    expect(s).toContain("{ strupet: _gangFør ? { bekreftetAvvik: !!(_gangAvvik && _gangAvvik.bekreftet) } : null }");
    expect(s).toContain('_gangKompassMeldt = false;\n  nullstillOmruting();');
    expect(s).toContain("omrutingGrense() ? 'fant ikke ny vei · gå mot stoppet' : 'finner ny vei …'");
  });
});
