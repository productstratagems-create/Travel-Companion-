// Reisekort iterasjon 4 (v1.218.545): kartet støtter anbefalingen. Det anbefalte stoppet er KORTETS valg (én definisjon), og de andre stoppenes «gå om» tones ned.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { reisekortStopp } from '../src/views/reisekortKart.js';
import { stoppEtikettHtml, avgTekst } from '../src/ui/mapIcons.js';

const rå = JSON.parse(readFileSync('tests/fixtures/mortensrud-t3-entur.json', 'utf8'));
const T3 = Date.parse(rå.expectedDepartureTime), nå = T3 - 10 * 60000, MIN = 60000;
const STEN = { id: 'NSR:StopPlace:5717', name: 'Stenbråten', lat: 59.849582, lon: 10.824918 };
const MORT = { id: rå.quay.stopPlace.id, name: 'Mortensrud', lat: rå.quay.stopPlace.latitude, lon: rå.quay.stopPlace.longitude };
const posisjon = { usable: true, grå: false, kind: 'gps' };
const gangMinFor = s => ({ [STEN.id]: 5, [MORT.id]: 7 })[s.id];
const dirT3 = { frontText: 'Kolsås', nextMs: T3, lines: [{ code: '3', id: 'L3', colour: 'EC700C', mode: 'metro' }], calls: [{ ms: T3, call: { ...rå, _fra: { id: MORT.id, name: 'Mortensrud' } } }], call: rå };
const dir73 = { frontText: 'Holmlia', nextMs: nå + 6 * MIN, lines: [{ code: '73', id: 'L73', colour: 'E60000', mode: 'bus' }], calls: [{ ms: nå + 6 * MIN, call: { quay: { id: 'q1' }, serviceJourney: { id: 'sj' } } }], call: { quay: { id: 'q1' } } };
const kjør = o => reisekortStopp({ stopper: [STEN, MORT], dirs: [dirT3, dir73], tavleStopp: STEN, gangMinFor, posisjon, nå, ...o });

describe('kartet følger kortets anbefaling', () => {
  it('kortets valg (T3 fra Mortensrud) er anbefalt på kartet, selv om bussen går først', () => {
    const ut = kjør({ anbefalt: { stoppId: MORT.id, ms: T3 } });
    expect(ut.filter(s => s.anbefalt).map(s => s.id)).toEqual([MORT.id]);
    expect(ut.find(s => s.id === MORT.id).avg[0].anbefalt).toBe(true);
  });
  it('andre stopps brikker er dempet og viser ikke «gå om»; det anbefalte viser «gå om»', () => {
    const ut = kjør({ anbefalt: { stoppId: MORT.id, ms: T3 } });
    const sten = ut.find(s => s.id === STEN.id), mort = ut.find(s => s.id === MORT.id);
    expect(sten.avg[0].dempet).toBe(true);
    expect(avgTekst(sten.avg[0])).toBe('73 · 6 min');
    expect(avgTekst(mort.avg[0])).toMatch(/gå om/);
    expect(stoppEtikettHtml(sten)).toContain('rs-mark-dempet');
    expect(stoppEtikettHtml(mort)).not.toContain('rs-mark-dempet');
    expect(stoppEtikettHtml(mort)).toContain('rs-mark--anbefalt');
  });
  it('anbefalt null = ingen anbefaling og ingen dempet; utelatt = gammel regel (første du rekker)', () => {
    expect(kjør({ anbefalt: null }).some(s => s.anbefalt || s.avg.some(a => a.dempet))).toBe(false);
    expect(kjør().find(s => s.id === STEN.id).anbefalt).toBe(true);
  });
  it('stopp uten treff på avgangen markeres likevel (stoppet), ukjent stopp-id gir ingen anbefaling', () => {
    expect(kjør({ anbefalt: { stoppId: MORT.id, ms: T3 + 99 * MIN } }).find(s => s.id === MORT.id).anbefalt).toBe(true);
    expect(kjør({ anbefalt: { stoppId: 'x', ms: T3 } }).some(s => s.anbefalt)).toBe(false);
  });
  it('auto.js gir kartet kortets anbefaling (én definisjon)', () => {
    const k = readFileSync('src/views/auto.js', 'utf8');
    expect(k).toMatch(/reisekortStopp\(\{[^}]*anbefalt: _anbKart/);
    expect(k).toMatch(/_anbKart = _roAnbV \? _roAnbV.k : null;/);   // v1.218.558: med ro
  });
});
