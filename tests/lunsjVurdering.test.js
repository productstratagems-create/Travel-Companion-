// v1.218.744 — lunsjvurdering v2: kjøkkenet mot HELE stoppet, tre separate vurderinger, ærlig språk, samme grunnlag i valg og tekst.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { lunsjVurdering, lunsjFakta, kjøkkenVedStopp, trygtMenyUrl } from '../src/pakker/lunsjVurdering.js';
import { kontrollrekkefølge } from '../src/pakker/lunsj.js';
import { parseOverpassElements, mergePlaces } from '../src/api/places.js';

const MIN = 60000, KL13 = Date.parse('2026-01-05T12:00:00Z');   // mandag 13:00 norsk tid
const v = (s, o = {}) => lunsjVurdering(s, { ankomstMs: KL13, oppholdMin: 45, ...o });

describe('kjøkkenet mot hele lunsjstoppet, ikke bare ankomsten', () => {
  it('A stenger 13:05 → for tidlig; B stenger 15:00 → hele stoppet; C ukjent → nøytral', () => {
    expect(kjøkkenVedStopp({ kitchenHours: 'Mo-Su 10:00-13:05' }, KL13, 45).status).toBe('stenger_for_tidlig');
    expect(kjøkkenVedStopp({ kitchenHours: 'Mo-Su 10:00-15:00' }, KL13, 45)).toMatchObject({ status: 'åpent_hele_stoppet', til: '15:00' });
    expect(kjøkkenVedStopp({}, KL13, 45).status).toBe('ukjent');
    expect(v({ lunch: true, kitchenHours: 'Mo-Su 10:00-13:05' }).lunsjegnet.nivå).toBe('lav');
    expect(v({ lunch: true, kitchenHours: 'Mo-Su 10:00-15:00' }).lunsjegnet.nivå).toBe('høy');
    expect(v({ lunch: true }).lunsjegnet.nivå).toBe('middels');
  });
  it('kjøkken som åpner kort etter ankomst er ikke «åpent»', () => {
    expect(kjøkkenVedStopp({ kitchenHours: 'Mo-Su 13:15-22:00' }, KL13, 45)).toMatchObject({ status: 'åpner_etter_ankomst', fra: '13:15' });
  });
  it('åpningstid over midnatt', () => {
    const kveld = Date.parse('2026-01-05T22:00:00Z');   // 23:00 norsk tid
    expect(kjøkkenVedStopp({ kitchenHours: 'Mo-Su 18:00-02:00' }, kveld, 45).status).toBe('åpent_hele_stoppet');
  });
  it('opphold endres: samme sted, samme ankomst, lengre stopp → annet utfall', () => {
    const s = { kitchenHours: 'Mo-Su 10:00-14:00' };
    expect(kjøkkenVedStopp(s, KL13, 45).status).toBe('åpent_hele_stoppet'); expect(kjøkkenVedStopp(s, KL13, 90).status).toBe('stenger_for_tidlig');
  });
  it('åpent, men kjøkkentid ukjent: ikke «kjøkken åpent», og heller ikke diskvalifisert', () => {
    const r = v({ rawHours: 'Mo-Su 10:00-23:00' }); expect(r.lunsjegnet.nivå).toBe('ukjent'); expect(r.lunsjegnet.kjøkken.status).toBe('ukjent');
  });
  it('lunch=no → lav; tidsbestemt/ukjent lunch-verdi blir ikke «ja»', () => {
    expect(v({ lunch: false }).lunsjegnet.nivå).toBe('lav');
    const [p] = parseOverpassElements([{ type: 'node', id: 9, lat: 63.4, lon: 10.4, tags: { name: 'X', amenity: 'cafe', lunch: 'Mo-Fr 11:00-14:00' } }], 63.4, 10.4);
    expect(p.lunch).toBeNull();
  });
});

