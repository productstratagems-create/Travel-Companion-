// Trinn 2: en avgang valgt i Auto/Rute (state.sel) følger med inn i Reise. Reproduksjon: før hadde Reise bare sitt eget valg.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { turId, autoValgtTur, valgtFraTur } from '../../src/views/reise/inngang.js';
import { state } from '../../src/state.js';
const NÅ = Date.parse('2026-12-01T10:00:00Z');
const call = (id, navn) => ({ serviceJourney: { id, estimatedCalls: [
  { quay: { name: 'A', stopPlace: { name: 'A' } }, aimedDepartureTime: '2026-12-01T10:05:00Z', expectedDepartureTime: '2026-12-01T10:05:00Z' },
  { quay: { name: navn, stopPlace: { name: navn } }, aimedArrivalTime: '2026-12-01T10:20:00Z', expectedArrivalTime: '2026-12-01T10:20:00Z' }] } });
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); state.sel = null; });
afterEach(() => vi.useRealTimers());
describe('felles aktiv avgang', () => {
  it('turId og autoValgtTur leser samme navn', () => { expect(turId(call('X:1', 'B'))).toBe('X:1'); expect(autoValgtTur()).toBe(null); state.sel = call('X:1', 'B'); expect(autoValgtTur()).toBe('X:1'); });
  it('valgtFraTur finner raden for turen og bygger valgt; ukjent tur gir null (ingenting påstås)', () => {
    const rader = [{ id: 'r1', linje: '73', mot: 'B', nesteMs: NÅ + 5 * 60000, call: call('X:1', 'B') }, { id: 'r2', linje: '81', mot: 'C', nesteMs: NÅ + 9 * 60000, call: call('X:2', 'C') }];
    const stopp = [{ id: 's', navn: 'A', lat: 59.9, lon: 10.7, rader }];
    const v = valgtFraTur('X:2', stopp, NÅ); expect(v && v.rad.id).toBe('r2'); expect(v.fraNavn).toBe('A');
    expect(valgtFraTur('X:9', stopp, NÅ)).toBe(null); expect(valgtFraTur(null, stopp, NÅ)).toBe(null);
  });
});

import { filtrerRekkevidde } from '../../src/views/reise/inngang.js';
describe('«hvor langt»-filteret', () => {
  const R = [{ id: 1, rekkevidde: { r: 'lokalt' } }, { id: 2, rekkevidde: { r: 'regionalt' } }, { id: 3, rekkevidde: { r: 'ukjent' } }, { id: 4 }];
  it('ingen valg: alle; et valg: den kategorien PLUSS de ukjente (ukjent filtreres aldri bort, v1.218.514)', () => { expect(filtrerRekkevidde(R, null)).toHaveLength(4); expect(filtrerRekkevidde(R, 'regionalt').map(r => r.id)).toEqual([2, 3, 4]); expect(filtrerRekkevidde(R, 'nasjonalt').map(r => r.id)).toEqual([3, 4]); });
});
