// Tjenestedøgnet etter midnatt (v1.218.424). Rapportert: «24T 56M til ankomst» kl. 00:01 for en tur som går 00:33 i natt. Entur svarer uten `date` for «dagens» tjenestedøgn,
// og en tur etter midnatt hører til GÅRSDAGENS døgn: kallene kom for neste natt, +24 t.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const NÅ = new Date('2026-12-10T00:01:00+01:00').getTime();
let spørringer;
vi.mock('../src/api/http.js', () => ({
  enturFetch: vi.fn(async (_url, opts) => {
    const q = JSON.parse(opts.body).query; spørringer.push(q);
    const dato = (q.match(/estimatedCalls\(date:"(\d{4}-\d{2}-\d{2})"\)/) || [])[1];
    // Entur: uten dato = dagens tjenestedøgn (10.12, turen går natt til 11.12); med 9.12 = turen i natt (natt til 10.12).
    const base = dato === '2026-12-09' ? '2026-12-10' : '2026-12-11';
    const kall = [{ expectedDepartureTime: base + 'T00:33:00+01:00', aimedDepartureTime: base + 'T00:33:00+01:00', expectedArrivalTime: base + 'T00:58:00+01:00', aimedArrivalTime: base + 'T00:58:00+01:00', quay: { stopPlace: { name: 'Mortensrud' } }, destinationDisplay: { frontText: 'Kolsås' } }];
    return { json: async () => ({ data: { serviceJourney: { line: { publicCode: '3', transportMode: 'metro' }, estimatedCalls: kall } } }) };
  }),
}));
vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));

const { fetchTrack, fetchJourneyMeta } = await import('../src/api/entur.js');
const { trackGQL, journeyGQL } = await import('../src/api/queries.js');
const { stemmerMedNå, medTjenestedato, datoKandidater } = await import('../src/api/tjenestedato.js');

beforeEach(() => { spørringer = []; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });

describe('ren regel', () => {
  it('stemmer når et kall ligger innen vinduet rundt nå', () => {
    expect(stemmerMedNå([{ expectedDepartureTime: '2026-12-10T00:33:00+01:00' }], NÅ)).toBe(true);
    expect(stemmerMedNå([{ expectedDepartureTime: '2026-12-11T00:33:00+01:00' }], NÅ)).toBe(false);   // +24 t
    expect(stemmerMedNå([], NÅ)).toBe(false);
  });
  it('datokandidater: i går, så i morgen (lokal kalenderdato)', () => {
    expect(datoKandidater(NÅ)).toEqual(['2026-12-09', '2026-12-11']);
  });
  it('en riktig første respons gir ingen ekstra spørring', async () => {
    let n = 0;
    const kall = await medTjenestedato(async () => { n++; return [{ expectedDepartureTime: '2026-12-10T00:33:00+01:00' }]; }, NÅ);
    expect(n).toBe(1); expect(kall).toHaveLength(1);
  });
  it('queries tar valgfri dato', () => {
    expect(trackGQL('RUT:ServiceJourney:3-1', '2026-12-09')).toMatch(/estimatedCalls\(date:"2026-12-09"\)\{/);
    expect(trackGQL('RUT:ServiceJourney:3-1')).toMatch(/estimatedCalls\{/);
    expect(journeyGQL('RUT:ServiceJourney:3-1', '2026-12-09')).toMatch(/estimatedCalls\(date:"2026-12-09"\)\{/);
  });
});

describe('fetchTrack og fetchJourneyMeta etter midnatt', () => {
  it('REPRODUKSJON: fetchTrack gir kall for GÅRSDAGENS tjenestedøgn (ikke +24 t)', async () => {
    const r = await fetchTrack('RUT:ServiceJourney:3-1');
    expect(r.calls[0].expectedArrivalTime).toBe('2026-12-10T00:58:00+01:00');
    expect(spørringer).toHaveLength(2);                       // uten dato, så med i går
    expect(spørringer[1]).toMatch(/date:"2026-12-09"/);
  });
  it('fetchJourneyMeta gjør det samme', async () => {
    const m = await fetchJourneyMeta('RUT:ServiceJourney:3-1');
    expect(m.calls[0].expected).toBe('2026-12-10T00:33:00+01:00');
  });
  it('på dagtid (ingen avvik) blir det ett kall', async () => {
    vi.setSystemTime(new Date('2026-12-10T12:00:00+01:00').getTime());
    const { enturFetch } = await import('../src/api/http.js');
    enturFetch.mockImplementationOnce(async () => ({ json: async () => ({ data: { serviceJourney: { estimatedCalls: [{ expectedDepartureTime: '2026-12-10T12:10:00+01:00', expectedArrivalTime: '2026-12-10T12:30:00+01:00' }] } } }) }));
    spørringer = [];
    const r = await fetchTrack('RUT:ServiceJourney:3-1');
    expect(r.calls).toHaveLength(1);
  });
});

describe('kildeform', () => {
  it('entur.js bruker medTjenestedato i begge', () => {
    const s = readFileSync('src/api/entur.js', 'utf8');
    expect(s.match(/medTjenestedato\(/g).length).toBeGreaterThanOrEqual(2);
  });
});

describe('TOMT første svar (v1.218.705): turen finnes i et annet døgn', () => {
  const kall = [{ expectedDepartureTime: '2026-12-10T00:33:00+01:00' }];
  it('tomt uten dato → prøver i går og bruker det som stemmer (logg 26. des: «kall i turen 0»)', async () => {
    const hent = vi.fn(async d => (d === '2026-12-09' ? kall : []));
    const r = await medTjenestedato(hent, NÅ);
    expect(r).toBe(kall); expect(hent.mock.calls.map(c => c[0])).toEqual([null, '2026-12-09']);
  });
  it('tomt også i går → prøver i morgen', async () => {
    const hent = vi.fn(async d => (d === '2026-12-11' ? [{ expectedDepartureTime: '2026-12-10T03:00:00+01:00' }] : []));
    expect((await medTjenestedato(hent, NÅ)).length).toBe(1);
  });
  it('alt tomt → tomt svar som før, uten å kaste; nettfeil (null) gir ingen ekstra spørringer', async () => {
    expect(await medTjenestedato(async () => [], NÅ)).toEqual([]);
    const hent = vi.fn(async () => null); expect(await medTjenestedato(hent, NÅ)).toBeNull(); expect(hent).toHaveBeenCalledTimes(1);
  });
});
