// tegnTurKart: gangrutene tegnes bare når de er MÅLT; valgt rute er tykk og kartet zoomer til den. Leaflet og createMap er stubbet (ingen DOM-kart).
import { describe, it, expect, vi, beforeEach } from 'vitest';
const kall = { polylines: [], markers: [], fit: [], bounds: [] };
vi.mock('leaflet', () => ({ default: { divIcon: o => o, marker: (ll, o) => ({ addTo: () => { kall.markers.push({ ll, o }); } }), polyline: (pts, st) => ({ addTo: () => { kall.polylines.push({ pts, st }); } }), latLngBounds: pts => { kall.bounds.push(pts); return { pts }; } } }));
vi.mock('../src/ui/map.js', () => ({ createMap: () => ({ fitBounds: (b, o) => { kall.fit.push({ b, o }); }, invalidateSize: () => {} }), fitPadding: () => 8 }));
import { tegnTurKart } from '../src/views/utflukt/kart.js';

const P = { etapper: [{ type: 'kollektiv', rolle: 'utreise', fra: { navn: 'A', lat: 59.9, lon: 10.7 } }, { type: 'kollektiv', rolle: 'retur', til: { navn: 'A', lat: 59.9, lon: 10.7 } }], opplevelser: [{ navn: 'O1', koordinat: { lat: 59.91, lon: 10.71 } }], måltid: null };
const TUR = { tidslinje: [{ type: 'transport' }, { type: 'gange', gange: { rute: [[59.9, 10.7], [59.9005, 10.7005], [59.91, 10.71]], meter: 500, min: 6 } }, { type: 'opplevelse' }, { type: 'gange', gange: { rute: null, meter: 100, min: 1 } }, { type: 'gange', gange: { rute: [[59.91, 10.71], [59.92, 10.72]], meter: 900, min: 11 } }] };
const el = { clientHeight: 300, textContent: '' };
beforeEach(() => { for (const k of Object.keys(kall)) kall[k] = []; });

describe('tegnTurKart: gangrutene', () => {
  it('uten fokus: hver MÅLT rute tegnes stiplet og tynn; leddet uten rute tegnes ikke (ingen rett strek); kartet viser alle stedene', () => {
    tegnTurKart(el, TUR, P); expect(kall.polylines).toHaveLength(2); for (const l of kall.polylines) { expect(l.st.dashArray).toBeTruthy(); expect(l.st.weight).toBeLessThan(5); } expect(kall.markers.length).toBe(3);
    expect(kall.bounds.at(-1)).toHaveLength(3); expect(kall.fit.at(-1).o.maxZoom).toBe(15);
  });
  it('fokus på et ledd: akkurat den ruta er hel og tykk, de andre stiplet; kartet zoomer til ruta (høyere maxZoom)', () => {
    tegnTurKart(el, TUR, P, { fokus: 4 }); const tykk = kall.polylines.filter(l => !l.st.dashArray); expect(tykk).toHaveLength(1); expect(tykk[0].st.weight).toBeGreaterThanOrEqual(5); expect(tykk[0].pts).toEqual(TUR.tidslinje[4].gange.rute);
    expect(kall.polylines.filter(l => l.st.dashArray)).toHaveLength(1); expect(kall.bounds.at(-1)).toEqual(TUR.tidslinje[4].gange.rute); expect(kall.fit.at(-1).o.maxZoom).toBe(17);
  });
  it('fokus på et ledd uten rute (eller ukjent indeks): faller tilbake til hele turen, ingen tykk linje', () => {
    for (const fokus of [3, 99, null]) { for (const k of Object.keys(kall)) kall[k] = []; tegnTurKart(el, TUR, P, { fokus }); expect(kall.polylines.filter(l => !l.st.dashArray)).toHaveLength(0); expect(kall.fit.at(-1).o.maxZoom).toBe(15); }
  });
  it('uten steder: melding i stedet for kart (uendret)', () => { const e = { clientHeight: 100, textContent: '' }; expect(tegnTurKart(e, TUR, null)).toBeNull(); expect(e.textContent).toMatch(/ikke tilgjengelig/); });
});
