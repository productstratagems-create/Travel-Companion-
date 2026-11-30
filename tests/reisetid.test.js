/* Reisetid om bord (v1.218.344): én definisjon, brukt på Rute-kortet for alle moduser. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { reisetidMin, reisetidTekst, REISETID_MAKS_MIN } from '../src/ui/reisetid.js';
const T0 = Date.parse('2026-11-30T18:45:00+01:00');
const min = m => T0 + m * 60000;
describe('reisetidMin', () => {
  it('avgang → ankomst i hele minutter (ms og ISO)', () => {
    expect(reisetidMin(T0, min(30))).toBe(30);
    expect(reisetidMin(T0, new Date(min(30)).toISOString())).toBe(30);
    expect(reisetidMin(new Date(T0).toISOString(), min(62))).toBe(62);
  });
  it('avrunder sekunder', () => { expect(reisetidMin(T0, T0 + 29.6 * 60000)).toBe(30); });
  it('ingenting for det vi ikke kan stå inne for', () => {
    for (const a of [null, undefined, NaN, 'søppel', T0, T0 - 60000, T0 + 20000]) expect(reisetidMin(T0, a), String(a)).toBeNull();
    expect(reisetidMin(null, min(30))).toBeNull();
    expect(reisetidMin(T0, min(REISETID_MAKS_MIN))).toBe(1440);
    expect(reisetidMin(T0, min(REISETID_MAKS_MIN + 1))).toBeNull();
  });
  it('klokkeskiftet natt til søndag: regnes i ms, ikke klokketid', () => {
    const d = Date.parse('2026-10-25T01:30:00+02:00'), a = Date.parse('2026-10-25T03:30:00+01:00');
    expect(reisetidMin(d, a)).toBe(180);   // veggen viser to timer, klokka har gått tre (02:00–03:00 gjentas)
  });
});
describe('reisetidTekst', () => {
  it('norsk format', () => {
    expect(reisetidTekst(30)).toBe('30 min'); expect(reisetidTekst(59)).toBe('59 min');
    expect(reisetidTekst(60)).toBe('1 t'); expect(reisetidTekst(65)).toBe('1 t 5 min'); expect(reisetidTekst(125)).toBe('2 t 5 min');
  });
  it('tom for ugyldig', () => { for (const m of [0, -3, NaN, null, undefined]) expect(reisetidTekst(m)).toBe(''); });
});
describe('Rute-kortet bruker den, for alle moduser', () => {
  const src = fs.readFileSync('src/views/board.js', 'utf8');
  it('ingen lokal regning; ikke bare tog; ikke for strøket/innstilt', () => {
    expect(src).toMatch(/reisetidTekst\(reisetidMin\(depTs, arrT\)\)/);
    expect(src).not.toMatch(/isRail && arrT\)\s*\?/);
    expect(src).toMatch(/const railDuration = \(arrT && !erInnstilt\(c\) && !c\._brudd\)/);
    expect(src).toMatch(/dep-varighet/);
    expect(src).toMatch(/', reisetid ' \+ railDuration/);
  });
});
describe('steg 2 (v1.218.345): samme helper i Auto-tavle, Auto-reise-kort og avgangsdetaljer', () => {
  const tavle = fs.readFileSync('src/ui/tavleRad.js', 'utf8');
  const auto = fs.readFileSync('src/views/auto.js', 'utf8');
  const sel = fs.readFileSync('src/views/selected.js', 'utf8');
  it('ingen lokal regning av reisetid igjen', () => {
    expect(sel).not.toMatch(/Math\.round\(\(new Date\(arrT\)\.getTime\(\) - depTs\) \/ 60000\)/);
    expect(sel).toMatch(/reisetidMin\(depTs, arrT\)/);
    expect(tavle).toMatch(/at-klokke-reise/); expect(tavle).toMatch(/reisetidMin\(x\.ms, x\.ank\.ms\)/);
    expect(auto).toMatch(/auto-dest-reise/); expect(auto).toMatch(/reisetidMin\(o\.ms, o\.at\)/);
  });
});
