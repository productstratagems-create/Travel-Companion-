// v1.218.743 — lunsjegnethet og popularitet som to separate vurderinger, av data vi alt mottar. Manglende data er «ukjent», aldri «lav».
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { lunsjVurdering, lunsjFakta } from '../src/pakker/lunsjVurdering.js';
import { parseOverpassElements, mergePlaces } from '../src/api/places.js';

const MAN_12 = new Date('2026-01-05T11:00:00Z');   // mandag 12:00 norsk tid
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(MAN_12); });
afterEach(() => vi.useRealTimers());
const v = (s, o = {}) => lunsjVurdering(s, { ankomst: MAN_12, ...o });

describe('lunsjegnethet', () => {
  it('serverer lunsj + kjøkken åpent → høy', () => {
    const r = v({ lunch: true, kitchenHours: 'Mo-Fr 11:00-20:00' });
    expect(r.lunsjegnet.nivå).toBe('høy');
    expect(r.lunsjegnet.belegg).toEqual(expect.arrayContaining(['serverer lunsj', 'kjøkkenet er åpent']));
  });
  it('lite ukjent sted med lunsjtilbud er egnet selv uten popularitetstegn', () => {
    const r = v({ lunch: true });
    expect(r.lunsjegnet.nivå).toBe('middels'); expect(r.popularitet.nivå).toBe('ukjent');
  });
  it('åpent, men kjøkkenet stengt → lav, med årsak', () => {
    const r = v({ rawHours: 'Mo-Su 10:00-23:00', kitchenHours: 'Mo-Su 17:00-21:00', lunch: true });
    expect(r.lunsjegnet.nivå).toBe('lav'); expect(r.lunsjegnet.belegg).toContain('kjøkkenet er stengt ved ankomst');
  });
  it('eksplisitt lunch=no → lav; manglende data → ukjent, ikke lav', () => {
    expect(v({ lunch: false }).lunsjegnet.nivå).toBe('lav');
    expect(v({}).lunsjegnet.nivå).toBe('ukjent'); expect(v({}).sikkerhet).toBe('lav');
  });
});

describe('popularitet er en annen vurdering enn lunsjegnethet', () => {
  it('populært sted uten dokumentert lunsjtilbud: popularitet noe, lunsjegnethet ukjent', () => {
    const r = v({ capacity: 120, reservation: true, menuUrl: 'https://x.no/meny', sources: 2 });
    expect(r.popularitet.nivå).toBe('noe'); expect(r.lunsjegnet.nivå).not.toBe('høy');
    expect(r.lunsjegnet.belegg.join()).not.toMatch(/kapasitet|reserv/);
  });
  it('mange vurderinger med lav snitt: sterkt popularitetstegn, snittet står for seg og løfter ikke lunsjegnethet', () => {
    const r = v({ vurderinger: { antall: 900, snitt: 2.1 } });
    expect(r.popularitet.nivå).toBe('sterk'); expect(r.popularitet.belegg.join()).toMatch(/2,1/); expect(r.lunsjegnet.nivå).toBe('ukjent');
  });
  it('få vurderinger med høy snitt blir ikke «sterk»', () => {
    expect(v({ vurderinger: { antall: 4, snitt: 5 } }).popularitet.nivå).toBe('begrenset');
  });
  it('ingen tall er konstruert: resultatet har ingen score', () => {
    expect(JSON.stringify(v({ lunch: true, capacity: 80 }))).not.toMatch(/score|poeng|stjerne/i);
  });
  it('gammel check_date nedgraderer sikkerheten og nevnes', () => {
    const ny = v({ lunch: true, kitchenHours: 'Mo-Fr 11:00-20:00', capacity: 40, reservation: true, sjekket: '2026-01-01' }),
      gammel = v({ lunch: true, kitchenHours: 'Mo-Fr 11:00-20:00', capacity: 40, reservation: true, sjekket: '2018-03-01' });
    expect(ny.sikkerhet).toBe('høy'); expect(gammel.sikkerhet).not.toBe('høy'); expect(gammel.lunsjegnet.belegg.join()).toMatch(/2018/);
  });
});

