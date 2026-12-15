// Reisekort-kartet bruker Reises symbolikk (v1.218.398): modusglyf for nærmeste stopp per transportmiddel, gåtid, avgangsbrikker, stille prikker.
// Fiksturen er et ekte Entur-svar (Mortensrud T, linje 3), tatt opp 2026-12-07.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { reisekortStopp } from '../src/views/reisekortKart.js';
import { stoppEtikettHtml } from '../src/ui/mapIcons.js';

const rå = JSON.parse(readFileSync('tests/fixtures/mortensrud-t3-entur.json', 'utf8'));
const nå = Date.parse(rå.expectedDepartureTime) - 10 * 60000;
const MIN = 60000;
const STEN = { id: 'NSR:StopPlace:5717', name: 'Stenbråten', lat: 59.849582, lon: 10.824918 };
const MORT = { id: rå.quay.stopPlace.id, name: 'Mortensrud', lat: rå.quay.stopPlace.latitude, lon: rå.quay.stopPlace.longitude };
const NABO2 = { id: 'NSR:StopPlace:9', name: 'Langt unna', lat: 59.86, lon: 10.84 };
const posisjon = { usable: true, grå: false, kind: 'gps' };
const gang = { [STEN.id]: 5, [MORT.id]: 7, [NABO2.id]: 25 };
const gangMinFor = s => gang[s.id];

const dirT3 = { frontText: 'Kolsås', nextMs: Date.parse(rå.expectedDepartureTime), lines: [{ code: '3', id: 'RUT:Line:3', colour: 'EC700C', mode: 'metro' }],
  calls: [{ ms: Date.parse(rå.expectedDepartureTime), call: { ...rå, _fra: { id: MORT.id, name: 'Mortensrud' } } }], call: rå };
const dirB73 = { frontText: 'Holmlia stasjon', nextMs: nå + 6 * MIN, lines: [{ code: '73', id: 'RUT:Line:73', colour: 'E60000', mode: 'bus' }],
  calls: [{ ms: nå + 6 * MIN, call: { quay: { id: 'q1' }, serviceJourney: { id: 'sj73' } } }], call: { quay: { id: 'q1' } } };   // går fra tavlas stopp (Stenbråten)

const kjør = (o = {}) => reisekortStopp({ stopper: [STEN, MORT, NABO2], dirs: [dirT3, dirB73], tavleStopp: STEN, gangMinFor, posisjon, nå, ...o });

describe('reisekortStopp: Reises symbolikk på Auto-tavlas data', () => {
  const ut = kjør();
  const sten = ut.find(s => s.id === STEN.id), mort = ut.find(s => s.id === MORT.id);
  it('bussstoppet får buss-glyf og T-banen T-bane-glyf, på riktig stopp (aldri T-bane 3 på Stenbråten)', () => {
    expect(sten.tilbud.map(t => t.modus)).toEqual(['bus']);
    expect(mort.tilbud.map(t => t.modus)).toEqual(['metro']);
    expect(sten.avg.map(a => a.linje)).toEqual(['73']);
    expect(mort.avg.map(a => a.linje)).toEqual(['3']);
  });
  it('gåtid og brikker kommer fra samme definisjon som Reise (rekker/gå om), og anbefalt er første du rekker', () => {
    expect(sten.tilbud[0].gangMin).toBe(5);
    expect(sten.avg[0]).toMatchObject({ linje: '73', min: 6, rekker: 'rekker', gåOm: 1 });
    expect(mort.avg[0]).toMatchObject({ linje: '3', rekker: 'rekker' });
    expect([sten, mort].filter(s => s.anbefalt)).toHaveLength(1);
    expect(sten.anbefalt).toBe(true);   // 73 om 6 min er før T-bane 3 om 10 min
  });
  it('stoppet uten avganger er en stille prikk, ikke en glyf; ukjent posisjon gir «vet ikke» og ingen anbefaling', () => {
    expect(ut.find(s => s.id === NABO2.id)).toMatchObject({ nøytral: true, avg: [] });
    const vet = kjør({ posisjon: { usable: false, grå: true, kind: 'gammel' } });
    expect(vet.find(s => s.id === STEN.id).avg[0].rekker).toBe('vet-ikke');
    expect(vet.some(s => s.anbefalt)).toBe(false);
  });
  it('nøytrale prikker begrenses', () => {
    const mange = Array.from({ length: 12 }, (_, i) => ({ id: 'N' + i, name: 'N' + i, lat: 59.85 + i * 0.001, lon: 10.83 }));
    const u = kjør({ stopper: [STEN, MORT, ...mange], nøytraleMaks: 3 });
    expect(u.filter(s => s.nøytral)).toHaveLength(3);
  });
  it('etiketten er Reises egen: glyf, «gåtid: N min» og brikker', () => {
    const h = stoppEtikettHtml(sten);
    expect(h).toContain('rs-mark--tilbud'); expect(h).toContain('gåtid: 5 min'); expect(h).toContain('73 · gå om 1 min'); expect(h).toContain('rs-mark-anbefalt');
  });
});

describe('tegningen i Reisekort', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('bare i Reisekort: grenen sjekker _reisekort, og Auto-tavlas lag (bein, plattformer, gangrute) tegnes som før', () => {
    expect(a).toMatch(/if \(_reisekort && _stop\) \{[^]*reisekortStopp\(/);
    expect(a).toMatch(/if \(_reisekort\) \{   \/\/ Reise-symbolikk/);
    expect(a).toMatch(/_rkEtikett\(x, s\)\.on\('click', e => \{ if \(!_brikkeTrykk\(e\)\) pinStop\(s\.id\); \}\)/);   // klikk velger stoppet som før, men et trykk på en avgangsbrikke viser raden (v1.218.553)
    expect(a).toMatch(/makeStopIcon\(normMode\(\(s\.modes \|\| \[\]\)\[0\]\)/);          // Auto-tavle uendret
    expect(a).toMatch(/_a\.avganger\.slice\(\)\.sort/);   // v1.218.401: alternativstoppets symbol bygges sammen med de andre (nivåene)
  });
});
