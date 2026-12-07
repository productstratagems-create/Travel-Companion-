// Rotårsak (v1.218.392): T-bane 3 fra Mortensrud ble tegnet FRA bussstoppet Stenbråten når Stenbråten er tavlas stopp
// og Mortensrud T er nabostopp i knutepunktet. Fiksturen er et ekte Entur-svar (Mortensrud T, linje 3), tatt opp 2026-12-07.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { edderkoppBein, beinFraStopp, beinOrigo, slåSammenBein } from '../src/views/auto.js';

const rå = JSON.parse(readFileSync('tests/fixtures/mortensrud-t3-entur.json', 'utf8'));
const NÅ = Date.parse(rå.expectedDepartureTime) - 10 * 60000;
const STENBRÅTEN = { id: 'NSR:StopPlace:5717', name: 'Stenbråten', lat: 59.849582, lon: 10.824918 };
const MORTENSRUD_T = { id: rå.quay.stopPlace.id, name: 'Mortensrud', lat: rå.quay.stopPlace.latitude, lon: rå.quay.stopPlace.longitude };
const call = { ...rå, _fra: { id: MORTENSRUD_T.id, name: 'Mortensrud' } };   // slik knutepunktet stempler en rad fra nabostoppet
const dir = { frontText: 'Kolsås', nextMs: Date.parse(rå.expectedDepartureTime), calls: [{ ms: Date.parse(rå.expectedDepartureTime), call }], call,
  lines: [{ code: '3', colour: 'EC700C', id: 'RUT:Line:3', mode: 'metro' }] };

describe('rad fra nabostoppet i knutepunktet', () => {
  const [b] = edderkoppBein([dir], STENBRÅTEN.name, NÅ, null, null, 5, { stopId: STENBRÅTEN.id });
  it('beinet vet at det går fra Mortensrud, ikke fra tavlas stopp', () => {
    expect(b.kode).toBe('3');
    expect(b.stopp.length).toBeGreaterThan(0);
    expect(b.fra && b.fra.id).toBe(MORTENSRUD_T.id);
    expect(beinFraStopp(b, STENBRÅTEN)).toBe(false);
  });
  it('starten er Mortensrud T (fra stopplista), ikke bussstoppet Stenbråten', () => {
    const o = beinOrigo(b, [STENBRÅTEN, MORTENSRUD_T], STENBRÅTEN);
    expect(o.lat).toBeCloseTo(MORTENSRUD_T.lat, 5); expect(o.lat).not.toBeCloseTo(STENBRÅTEN.lat, 5);
  });
  it('et bein fra tavlas eget stopp starter som før', () => {
    const eget = { ...dir, call: { ...rå }, calls: [{ ms: dir.nextMs, call: { ...rå } }] };
    const [e] = edderkoppBein([eget], 'Mortensrud', NÅ, null, null, 5, { stopId: MORTENSRUD_T.id });
    expect(beinFraStopp(e, MORTENSRUD_T)).toBe(true); expect(beinOrigo(e, [], MORTENSRUD_T).lat).toBeCloseTo(MORTENSRUD_T.lat, 5);
  });
  it('samme linje fra to stopp slås ikke sammen til ett bein', () => {
    const a = { linjeId: 'RUT:Line:3', kode: '3', front: 'Kolsås', ms: 1, stopp: [{ id: 'X' }], fra: null };
    const c = { ...a, fra: { id: MORTENSRUD_T.id } };
    expect(slåSammenBein(slåSammenBein([], a), c)).toHaveLength(2);
  });
});

describe('tegningen bruker stoppet raden går fra', () => {
  it('rapportert: beinStart alene (gammel kode) gir bussstoppet — tegningen, lappene og lappplasseringen går via beinOrigo/beinFraStopp', async () => {
    const { beinStart } = await import('../src/views/auto.js');
    const [b] = edderkoppBein([dir], STENBRÅTEN.name, NÅ, null, null, 5, { stopId: STENBRÅTEN.id });
    expect(beinStart(b, [], STENBRÅTEN).lat).toBeCloseTo(STENBRÅTEN.lat, 5);   // dette var feilen: alle bein startet i tavlas stopp
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const start = beinFraStopp\(b, _stop\) \? beinStart\(b, Array\.isArray\(_pl\) \? _pl : \[\], _stop\) : beinOrigo\(b, _stops\(\), _stop\);/);
    expect(a).toMatch(/const o = beinOrigo\(b, _stops\(\), _stop\); return \[\{ lat: \(o\.lat \+ b\.stopp\[0\]\.lat\)/);
    expect(a).toMatch(/stoppLinjerLapp\(bein\.filter\(b => beinFraStopp\(b, _stop\)\)/);
    expect(a).toMatch(/stoppLinjerLapp\(bein\.filter\(b => b\.fra && !beinFraStopp\(b, _stop\)/);
  });
});
