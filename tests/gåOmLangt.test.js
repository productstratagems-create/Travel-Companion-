import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { gåOmDel, gåOmTekstLinje, GÅ_VARIGHET_MIN, GÅ_KLOKKE_MIN, NEDTELLING_MAKS_MIN } from '../src/ui/fmt.js';
import { avgTekst } from '../src/ui/mapIcons.js';
const NÅ = new Date(2026, 11, 26, 0, 9, 0).getTime();   // 00:09 lokal tid
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());
describe('«gå om» når tallet er stort (v1.218.720)', () => {
  it('rapportert: 340 og 435 min blir klokkeslett, ikke «gå om 340 min»', () => {
    expect(gåOmTekstLinje(340, NÅ)).toBe('gå kl. 05:49'); expect(gåOmTekstLinje(435, NÅ)).toBe('gå kl. 07:24');
  });
  it('under 60: som før; 60–179: timer og minutter; fra 180: klokke; nå', () => {
    expect(gåOmTekstLinje(12, NÅ)).toBe('gå om 12 min'); expect(gåOmTekstLinje(59, NÅ)).toBe('gå om 59 min'); expect(gåOmTekstLinje(0, NÅ)).toBe('gå nå'); expect(gåOmTekstLinje(-4, NÅ)).toBe('gå nå');
    expect(gåOmTekstLinje(60, NÅ)).toBe('gå om 1 t'); expect(gåOmTekstLinje(135, NÅ)).toBe('gå om 2 t 15 min'); expect(gåOmTekstLinje(179, NÅ)).toBe('gå om 2 t 59 min');
    expect(gåOmDel(180, NÅ).klokke).toBe(true); expect(gåOmDel(179, NÅ).klokke).toBe(false);
  });
  it('over midnatt: dag foran klokkeslettet', () => {
    const kveld = new Date(2026, 11, 26, 23, 0, 0).getTime();
    expect(gåOmTekstLinje(8 * 60, kveld)).toBe('gå kl. i morgen 07:00');
    expect(gåOmTekstLinje(200, kveld)).toBe('gå kl. i morgen 02:20');
    expect(gåOmTekstLinje(300, new Date(2026, 11, 26, 8, 0, 0).getTime())).toBe('gå kl. 13:00');
  });
  it('timer i det smale tallet: stor «2 t», under «15 min» (hele timer uten under)', () => {
    expect(gåOmDel(135, NÅ)).toMatchObject({ stor: '2 t', under: '15 min' }); expect(gåOmDel(120, NÅ)).toMatchObject({ stor: '2 t', under: '' });
  });
  it('ukjent verdi gir ingenting; grensene henger sammen', () => {
    expect(gåOmDel(NaN, NÅ)).toBeNull(); expect(gåOmTekstLinje(undefined, NÅ)).toBe('');
    expect(GÅ_VARIGHET_MIN).toBeLessThanOrEqual(GÅ_KLOKKE_MIN); expect(GÅ_VARIGHET_MIN).toBe(NEDTELLING_MAKS_MIN);
  });
  it('alle renderere bruker den ene definisjonen (ingen rå «gå om N min»)', () => {
    expect(avgTekst({ rekker: 'rekker', gåOm: 340, linje: '70' })).toBe('70 · gå kl. 05:49');
    const a = readFileSync('src/views/auto.js', 'utf8'), t = readFileSync('src/ui/tavleRad.js', 'utf8'), h = readFileSync('src/hensikt.js', 'utf8');
    expect(a).toMatch(/gåOmDel\(Math\.max\(0, r\.gåOm\)\)/); expect(a).toMatch(/gåOmTekstLinje\(gåMin, nå\)/); expect(t).toMatch(/gåOmTekstLinje\(x\.gåOm, nå\)/); expect(h).toMatch(/gåOmTekstLinje\(min, nå\)/);
    for (const [navn, s] of [['auto', a], ['tavleRad', t], ['hensikt', h], ['mapIcons', readFileSync('src/ui/mapIcons.js', 'utf8')]]) expect(s, navn).not.toMatch(/'gå om ' \+ [^+]*\+ ' min'/);
  });
});
