// Reservesentrum (v1.218.517): «mot sentrum» utenfor de 18 byene, fra geokoderen — probe med sikre avvisninger. Stubbet geokoder; ikke prøvd mot ekte API.
import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { senterFor, centreward, RESERVE_MAKS_KM, sentrumFor } from '../src/api/centre.js';
import { godtaReserve, sikreReserve, reserveFor, _nullstillReserve, nøkkel } from '../src/api/reserveSenter.js';
import { retningDom } from '../src/reiseoppgaver.js';
import { retningsvalg, tomForklaring } from '../src/retningsvalg.js';
import { motSentrumTekst } from '../src/views/auto.js';

const SKIEN = { lat: 60.6970, lon: 9.0270 }, NEDRE = { lat: 60.658, lon: 9.03 };   // «Gol» (hetter Skien i variabelen, fra før Skien kom i SENTRA v1.218.539): utenfor alle sentra i SENTRA
const treff = (navn, lat, lon) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { name: navn, locality: navn } });
beforeEach(() => _nullstillReserve());

describe('godtaReserve (ren)', () => {
  it('godtar treff med riktig navn innen 25 km; avviser feil navn, for langt unna og uventet form', () => {
    expect(godtaReserve(NEDRE, treff('Gol', SKIEN.lat, SKIEN.lon), 'Gol')).toEqual({ by: 'Gol', lat: SKIEN.lat, lon: SKIEN.lon });
    expect(godtaReserve(NEDRE, treff('Porsgrunn', 59.14, 9.65), 'Gol')).toBe(null);                       // annet navn
    expect(godtaReserve({ lat: 60.0, lon: 10.0 }, treff('Gol', SKIEN.lat, SKIEN.lon), 'Gol')).toBe(null);   // > 25 km
    for (const x of [null, {}, { geometry: {} }, { geometry: { coordinates: ['a', 'b'] }, properties: { name: 'Gol' } }]) expect(godtaReserve(NEDRE, x, 'Gol')).toBe(null);
    expect(godtaReserve(NEDRE, treff('Gol', SKIEN.lat, SKIEN.lon), null)).toBe(null);
    expect(RESERVE_MAKS_KM).toBe(25);
  });
});

describe('senterFor: SENTRA først, så reserve, ellers null', () => {
  const reserve = { by: 'Gol', lat: SKIEN.lat, lon: SKIEN.lon };
  it('Oslo bruker SENTRA selv med en reserve; utenfor SENTRA brukes reserven innen 25 km; ellers null (aldri gjetning)', () => {
    expect(sentrumFor(NEDRE)).toBe(null);
    expect(senterFor({ lat: 59.85, lon: 10.83 }, reserve).by).toBe('Oslo');
    expect(senterFor(NEDRE, reserve).by).toBe('Gol'); expect(senterFor(NEDRE, null)).toBe(null); expect(senterFor({ lat: 61.2, lon: 9.0 }, reserve)).toBe(null);
  });
  it('navnet er likt overalt: «mot Gol sentrum» fra reserven, «mot Oslo sentrum» fra SENTRA, «mot sentrum» uten', () => {
    expect(motSentrumTekst(senterFor(NEDRE, reserve))).toBe('mot Gol sentrum'); expect(motSentrumTekst(senterFor({ lat: 59.85, lon: 10.83 }, null))).toBe('mot Oslo sentrum'); expect(motSentrumTekst(senterFor(NEDRE, null))).toBe('mot sentrum');
  });
});

