// Reisekort iterasjon 16 (v1.218.559): står du ved stoppet, rekker du det som går om under ett minutt; kartet anbefaler aldri en innstilt avgang. (Skjermbilde 08:08: T3 «NÅ · rekker ikke» med brukeren 30 m fra stoppet; «74 · gå om 1 min» på kartet mens lista sa «74 innstilt».)
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { gangMinutter, AT_STOP_M, minsToLeave } from '../src/geo.js';
import { canCatch } from '../src/reiseberegning.js';
import { reisekortStopp } from '../src/views/reisekortKart.js';
import { stopHeadHtml } from '../src/views/auto.js';
import { fraMerke } from '../src/ui/endretSted.js';

const SPD = 5000 / 60;   // «middels»: 83,3 m/min
describe('gangMinutter ved stoppet', () => {
  it('30 m = 0 min (ca. 22 s), ikke 1 min: ingen avrunding opp til et helt minutt', () => {
    expect(gangMinutter(30, SPD, 2)).toBe(0); expect(gangMinutter(41, SPD, 2)).toBe(0); expect(gangMinutter(42, SPD, 2)).toBe(1); expect(gangMinutter(AT_STOP_M, SPD, 2)).toBe(1);
  });
  it('utenfor ved-stoppet-grensen som før: minst 1 min + bufferen', () => {
    expect(gangMinutter(AT_STOP_M + 1, SPD, 2)).toBe(2 + 2); expect(gangMinutter(480, SPD, 2)).toBe(6 + 2); expect(gangMinutter(480, SPD, 0)).toBe(6);
  });
});
describe('rekker du den', () => {
  const nå = Date.UTC(2026, 11, 16, 7, 8, 10);
  it('T3 om 50 s med 0 min å gå: rekker (gå nå); med 1 min: rekker ikke (som før)', () => {
    expect(canCatch(nå + 50000, 0, nå)).toBe(true); expect(minsToLeave(nå + 50000, 0, nå)).toBe(0);
    expect(canCatch(nå + 50000, 1, nå)).toBe(false);
  });
  it('allerede gått (i fortid) rekkes ikke, også ved stoppet', () => { expect(canCatch(nå - 5000, 0, nå)).toBe(false); });
});
describe('visning av 0 min', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
  it('toppen sier ikke «0 min å gå» (avstanden står i stedet)', () => {
    const h = stopHeadHtml({ id: 'S', name: 'Mortensrud', lat: 59.85, lon: 10.83, distM: 30 }, 0, false, { walkMins: 0, walkDist: 30, pos: { kind: 'ok' } });
    expect(h).not.toMatch(/0 min å gå/); expect(h).toMatch(/30 m/);
  });
  it('fra-merket har ikke «0 min å gå»', () => { expect(fraMerke('Mortensrud', 0)).not.toMatch(/min å gå/); expect(fraMerke('Mortensrud', 3)).toMatch(/3 min å gå/); });
});
describe('kartet anbefaler aldri en innstilt avgang', () => {
  const nå = Date.UTC(2026, 11, 16, 7, 0);
  const S = { id: 'NSR:StopPlace:1', name: 'Mortensrud', lat: 59.85, lon: 10.83 };
  const rå = (kode, ms, call) => ({ frontText: 'X', nextMs: ms, lines: [{ code: kode, id: 'L' + kode, mode: 'bus' }], calls: [{ ms, call }], call });
  const kall = (extra = {}) => ({ quay: { id: 'q', publicCode: 'E' }, serviceJourney: { id: 'sj' + Math.random(), ...extra }, ...(extra.cancellation ? {} : {}) });
  it('innstilt via serviceJourney.cancellation (som resten av appen leser den): ingen brikke, ikke anbefalt', () => {
    const ut = reisekortStopp({ stopper: [S], dirs: [rå('74', nå + 2 * 60000, kall({ cancellation: true })), rå('71', nå + 9 * 60000, kall())], tavleStopp: S, gangMinFor: () => 0, posisjon: { usable: true, grå: false, kind: 'gps' }, nå });
    const brikker = ut.flatMap(s => s.avg); expect(brikker.map(b => b.linje)).toEqual(['71']);
  });
  it('kilden bruker den ene definisjonen erInnstilt', () => { expect(readFileSync('src/views/reisekortKart.js', 'utf8')).toMatch(/erInnstilt\(c\.call\)/); });
});