describe('tre vurderinger, ikke en blanding', () => {
  it('kapasitet, reservasjon, nettside og antall kilder gir ikke popularitet (de er datagrunnlag)', () => {
    const r = v({ capacity: 200, reservation: true, menuUrl: 'https://x.no/meny', website: 'https://x.no', sources: 3 });
    expect(r.popularitet.nivå).toBe('ukjent'); expect(r.popularitet.belegg).toEqual([]); expect(r.datagrunnlag.kjent).toEqual(expect.arrayContaining(['sitteplasser', 'reservasjon', 'meny']));
  });
  it('mange vurderinger med lav snitt: sterkt popularitetstegn, snittet står for seg, lunsjegnethet uberørt', () => {
    const r = v({ vurderinger: { antall: 900, snitt: 2.1 } });
    expect(r.popularitet.nivå).toBe('sterk'); expect(r.popularitet.belegg.join()).toMatch(/2,1/); expect(r.lunsjegnet.nivå).toBe('ukjent');
  });
  it('få vurderinger med høy snitt er ikke «sterk»', () => { expect(v({ vurderinger: { antall: 4, snitt: 5 } }).popularitet.nivå).toBe('begrenset'); });
  it('gammel check_date senker datagrunnlaget', () => {
    const felt = { lunch: true, kitchenHours: 'Mo-Su 10:00-15:00', rawHours: 'Mo-Su 10:00-15:00', capacity: 40, reservation: true };
    expect(v({ ...felt, sjekket: '2026-01-01' }).datagrunnlag.nivå).toBe('høy'); expect(v({ ...felt, sjekket: '2018-03-01' }).datagrunnlag.nivå).not.toBe('høy');
  });
  it('ingen score i resultatet', () => { expect(JSON.stringify(v({ lunch: true, capacity: 80 }))).not.toMatch(/score|poeng|stjerne/i); });
});

describe('språket: «Har lunsjtilbud», aldri «Serverer lunsj»', () => {
  const f = (s, o = {}) => lunsjFakta(s, { ankomstMs: KL13, oppholdMin: 45, ...o });
  it('generelt lunsjtilbud sies som tilbud', () => { expect(f({ lunch: true })).toEqual(['Har lunsjtilbud']); });
  it('ingen tekst sier «Serverer lunsj»', () => {
    for (const s of [{ lunch: true }, { lunch: true, kitchenHours: 'Mo-Su 10:00-15:00' }, {}]) expect(f(s).join(' ')).not.toMatch(/Serverer lunsj/);
  });
  it('kjøkken: hele stoppet / for tidlig / åpner etter / stengt', () => {
    expect(f({ kitchenHours: 'Mo-Su 10:00-15:00' })[0]).toBe('Kjøkkenet er åpent hele lunsjstoppet (til 15:00)');
    expect(f({ kitchenHours: 'Mo-Su 10:00-13:05' })[0]).toMatch(/stenger 13:05 – for tidlig/);
    expect(f({ kitchenHours: 'Mo-Su 13:15-22:00' })[0]).toMatch(/åpner 13:15 – etter at du kommer/);
    expect(f({ kitchenHours: 'Mo-Su 17:00-21:00' })[0]).toBe('Kjøkkenet er stengt når du kommer');
  });
  it('tak på tre; tom data → én ærlig linje; ingen popularitetspåstand', () => {
    expect(f({ lunch: true, kitchenHours: 'Mo-Su 10:00-15:00', outdoor: true, reservation: true })).toHaveLength(3);
    expect(f({})).toEqual(['Begrenset informasjon tilgjengelig']);
    expect(f({ capacity: 200, sources: 3, reservation: true }).join(' ')).not.toMatch(/★|populær|travelt|best/i);
  });
  it('meny vises bare som trygg https-lenke, aldri hentet', () => {
    expect(trygtMenyUrl('https://x.no/meny')).toBe(true); expect(trygtMenyUrl('javascript:alert(1)')).toBe(false); expect(trygtMenyUrl('http://x.no')).toBe(false);
    expect(f({ menuUrl: 'javascript:alert(1)' })).toEqual(['Begrenset informasjon tilgjengelig']);
  });
});