describe('lunsjFakta: inntil tre korte opplysninger, ærlig om det vi ikke vet', () => {
  const f = (s, o) => lunsjFakta(s, { ankomst: MAN_12, ...o });
  it('rekkefølge og tak på tre', () => {
    expect(f({ lunch: true, kitchenHours: 'Mo-Fr 11:00-20:00', outdoor: true, reservation: true })).toEqual(['Serverer lunsj', 'Kjøkkenet er åpent til 20:00', 'Har uteservering']);
  });
  it('kjøkken stengt sies, ikke skjules', () => {
    expect(f({ kitchenHours: 'Mo-Su 17:00-21:00' })).toContain('Kjøkkenet er stengt når du kommer');
  });
  it('nesten ingen data → én ærlig linje; ingen «dårlig»', () => {
    expect(f({})).toEqual(['Begrenset informasjon tilgjengelig']);
  });
  it('ingen stjerner, ingen popularitetspåstand, ingen «travelt»', () => {
    expect(f({ capacity: 200, sources: 3, menuUrl: 'x', reservation: true }).join(' ')).not.toMatch(/★|populær|travelt|full|best/i);
  });
});

describe('OSM-feltene leses fra begge kilder og slås sammen', () => {
  const el = (id, tags, lat = 63.43) => ({ type: 'node', id, lat, lon: 10.4, tags: { name: 'Kafé Nord', amenity: 'cafe', ...tags } });
  it('Overpass: lunch, kjøkkentid, kapasitet, reservasjon, meny, sjekket', () => {
    const [p] = parseOverpassElements([el(1, { lunch: 'yes', 'opening_hours:kitchen': 'Mo-Fr 11:00-15:00', capacity: '60', indoor_seating: 'yes', reservation: 'recommended', 'website:menu': 'https://nord.no/meny', check_date: '2025-06-01', brand: 'Nord' })], 63.43, 10.4);
    expect(p).toMatchObject({ lunch: true, kitchenHours: 'Mo-Fr 11:00-15:00', capacity: 60, indoorSeating: true, reservation: true, menuUrl: 'https://nord.no/meny', sjekket: '2025-06-01', brand: 'Nord' });
  });
  it('ukjente/ugyldige verdier blir null, ikke «nei»', () => {
    const [p] = parseOverpassElements([el(2, { capacity: 'mange', reservation: 'no' })], 63.43, 10.4);
    expect(p.capacity).toBeNull(); expect(p.lunch).toBeNull(); expect(p.reservation).toBe(false);
  });
  it('lunch=no er «serverer ikke» (false), lunch:buffet er «ja»', () => {
    const [a, b] = parseOverpassElements([el(3, { lunch: 'no' }), el(4, { 'lunch:buffet': 'yes' }, 63.5)], 63.43, 10.4);
    expect(a.lunch).toBe(false); expect(b.lunch).toBe(true);
  });
  it('duplikater fra to kilder: feltene fylles fra den som har dem', () => {
    const a = { name: 'Kafé Nord', _norm: 'kafenord', lat: 63.43, lon: 10.4, dist: 50, osmId: 'n/1', lunch: null }, b = { ...a, osmId: 'n/1', lunch: true, capacity: 60, kitchenHours: 'Mo-Fr 11:00-15:00' };
    const [m] = mergePlaces([[a], [b]]); expect(mergePlaces([[a], [b]])).toHaveLength(1);
    expect(m).toMatchObject({ lunch: true, capacity: 60, kitchenHours: 'Mo-Fr 11:00-15:00', sources: 2 });
  });
});

describe('gjennom profil og ark', () => {
  it('planlegg.profilFra bærer de nye feltene; matSted gir «hvorfor»', () => {
    const s = readFileSync('src/pakker/planlegg.js', 'utf8'), t = readFileSync('src/pakker/turmodell.js', 'utf8'), m = readFileSync('src/views/utflukt/matark.js', 'utf8');
    expect(s).toMatch(/p\.lunsj = /); expect(s).toMatch(/p\.kjøkkentid = /);
    expect(t).toMatch(/lunsjFakta\(/); expect(m).toMatch(/s\.hvorfor/);
  });
});
