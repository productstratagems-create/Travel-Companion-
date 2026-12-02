// Kartstil for Utflukt: standard eller topografisk (Kartverket). Ren lagring, flislaget i ui/map.js, og at tegnTurKart legger topo-laget over grunnkartet bare når det er valgt.
import { describe, it, expect, vi, beforeEach } from 'vitest';
const kall = { lag: [], markers: [] };
vi.mock('leaflet', () => ({ default: { divIcon: o => o, marker: (ll, o) => ({ addTo: () => { kall.markers.push({ ll, o }); } }), polyline: () => ({ addTo: () => {} }), latLngBounds: pts => ({ pts }) } }));
vi.mock('../src/ui/map.js', () => ({ createMap: () => ({ fitBounds: () => {}, invalidateSize: () => {} }), fitPadding: () => 8, topoLag: () => ({ addTo: m => { kall.lag.push('topo'); return m; } }) }));
import { tegnTurKart } from '../src/views/utflukt/kart.js';
import { KARTSTIL, lesKartstil, settKartstil, kartstilFor } from '../src/views/utflukt/kartstil.js';
import { storage } from '../src/storage.js';

const P = { etapper: [{ type: 'kollektiv', rolle: 'utreise', fra: { navn: 'A', lat: 59.9, lon: 10.7 } }, { type: 'kollektiv', rolle: 'retur', til: { navn: 'A', lat: 59.9, lon: 10.7 } }], opplevelser: [{ navn: 'O1', koordinat: { lat: 59.91, lon: 10.71 } }], måltid: null };
const el = { clientHeight: 300, textContent: '' };
beforeEach(() => { kall.lag = []; kall.markers = []; storage.remove('t.utfluktKartstil'); });

describe('kartstil (lagring)', () => {
  it('standard er «standard»; valget huskes; ugyldig lagret verdi gir standard', () => {
    expect(KARTSTIL).toEqual(['standard', 'topo']); expect(lesKartstil()).toBeNull();   // aldri valgt: ingen skjult standard
    settKartstil('topo'); expect(storage.get('t.utfluktKartstil')).toBe('topo'); expect(lesKartstil()).toBe('topo');
    storage.set('t.utfluktKartstil', 'noe-annet'); expect(lesKartstil()).toBeNull(); settKartstil('ugyldig'); expect(storage.get('t.utfluktKartstil')).toBe('noe-annet');   // ugyldig valg skrives ikke
  });
});
describe('kartstilFor (standarden etter turtype; brukerens valg vinner)', () => {
  const natur = { filter: ['natur'] }, by = { filter: ['kultur'] }, ingen = {};
  it('uten valg: topo for natur-turer (turrute/utfartsområde), standard ellers', () => { expect(kartstilFor(natur, null)).toBe('topo'); expect(kartstilFor(by, null)).toBe('standard'); expect(kartstilFor(ingen, null)).toBe('standard'); expect(kartstilFor(null, null)).toBe('standard'); });
  it('uttrykkelig valg vinner begge veier', () => { expect(kartstilFor(natur, 'standard')).toBe('standard'); expect(kartstilFor(by, 'topo')).toBe('topo'); expect(kartstilFor(natur, 'topo')).toBe('topo'); });
});
describe('tegnTurKart: topo-laget', () => {
  it('stil «topo» legger Kartverkets lag på kartet; standard og uten valg gjør det ikke', () => {
    tegnTurKart(el, { tidslinje: [] }, P, { stil: 'topo' }); expect(kall.lag).toEqual(['topo']);
    kall.lag = []; tegnTurKart(el, { tidslinje: [] }, P, { stil: 'standard' }); tegnTurKart(el, { tidslinje: [] }, P, {}); expect(kall.lag).toEqual([]);
  });
});