describe('«mot sentrum» utenfor de 18 byene', () => {
  const st = (id, name, lat, lon) => ({ id, name, lat, lon });
  const A = st('S1', 'Nedre', NEDRE.lat, NEDRE.lon), B = st('S2', 'Mellom', 60.678, 9.03), C = st('S3', 'Gol', SKIEN.lat, SKIEN.lon);
  const kall = stopp => ({ quay: { id: 'Q1' }, serviceJourney: { line: { id: 'L1', publicCode: '1' }, estimatedCalls: stopp.map((s, i) => ({ quay: { id: 'Q' + (i + 1), stopPlace: { id: s.id, name: s.name, latitude: s.lat, longitude: s.lon } }, expectedArrivalTime: new Date(Date.now() + (i + 1) * 300000).toISOString() })) } });
  const d = { lines: [{ id: 'L1', code: '1' }], call: kall([A, B, C]), calls: [{ ms: Date.now() + 300000, call: kall([A, B, C]) }] };
  const reserve = { by: 'Gol', lat: SKIEN.lat, lon: SKIEN.lon };
  it('uten reserve: null (vet ikke sentrum); med reserve: turen mot sentrum dømmes «mot»', () => {
    // her = Nedre, 4,3 km fra Gol: nærmeste punkt på turen er Gol (0 km) → minst 1,2 km nærmere
    expect(retningDom(d, { her: NEDRE, fraNavn: 'Nedre', gang: 5, nå: Date.now() })).toBe(null);
    expect(retningDom(d, { her: NEDRE, fraNavn: 'Nedre', gang: 5, nå: Date.now(), senter: reserve })).toBe('mot');
    expect(centreward(NEDRE, [B, C], reserve)).toBe('mot');
  });
});

describe('sikreReserve (stubbet geokoder)', () => {
  it('henter én gang per sted, husker svaret, kaller ved; feil/ingen treff/feil sted gir null og ingen reserve', async () => {
    const hent = vi.fn().mockResolvedValue({ features: [treff('Gol', SKIEN.lat, SKIEN.lon)] }), ved = vi.fn();
    expect(reserveFor(NEDRE)).toBe(null); const r = await sikreReserve(NEDRE, 'Gol', ved, hent);
    expect(r.by).toBe('Gol'); expect(reserveFor(NEDRE).by).toBe('Gol'); expect(ved).toHaveBeenCalledTimes(1); expect(hent.mock.calls[0][0]).toMatch(/search\?text=Gol&layers=locality&size=1/);
    await sikreReserve(NEDRE, 'Gol', ved, hent); expect(hent).toHaveBeenCalledTimes(1);   // ikke spurt på nytt
    _nullstillReserve(); expect(await sikreReserve(NEDRE, 'Gol', null, vi.fn().mockRejectedValue(new Error('nett')))).toBe(null); expect(reserveFor(NEDRE)).toBe(null);
    _nullstillReserve(); expect(await sikreReserve(NEDRE, 'Gol', null, vi.fn().mockResolvedValue({ features: [] }))).toBe(null);
    _nullstillReserve(); expect(await sikreReserve(NEDRE, 'Gol', null, vi.fn().mockResolvedValue({ features: [treff('Oslo', 59.91, 10.75)] }))).toBe(null);
    expect(nøkkel(NEDRE)).toBe('60.66,9.03');
  });
});

describe('chips uten kjent sentrum', () => {
  const dir = (kode, lat, lon) => ({ lines: [{ id: 'L' + kode, code: kode }], call: { quay: { id: 'x' }, serviceJourney: { line: { id: 'L' + kode }, estimatedCalls: [{ quay: { id: 'x', stopPlace: { id: 'a', name: 'Her', latitude: NEDRE.lat, longitude: NEDRE.lon } } }, { quay: { id: 'y', stopPlace: { id: 'b', name: 'Dit', latitude: lat, longitude: lon } }, expectedArrivalTime: new Date().toISOString() }] } }, calls: [{ ms: Date.now() + 240000, call: null }] });
  const per = [{ synlige: [dir('1', 59.1, 9.7), dir('2', 59.25, 9.5)], gruppe: () => null, hjem: () => false, område: d => 'omr:' + d.lines[0].code }];
  it('senterKjent=false: målområdene står FØR «mot sentrum», og «mot» er tom med «sentrum er ikke kjent her»', () => {
    const r = retningsvalg({ per, omrIder: ['omr:1', 'omr:2'], senterKjent: false });
    expect(r.chips.map(c => c.id)).toEqual(['alle', 'omr:1', 'omr:2', 'mot', 'hjem']); expect(r.chips.find(c => c.id === 'mot').forklaring).toBe(tomForklaring('mot', false)); expect(tomForklaring('mot', false)).toMatch(/sentrum er ikke kjent her/);
    expect(retningsvalg({ per, omrIder: ['omr:1', 'omr:2'] }).chips.map(c => c.id)).toEqual(['alle', 'mot', 'hjem', 'omr:1', 'omr:2']);   // kjent sentrum: som før
  });
});
