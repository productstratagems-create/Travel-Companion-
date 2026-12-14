// Åpnede ruter teller også i «Mest brukt», med lav vekt (v1.218.535).
import { describe, it, expect } from 'vitest';
import { mestScore, VALG_VEKT } from '../../src/mestBrukt.js';
import { hjemModell } from '../../src/views/hjem/modell.js';
import fs from 'node:fs';

const NÅ = Date.UTC(2026, 11, 15, 8, 0);
const kand = { fra: 'A', til: 'B' };
const valg = (antall, lastUsed = NÅ, fra = 'A', til = 'B') => ({ fromName: fra, toName: til, antall, lastUsed });

describe('mestScore med åpnede ruter', () => {
  it('en åpning teller VALG_VEKT; ingenting uten åpning', () => {
    expect(mestScore({ kand, nå: NÅ }).score).toBe(0);
    expect(mestScore({ kand, valg: [valg(1)], nå: NÅ }).score).toBeCloseTo(VALG_VEKT, 5);
  });
  it('en bekreftet reise veier mer enn en åpning (utenfor situasjon: 0,25 × ≥ 0,4 — og i situasjon 2 ×)', () => {
    const hist = [{ fromName: 'A', toName: 'B', count: 1, lastUsed: NÅ, bucket: Math.floor(new Date(NÅ).getHours() / 2), isWeekend: false }];
    expect(mestScore({ kand, hist, nå: NÅ }).score).toBeGreaterThan(mestScore({ kand, valg: [valg(1)], nå: NÅ }).score);
  });
  it('frecency: mange åpninger teller linjært, og ferskheten er gjennomsnittet over siste åpninger (ikke bare siste tid)', () => {
    const dag = 86400e3, ferske = Array.from({ length: 10 }, (_, i) => NÅ - i * 3600e3), gamle = Array.from({ length: 10 }, (_, i) => NÅ - (200 + i) * dag);
    const mange = mestScore({ kand, valg: [{ ...valg(10), tider: ferske }], nå: NÅ }).score;
    expect(mange).toBeGreaterThan(9 * VALG_VEKT * 0.99);                                   // 10 ferske åpninger ≈ 10 × VALG_VEKT
    expect(mestScore({ kand, valg: [{ ...valg(100), tider: ferske }], nå: NÅ }).score).toBeGreaterThan(mange * 9);   // ingen tak: 100 åpninger >> 10
    // 100 åpninger for et halvt år siden og én i går skal IKKE regnes som fersk: gjennomsnittet av utvalget, ikke siste tid.
    const gammelMenEnFersk = mestScore({ kand, valg: [{ ...valg(100), lastUsed: NÅ - dag, tider: [...gamle.slice(0, 9), NÅ - dag] }], nå: NÅ }).score;
    const fersk = mestScore({ kand, valg: [{ ...valg(100), tider: ferske }], nå: NÅ }).score;
    expect(gammelMenEnFersk).toBeLessThan(fersk / 5);
  });
  it('gamle oppføringer uten tider fungerer (siste tid brukes)', () => {
    expect(mestScore({ kand, valg: [valg(1, NÅ - 60 * 86400e3)], nå: NÅ }).score).toBeLessThan(mestScore({ kand, valg: [valg(1)], nå: NÅ }).score);
  });
  it('bare åpninger bak: «åpnet nylig»; med reiser bak: ikke den teksten', () => {
    expect(mestScore({ kand, valg: [valg(2)], nå: NÅ }).grunn).toBe('åpnet nylig');
    const hist = [{ fromName: 'A', toName: 'B', count: 1, lastUsed: NÅ, bucket: 0, isWeekend: true }];
    expect(mestScore({ kand, hist, valg: [valg(2)], nå: NÅ }).grunn).not.toBe('åpnet nylig');
  });
});

describe('hjemModell: åpnede ruter i Mest brukt', () => {
  const hist = [{ fromName: 'Bogerud', toName: 'Majorstuen', count: 1, lastUsed: NÅ - 40 * 86400e3, bucket: 4, isWeekend: false }];
  it('en bare åpnet strekning blir kandidat, med dir for trykk, og rangeres lavt men med', () => {
    const m = hjemModell({ hist, tripCount: () => 1, nå: NÅ, valg: [valg(3, NÅ - 3600e3, 'Mortensrud T', 'Jernbanetorget')] });
    const r = m.mestBrukt.find(x => x.til === 'Jernbanetorget');
    expect(r).toBeTruthy(); expect(r.grunn).toBe('åpnet nylig'); expect(r.dir).toMatchObject({ from: 'Mortensrud T', to: 'Jernbanetorget' }); expect(r.lagret).toBe(false);
  });
  it('mange åpninger av samme rute får den forbi en gammel reist strekning; én åpning gjør ikke', () => {
    const rang = antall => hjemModell({ hist, tripCount: () => 1, nå: NÅ, valg: [{ ...valg(antall, NÅ - 3600e3, 'X', 'Y'), tider: Array.from({ length: Math.min(antall, 10) }, (_, i) => NÅ - 3600e3 - i * 600e3) }] }).mestBrukt.map(r => r.til);
    expect(rang(10)[0]).toBe('Y'); expect(rang(1)[0]).toBe('Majorstuen');
  });
  it('skjult strekning blir skjult også her', () => {
    const m = hjemModell({ nå: NÅ, valg: [valg(5, NÅ, 'A', 'B')], skjult: new Set(['a|b']) }); expect(m.mestBrukt.length).toBe(0);
  });
  it('Nylige er urørt av dette (kilde-test: mestBrukt leser valg via mestScore)', () => {
    expect(fs.readFileSync('src/views/hjem/modell.js', 'utf8')).toMatch(/mestScore\(\{ kand: r, hist, favs, valg: valgListe, nå, nær \}\)/);
  });
});
