// Opplevelser og lunsj i kart + kartapp: stedLenke (ren), turmodellens koordinat/kartLenke, og tegnTurKart med sted-fokus. Leaflet og createMap er stubbet.
import { describe, it, expect, vi, beforeEach } from 'vitest';
const kall = { markers: [], fit: [], bounds: [] };
vi.mock('leaflet', () => ({ default: { divIcon: o => o, marker: (ll, o) => ({ addTo: () => { kall.markers.push({ ll, o }); } }), polyline: () => ({ addTo: () => {} }), latLngBounds: pts => { kall.bounds.push(pts); return { pts }; } } }));
vi.mock('../src/ui/map.js', () => ({ createMap: () => ({ fitBounds: (b, o) => { kall.fit.push({ b, o }); }, invalidateSize: () => {} }), fitPadding: () => 8 }));
import { stedLenke } from '../src/pakker/lenker.js';
import { tegnTurKart } from '../src/views/utflukt/kart.js';

describe('stedLenke', () => {
  it('Google Maps-søk med navn og koordinater (5 desimaler), kodet', () => {
    const l = stedLenke({ navn: 'Presteskjær naturminne', lat: 59.88100000000001, lon: 10.860999999999999 });
    expect(l).toMatchObject({ type: 'sted', tekst: 'Åpne i kartapp' }); const u = new URL(l.href);
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/search/'); expect(u.searchParams.get('api')).toBe('1'); expect(u.searchParams.get('query')).toBe('Presteskjær naturminne 59.881,10.861');
  });
  it('null uten navn eller gyldige koordinater (ingen gjetting)', () => {
    for (const a of [undefined, {}, { navn: '', lat: 1, lon: 2 }, { navn: 'X', lat: NaN, lon: 2 }, { navn: 'X', lat: 1 }, { navn: '  ', lat: 1, lon: 2 }]) expect(stedLenke(a)).toBeNull();
  });
});

const P = { etapper: [{ type: 'kollektiv', rolle: 'utreise', fra: { navn: 'A', lat: 59.9, lon: 10.7 } }, { type: 'kollektiv', rolle: 'retur', til: { navn: 'A', lat: 59.9, lon: 10.7 } }], opplevelser: [{ navn: 'O1', koordinat: { lat: 59.91, lon: 10.71 } }, { navn: 'O2', koordinat: { lat: 59.93, lon: 10.73 } }], måltid: { navn: 'Kafé', koordinat: { lat: 59.92, lon: 10.72 } } };
const TUR = { tidslinje: [] }, el = { clientHeight: 300, textContent: '' };
beforeEach(() => { for (const k of Object.keys(kall)) kall[k] = []; });
describe('tegnTurKart med sted', () => {
  it('opplevelsen fremheves (egen klasse) og kartet zoomer til akkurat det punktet (maks 16); de andre markørene er uendret', () => {
    tegnTurKart(el, TUR, P, { sted: { nøkkel: 'opplevelse', navn: 'O2' } });
    const f = kall.markers.filter(m => /uf-markør--fokus/.test(m.o.icon.className)); expect(f).toHaveLength(1); expect(f[0].ll).toEqual([59.93, 10.73]);
    expect(kall.bounds.at(-1)).toEqual([[59.93, 10.73]]); expect(kall.fit.at(-1).o.maxZoom).toBe(16); expect(kall.markers.length).toBe(5);
  });
  it('lunsjen kan fremheves på samme måte', () => {
    tegnTurKart(el, TUR, P, { sted: { nøkkel: 'lunsj', navn: 'Kafé' } }); const f = kall.markers.filter(m => /uf-markør--fokus/.test(m.o.icon.className)); expect(f.map(m => m.ll)).toEqual([[59.92, 10.72]]); expect(kall.bounds.at(-1)).toEqual([[59.92, 10.72]]);
  });
  it('ukjent sted: hele turen, ingen fremhevet markør (ingen oppdiktet fokus)', () => {
    tegnTurKart(el, TUR, P, { sted: { nøkkel: 'opplevelse', navn: 'Finnes ikke' } }); expect(kall.markers.some(m => /uf-markør--fokus/.test(m.o.icon.className))).toBe(false); expect(kall.bounds.at(-1)).toHaveLength(5); expect(kall.fit.at(-1).o.maxZoom).toBe(15);
  });
  it('sted og gangrute-fokus samtidig: stedet vinner', () => {
    const T = { tidslinje: [{ gange: { rute: [[59.9, 10.7], [59.91, 10.71]], meter: 1, min: 1 } }] };
    tegnTurKart(el, T, P, { fokus: 0, sted: { nøkkel: 'opplevelse', navn: 'O1' } }); expect(kall.bounds.at(-1)).toEqual([[59.91, 10.71]]); expect(kall.fit.at(-1).o.maxZoom).toBe(16);
  });
  it('uten sted: uendret oppførsel', () => { tegnTurKart(el, TUR, P, {}); expect(kall.markers.some(m => /uf-markør--fokus/.test(m.o.icon.className))).toBe(false); expect(kall.fit.at(-1).o.maxZoom).toBe(15); });
});
