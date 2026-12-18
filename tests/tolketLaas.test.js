import { describe, it, expect } from 'vitest';
import { tolketAvTid, oppdaterLås, TOLKET_MS } from '../src/api/ombordLaas.js';
import { turAv, ombordModus } from '../src/ombordTilstand.js';
const NÅ = Date.parse('2026-12-18T15:00:00+01:00');
const c = (min) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), quay: { stopPlace: { id: 'S' + min, name: 'S' + min, latitude: 59.9, longitude: 10.7 + min / 1000 } } });
const k = (kall) => ({ nøkkel: 'X', linje: '3', front: 'K', call: { serviceJourney: { estimatedCalls: kall } } });
const gjett = (o = {}) => ({ k: k([c(-4), c(-1), c(6), c(12)]), kilde: 'gjettet', stilleFra: null, gjettetFra: NÅ - 100_000, ...o });
const FART = 8;
describe('tolketAvTid', () => {
  it('90 s + fart + ett passert stopp → tolket', () => { expect(tolketAvTid(gjett(), { nå: NÅ, fartMS: FART })).toBe(true); });
  it('89 s → ikke ennå', () => { expect(tolketAvTid(gjett({ gjettetFra: NÅ - (TOLKET_MS - 1000) }), { nå: NÅ, fartMS: FART })).toBe(false); });
  it('ingen passert stopp siden gjettet → ikke', () => { expect(tolketAvTid(gjett({ k: k([c(3), c(8)]) }), { nå: NÅ, fartMS: FART })).toBe(false); });
  it('stille eller ukjent fart → ikke', () => {
    expect(tolketAvTid(gjett({ stilleFra: NÅ - 5000 }), { nå: NÅ, fartMS: FART })).toBe(false);
    expect(tolketAvTid(gjett(), { nå: NÅ, fartMS: null })).toBe(false);
    expect(tolketAvTid(gjett(), { nå: NÅ, fartMS: 0.5 })).toBe(false);
  });
  it('bare gjett kan tolkes (sikker/valgt røres ikke)', () => { expect(tolketAvTid(gjett({ kilde: 'valgt' }), { nå: NÅ, fartMS: FART })).toBe(false); });
});
describe('oppdaterLås og tilstand', () => {
  it('holdt gjett blir tolket med hendelse, og regnes som bekreftet (ingen ✓/✕, ombord-modus)', () => {
    const r = oppdaterLås(gjett(), { låstK: gjett().k, vinner: null, fartMS: FART, spor: [], lang: null, nå: NÅ });
    expect(r.hendelse).toBe('tolket'); expect(r.lås.kilde).toBe('tolket');
    const snap = { lås: { k: r.lås.k, kilde: r.lås.kilde }, dom: { kind: 'vet-ikke', kandidater: [] } };
    expect(turAv(snap).bekreftelse).toBe('bekreftet'); expect(ombordModus(snap)).toBe('ombord');
  });
  it('nytt gjett får gjettetFra', () => {
    const r = oppdaterLås(null, { vinner: k([c(2), c(9)]), vinnerKilde: 'gjettet', nå: NÅ });
    expect(r.lås.gjettetFra).toBe(NÅ);
  });
  it('gjettet er fortsatt sannsynlig', () => { expect(turAv({ lås: { k: k([]), kilde: 'gjettet' } }).bekreftelse).toBe('sannsynlig'); });
});
