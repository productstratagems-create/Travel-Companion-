// Delt kommune/fylke-cache (trinn 4, v1.218.465): Auto og Reise leser samme radRekkevidde. Nettet er stubbet.
import { describe, it, expect, vi, beforeEach } from 'vitest';
const hent = vi.fn(async ids => ({ kommuneAv: new Map(ids.map(i => [i, 'Drammen'])), fylkeAv: new Map(ids.map(i => [i, 'Buskerud'])), kommuneNrAv: new Map(ids.map(i => [i, '3005'])), fylkeNrAv: new Map(ids.map(i => [i, '33'])) }));
vi.mock('../src/api/kommuner.js', () => ({ hentStedsinfo: (...a) => hent(...a), hentHerInfo: async () => ({ kommune: 'Oslo', fylke: 'Oslo', kommuneNr: '0301', fylkeNr: '03' }) }));
import { sikreStedsinfo, radRekkevidde, endestopp, _nullstillStedsinfo } from '../src/stedsinfo.js';
const call = id => ({ serviceJourney: { estimatedCalls: [{ quay: { stopPlace: { id: 'FRA', latitude: 59.91, longitude: 10.75 } } }, { quay: { stopPlace: { id, latitude: 59.74, longitude: 10.2 } } }] } });
const her = { lat: 59.91, lon: 10.75 };
beforeEach(() => { _nullstillStedsinfo(); hent.mockClear(); });
describe('stedsinfo', () => {
  it('endestopp er siste kall; ukjent stedsinfo gir «ukjent» og ingen merke (ukjent ≠ nært)', () => {
    expect(endestopp(call('DR'))).toEqual({ id: 'DR', lat: 59.74, lon: 10.2 });
    const r = radRekkevidde(call('DR'), her, 'Drammen'); expect(r.stedMerke).toBe(''); expect(r.sted).toBeNull();
  });
  it('etter henting: merke «<kommune> · regionalt», og hvert stopp spørres bare én gang', async () => {
    const ved = vi.fn(); sikreStedsinfo(['DR', 'DR'], her, ved); sikreStedsinfo(['DR'], her, ved); await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
    expect(hent).toHaveBeenCalledTimes(1); expect(ved).toHaveBeenCalled();
    const r = radRekkevidde(call('DR'), her, 'Holmestrand'); expect(r.rekkevidde.r).toBe('regionalt'); expect(r.stedMerke).toBe('Drammen · regionalt');
  });
});