describe('rangeringen leser det samme grunnlaget', () => {
  const k = (navn, sted, distM) => ({ sted: { name: navn, ...sted }, områder: [{ id: 'a', type: 'opplevelse', distM }], rawHours: sted.rawHours || null });
  it('innenfor kjent åpningstid: dokumentert kjøkken/lunsj foran bare «åpen»; ukjent nøytral; popularitet teller ikke', () => {
    const r = kontrollrekkefølge([k('Nær og åpen', { rawHours: 'Mo-Su 09:00-22:00' }, 100), k('Fjernere med lunsj', { rawHours: 'Mo-Su 09:00-22:00', lunch: true }, 400),
      k('Stor og populær', { rawHours: 'Mo-Su 09:00-22:00', capacity: 300, vurderinger: { antall: 900, snitt: 4.8 } }, 50)]);
    expect(r.map(x => x.sted.name)).toEqual(['Fjernere med lunsj', 'Stor og populær', 'Nær og åpen']);
  });
  it('kjent åpningstid går fortsatt foran (hovedrekkefølgen er uendret)', () => {
    expect(kontrollrekkefølge([k('Uten tider med lunsj', { lunch: true }, 50), k('Med tider', { rawHours: 'Mo-Su 09:00-22:00' }, 500)]).map(x => x.sted.name)[0]).toBe('Med tider');
  });
  it('kildebinding: planlegg forkaster på kjøkkenet, arket bruker samme modul', () => {
    const p = readFileSync('src/pakker/planlegg.js', 'utf8'), t = readFileSync('src/pakker/turmodell.js', 'utf8');
    expect(p).toMatch(/kjøkkenVedStopp\(L, ank, måltidMin\)/); expect(p).toMatch(/KJØKKEN_STENGER_FØR_MÅLTID_FERDIG/); expect(t).toMatch(/lunsjFakta\(/);
  });
});

describe('OSM-feltene fra begge kilder', () => {
  const el = (id, tags, lat = 63.43) => ({ type: 'node', id, lat, lon: 10.4, tags: { name: 'Kafé Nord', amenity: 'cafe', ...tags } });
  it('Overpass: lunch, kjøkkentid, kapasitet, reservasjon, meny, sjekket', () => {
    const [p] = parseOverpassElements([el(1, { lunch: 'yes', 'opening_hours:kitchen': 'Mo-Fr 11:00-15:00', capacity: '60', indoor_seating: 'yes', reservation: 'recommended', 'website:menu': 'https://nord.no/meny', check_date: '2025-06-01', brand: 'Nord' })], 63.43, 10.4);
    expect(p).toMatchObject({ lunch: true, kitchenHours: 'Mo-Fr 11:00-15:00', capacity: 60, indoorSeating: true, reservation: true, menuUrl: 'https://nord.no/meny', sjekket: '2025-06-01', brand: 'Nord' });
  });
  it('ugyldige verdier blir null (ukjent), lunch=no blir false', () => {
    const [a, b] = parseOverpassElements([el(2, { capacity: 'mange', reservation: 'no' }), el(3, { lunch: 'no' }, 63.5)], 63.43, 10.4);
    expect(a.capacity).toBeNull(); expect(a.lunch).toBeNull(); expect(a.reservation).toBe(false); expect(b.lunch).toBe(false);
  });
  it('duplikater fra to kilder: feltene fylles', () => {
    const a = { name: 'Kafé Nord', _norm: 'kafenord', lat: 63.43, lon: 10.4, dist: 50, osmId: 'n/1', lunch: null }, b = { ...a, lunch: true, capacity: 60, kitchenHours: 'Mo-Fr 11:00-15:00' };
    const m = mergePlaces([[a], [b]]); expect(m).toHaveLength(1); expect(m[0]).toMatchObject({ lunch: true, capacity: 60, kitchenHours: 'Mo-Fr 11:00-15:00', sources: 2 });
  });
});
