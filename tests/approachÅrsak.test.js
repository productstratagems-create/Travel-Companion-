// ensureApproach skal rapportere ÅRSAKEN til hvert nøkkelbytte til driftmålingen (bare kategorien), uten å endre hva den gjør.
import { describe, it, expect, vi, beforeEach } from 'vitest';
const hendelser = []; let kast = false; vi.mock('../src/api/driftmaling.js', () => ({ driftHendelse: (type, nå, årsak) => { if (kast) throw new Error('drift'); hendelser.push({ type, årsak }); } }));
const ruteKall = vi.fn(async () => ({ latlngs: [[0, 0], [1, 1]], src: 'valhalla', metres: 500 })); vi.mock('../src/api/walkApproach.js', () => ({ approachRoute: (...a) => ruteKall(...a) }));
vi.mock('../src/ui/log.js', () => ({ logMsg: () => {} }));
import { ensureApproach, resetApproach, approachKey } from '../src/api/approach.js';

const M = 1 / 111_320, STOPP = { lat: 59.9, lon: 10.75 }, FRA = (n = 0, e = 0) => ({ lat: 59.91234 + n * M, lon: 10.75678 + e * M });
const årsaker = () => hendelser.map(h => h.årsak);
beforeEach(() => { kast = false; hendelser.length = 0; ruteKall.mockClear(); resetApproach(); vi.useRealTimers(); });

describe('ensureApproach → årsak til nøkkelbytte', () => {
  it('første kall FØRSTE; samme nøkkel gir ingen hendelse og intet nytt kall; stor flytting BEVEGELSE; annet stopp MÅL', () => {
    ensureApproach(FRA(), STOPP); ensureApproach(FRA(0, 1), STOPP); expect(årsaker()).toEqual(['FØRSTE']); expect(ruteKall).toHaveBeenCalledTimes(1);   // 1 m: samme nøkkel
    ensureApproach(FRA(60), STOPP); ensureApproach(FRA(60), { lat: 59.95, lon: 10.8 }); expect(årsaker()).toEqual(['FØRSTE', 'BEVEGELSE', 'MÅL']);
  });
  it('stille bruker på en rutenettgrense: A→B→A→B er FLIPP, TILBAKE, TILBAKE (hver flipp er et nytt rutekall)', () => {
    const grense = 59.91234; const A = { lat: grense - 0.000019, lon: 10.75678 }, B = { lat: grense + 0.000019, lon: 10.75678 }; // 4 m fra hverandre, hver sin side av 4-desimalersgrensen
    ensureApproach(A, STOPP); const kallFør = ruteKall.mock.calls.length; ensureApproach(B, STOPP); ensureApproach(A, STOPP); ensureApproach(B, STOPP);
    expect(årsaker()).toEqual(['FØRSTE', 'FLIPP', 'TILBAKE', 'TILBAKE']); expect(ruteKall.mock.calls.length - kallFør).toBe(3);
  });
  it('TILBAKE gjelder bare innen kort tid (120 s); etter det er det FLIPP igjen', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 2, 12, 0, 0)); const g = 59.91234, A = { lat: g - 0.000019, lon: 10.75678 }, B = { lat: g + 0.000019, lon: 10.75678 };
    ensureApproach(A, STOPP); ensureApproach(B, STOPP); vi.setSystemTime(new Date(2026, 11, 2, 12, 5, 0)); ensureApproach(A, STOPP); expect(årsaker()).toEqual(['FØRSTE', 'FLIPP', 'FLIPP']);
  });
  it('«ved stoppet» nullstiller: neste nøkkel er FØRSTE igjen (ingen forrige rute å sammenligne med)', () => {
    ensureApproach(FRA(), STOPP); ensureApproach({ lat: STOPP.lat + 0.00001, lon: STOPP.lon }, STOPP); expect(approachKey()).toBeNull(); ensureApproach(FRA(), STOPP); expect(årsaker()).toEqual(['FØRSTE', 'FØRSTE']);
  });
  it('diagnostikken endrer ikke oppførselen: kaster driftmålingen, fungerer ruten som før (nøkkel satt, rutekall gjort)', () => {
    kast = true; expect(() => ensureApproach(FRA(), STOPP)).not.toThrow(); expect(approachKey()).toMatch(/>/); expect(ruteKall).toHaveBeenCalledTimes(1); expect(hendelser).toEqual([]);
  });
});
